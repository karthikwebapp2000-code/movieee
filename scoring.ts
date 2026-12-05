/**
 * scoring.ts
 * ----------
 * 0–100 seat scoring using 3D coordinates relative to screen centre.
 *
 * Score breakdown:
 *   35% – Horizontal Centering    (how close to centre column)
 *   40% – Viewing Distance / FOV  (optimal 38°–44° horizontal FOV)
 *   25% – Vertical Neck Tilt      (screen centre should be near eye level)
 *
 * Best-block finder:
 *   Returns top N contiguous seat runs per row for 1–6 tickets,
 *   never crossing an aisle column.
 */

import type { RawSeat, ScoredSeat, SeatBlock, HallGeometry } from "./types";
import type { SeatCoord3D } from "./types";

// ---------------------------------------------------------------------------
// Scoring weights
// ---------------------------------------------------------------------------
const W_HORIZONTAL = 0.35;
const W_DISTANCE = 0.40;
const W_VERTICAL = 0.25;

/**
 * Optimal horizontal FOV range (degrees).
 * SMPTE recommendation: 30° – 50°; sweet spot 38° – 44°.
 */
const FOV_OPTIMAL_MIN = 38;
const FOV_OPTIMAL_MAX = 44;
const FOV_ACCEPTABLE_MIN = 28;
const FOV_ACCEPTABLE_MAX = 56;

/**
 * Optimal vertical neck tilt (degrees above eye level to screen centre).
 * THX: ≤ 15° preferred, ≤ 35° acceptable.
 */
const TILT_OPTIMAL_MAX = 10;
const TILT_ACCEPTABLE_MAX = 30;

// ---------------------------------------------------------------------------
// Individual sub-scorers (each returns 0–100)
// ---------------------------------------------------------------------------

/**
 * Horizontal centering score.
 * x=0 is perfect centre; falls off toward edges.
 */
function scoreHorizontal(x: number, screenWidth: number): number {
  const halfScreen = screenWidth / 2;
  // Normalise x to [0, 1] where 0 = centre, 1 = edge
  const normDist = Math.abs(x) / halfScreen;
  // Gaussian falloff: score = 100 at centre, ~0 at edge
  const score = 100 * Math.exp(-3 * normDist * normDist);
  return Math.max(0, Math.min(100, score));
}

/**
 * Distance score based on horizontal FOV angle.
 * Uses half-screen width and viewer's z distance.
 */
function scoreDistance(z: number, screenWidth: number): number {
  const halfScreen = screenWidth / 2;
  // Horizontal FOV = 2 * atan(halfScreen / z)
  const fovRad = 2 * Math.atan2(halfScreen, z);
  const fovDeg = (fovRad * 180) / Math.PI;

  if (fovDeg >= FOV_OPTIMAL_MIN && fovDeg <= FOV_OPTIMAL_MAX) {
    return 100;
  }

  if (fovDeg < FOV_OPTIMAL_MIN) {
    // Too far back
    if (fovDeg < FOV_ACCEPTABLE_MIN) return 0;
    const t = (fovDeg - FOV_ACCEPTABLE_MIN) / (FOV_OPTIMAL_MIN - FOV_ACCEPTABLE_MIN);
    return Math.round(t * 100);
  }

  // Too close (fovDeg > FOV_OPTIMAL_MAX)
  if (fovDeg > FOV_ACCEPTABLE_MAX) return 0;
  const t = 1 - (fovDeg - FOV_OPTIMAL_MAX) / (FOV_ACCEPTABLE_MAX - FOV_OPTIMAL_MAX);
  return Math.round(t * 100);
}

/**
 * Vertical neck-tilt score.
 * y = eye level, screenCentreY = height of screen centre.
 */
function scoreVertical(y: number, screenHeight: number, screenBaseY = 0): number {
  const screenCentreY = screenBaseY + screenHeight / 2;
  // Angle from eye upward to screen centre
  // We consider z=0 (at screen), so the angle is purely vertical
  // For a rough estimate: tilt = atan2(screenCentreY - y, 1)
  // In practice we don't have z relative to screen, so approximate:
  // The screen centre is at z~=0, viewer at z=z_viewer
  // We need a z to compute tilt properly; use a canonical 10m throw
  const refZ = 10;
  const tiltRad = Math.atan2(Math.max(0, screenCentreY - y), refZ);
  const tiltDeg = (tiltRad * 180) / Math.PI;

  if (tiltDeg <= TILT_OPTIMAL_MAX) return 100;
  if (tiltDeg > TILT_ACCEPTABLE_MAX) return 0;

  const t = 1 - (tiltDeg - TILT_OPTIMAL_MAX) / (TILT_ACCEPTABLE_MAX - TILT_OPTIMAL_MAX);
  return Math.round(t * 100);
}

// ---------------------------------------------------------------------------
// Public: score a single seat
// ---------------------------------------------------------------------------

export function scoreSeat(
  seat: RawSeat,
  coord: SeatCoord3D,
  geometry: HallGeometry
): ScoredSeat {
  const { screenWidth, screenHeight } = geometry;

  const hScore = scoreHorizontal(coord.x, screenWidth);
  const dScore = scoreDistance(coord.z, screenWidth);
  const vScore = scoreVertical(coord.y, screenHeight);

  const composite = Math.round(
    W_HORIZONTAL * hScore + W_DISTANCE * dScore + W_VERTICAL * vScore
  );

  return {
    ...seat,
    score: composite,
    x3d: coord.x,
    y3d: coord.y,
    z3d: coord.z,
    horizontalScore: hScore,
    distanceScore: dScore,
    verticalScore: vScore,
  };
}

// ---------------------------------------------------------------------------
// Public: score all seats in a grid
// ---------------------------------------------------------------------------

export function scoreAllSeats(
  seats: RawSeat[],
  positions: Map<string, SeatCoord3D>,
  geometry: HallGeometry
): ScoredSeat[] {
  return seats.map((seat) => {
    if (seat.status === "AISLE" || seat.status === "SOLD") {
      // Non-available seats get score 0
      return {
        ...seat,
        score: 0,
        x3d: 0,
        y3d: 0,
        z3d: 0,
        horizontalScore: 0,
        distanceScore: 0,
        verticalScore: 0,
      };
    }

    const coord = positions.get(`${seat.row},${seat.col}`);
    if (!coord) {
      return {
        ...seat,
        score: 0,
        x3d: 0,
        y3d: 0,
        z3d: 0,
        horizontalScore: 0,
        distanceScore: 0,
        verticalScore: 0,
      };
    }

    return scoreSeat(seat, coord, geometry);
  });
}

// ---------------------------------------------------------------------------
// Public: find best contiguous seat blocks
// ---------------------------------------------------------------------------

/**
 * Find top `topN` contiguous blocks of exactly `ticketCount` available seats
 * within the same row, never crossing an aisle column.
 *
 * "Crossing an aisle" means the block would include an aisle-status seat
 * between the first and last seat.
 */
export function findBestBlocks(
  scoredSeats: ScoredSeat[],
  ticketCount: number,
  aisleColsAfter: number[],
  topN = 5
): SeatBlock[] {
  if (ticketCount < 1 || ticketCount > 6) return [];

  const aisleSet = new Set(aisleColsAfter);

  // Group available seats by row
  const byRow = new Map<number, ScoredSeat[]>();
  for (const s of scoredSeats) {
    if (s.status !== "AVAILABLE") continue;
    const arr = byRow.get(s.row) ?? [];
    arr.push(s);
    byRow.set(s.row, arr);
  }

  const blocks: SeatBlock[] = [];

  for (const [, rowSeats] of byRow) {
    // Sort by column
    const sorted = [...rowSeats].sort((a, b) => a.col - b.col);

    // Sliding window of `ticketCount` seats
    // We need consecutive cols with no aisle between them
    // Build contiguous segments first (split at aisles)
    const segments: ScoredSeat[][] = [];
    let current: ScoredSeat[] = [];

    for (let i = 0; i < sorted.length; i++) {
      const seat = sorted[i];

      if (current.length === 0) {
        current.push(seat);
        continue;
      }

      const prev = current[current.length - 1];
      const gap = seat.col - prev.col;

      // If there's a gap > 1, or an aisle between prev and this seat
      let hasAisleBetween = false;
      if (gap === 1) {
        // Check if prev.col is in aisleColsAfter (i.e., there's an aisle
        // gap starting after prev.col)
        if (aisleSet.has(prev.col)) {
          hasAisleBetween = true;
        }
      } else {
        hasAisleBetween = true; // non-consecutive = split
      }

      if (hasAisleBetween) {
        if (current.length > 0) segments.push(current);
        current = [seat];
      } else {
        current.push(seat);
      }
    }
    if (current.length > 0) segments.push(current);

    // Enumerate all windows of size `ticketCount` within each segment
    for (const seg of segments) {
      if (seg.length < ticketCount) continue;
      for (let i = 0; i <= seg.length - ticketCount; i++) {
        const window = seg.slice(i, i + ticketCount);
        const avgScore =
          window.reduce((sum, s) => sum + s.score, 0) / ticketCount;
        blocks.push({
          seats: window,
          avgScore: Math.round(avgScore),
          startLabel: window[0].label,
          endLabel: window[window.length - 1].label,
        });
      }
    }
  }

  // Sort by average score descending, then by row (closer to centre = better)
  blocks.sort((a, b) => {
    if (b.avgScore !== a.avgScore) return b.avgScore - a.avgScore;
    return a.seats[0].row - b.seats[0].row;
  });

  return blocks.slice(0, topN);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Map a 0–100 score to a colour for the 2D heatmap. */
export function scoreToColour(score: number): string {
  if (score >= 85) return "#22c55e"; // green-500
  if (score >= 70) return "#84cc16"; // lime-500
  if (score >= 55) return "#eab308"; // yellow-500
  if (score >= 40) return "#f97316"; // orange-500
  return "#ef4444";                   // red-500
}

/** Map a 0–100 score to a Tailwind CSS class string. */
export function scoreToBadgeClass(score: number): string {
  if (score >= 85) return "bg-green-500 text-white";
  if (score >= 70) return "bg-lime-500 text-white";
  if (score >= 55) return "bg-yellow-500 text-black";
  if (score >= 40) return "bg-orange-500 text-white";
  return "bg-red-500 text-white";
}
