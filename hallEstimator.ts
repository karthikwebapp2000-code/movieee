/**
 * hallEstimator.ts
 * ----------------
 * Estimates real-world 3D auditorium geometry from a 2D seat grid.
 *
 * Industry constants:
 *   - Row pitch (front–back): 1.05 m (standard), 1.10 m (IMAX)
 *   - Seat width (left–right): 0.58 m (standard), 0.60 m (IMAX)
 *   - Stadium rake: 14° standard, 22° IMAX
 *   - Screen aspect: 1.85:1 standard, 1.43:1 IMAX
 *   - Min. throw distance (first row): ~0.5 × screen width
 *   - Recommended THX front-row angle: ≤35° vertical
 */

import type { HallGeometry, SeatCoord3D, RawSeat } from "./types";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const ROW_PITCH_STD = 1.05; // metres
const ROW_PITCH_IMAX = 1.10;
const SEAT_WIDTH_STD = 0.58;
const SEAT_WIDTH_IMAX = 0.60;
const RAKE_STD_DEG = 14;
const RAKE_IMAX_DEG = 22;
const SCREEN_ASPECT_STD = 1.85;
const SCREEN_ASPECT_IMAX = 1.43;

/**
 * Estimate the 3D geometry of an auditorium from grid dimensions.
 *
 * @param rows        total seat rows
 * @param cols        total seat columns (excluding aisles)
 * @param isImax      true for IMAX screens
 * @param aisleColsAfter  column indices that represent aisles
 */
export function estimateHall(
  rows: number,
  cols: number,
  isImax: boolean,
  aisleColsAfter: number[] = []
): HallGeometry {
  const rowPitch = isImax ? ROW_PITCH_IMAX : ROW_PITCH_STD;
  const seatWidth = isImax ? SEAT_WIDTH_IMAX : SEAT_WIDTH_STD;
  const rakeAngleDeg = isImax ? RAKE_IMAX_DEG : RAKE_STD_DEG;
  const screenAspect = isImax ? SCREEN_ASPECT_IMAX : SCREEN_ASPECT_STD;

  // Usable seat columns (exclude aisles)
  const aisleCols = aisleColsAfter.length;
  const seatCols = cols - aisleCols;

  // Screen width driven by seat span + 10% margin each side
  const screenWidth = seatCols * seatWidth * 1.2;
  const screenHeight = screenWidth / screenAspect;

  // First row distance: THX recommendation – at least 0.5× screen width
  const firstRowDistance = Math.max(screenWidth * 0.5, 4.0);

  return {
    screenWidth,
    screenHeight,
    firstRowDistance,
    rowPitch,
    seatWidth,
    rakeAngleDeg,
    rows,
    cols,
    aisleColsAfter,
    isImax,
  };
}

/**
 * Detect aisle columns from a seat grid.
 * An aisle column is one where the majority of seats are AISLE status.
 */
export function detectAisleColumns(seats: RawSeat[], cols: number): number[] {
  const colAisleCounts = new Array(cols).fill(0);
  const colTotalCounts = new Array(cols).fill(0);

  for (const seat of seats) {
    if (seat.col < cols) {
      colTotalCounts[seat.col]++;
      if (seat.status === "AISLE") {
        colAisleCounts[seat.col]++;
      }
    }
  }

  const aisleColsAfter: number[] = [];
  for (let c = 0; c < cols; c++) {
    const total = colTotalCounts[c];
    if (total === 0) continue;
    const aisleRatio = colAisleCounts[c] / total;
    if (aisleRatio > 0.5) {
      aisleColsAfter.push(c);
    }
  }
  return aisleColsAfter;
}

/**
 * Compute the 3D position of every seat in the hall.
 *
 * Coordinate system:
 *   x = horizontal (0 = centre of screen)
 *   y = vertical height (0 = screen base, increasing upward toward ceiling)
 *   z = depth (0 = screen plane, increasing toward back of hall)
 *
 * The floor rakes upward at `rakeAngleDeg` degrees.
 * Row 0 is the front row.
 */
export function computeSeat3DPositions(
  geometry: HallGeometry
): Map<string, SeatCoord3D> {
  const {
    screenWidth,
    screenHeight,
    firstRowDistance,
    rowPitch,
    seatWidth,
    rakeAngleDeg,
    rows,
    cols,
    aisleColsAfter,
  } = geometry;

  const rakeRad = (rakeAngleDeg * Math.PI) / 180;
  const map = new Map<string, SeatCoord3D>();

  // Track horizontal seat positions accounting for aisles
  // Aisles contribute 0.9 m of gap
  const AISLE_WIDTH = 0.9;
  const aisleSet = new Set(aisleColsAfter);

  // Build cumulative x positions for each column
  const colX: number[] = [];
  let cumX = 0;
  for (let c = 0; c < cols; c++) {
    if (aisleSet.has(c)) {
      // Aisle column – skip a gap but record no seat
      cumX += AISLE_WIDTH;
      colX.push(NaN); // aisle – no seat centre
    } else {
      colX.push(cumX + seatWidth / 2);
      cumX += seatWidth;
    }
  }

  // Centre the x axis on screen centre
  const totalWidth = cumX;
  const xOffset = totalWidth / 2;

  for (let r = 0; r < rows; r++) {
    // z = horizontal distance from screen to this row's floor position
    const zFloor = firstRowDistance + r * rowPitch * Math.cos(rakeRad);
    // y = floor height at this row (raked upward)
    const yFloor = r * rowPitch * Math.sin(rakeRad);
    // Eye level: add 1.15 m seat+person height above floor
    const eyeHeight = 1.15;
    const yEye = yFloor + eyeHeight;

    for (let c = 0; c < cols; c++) {
      const xRaw = colX[c];
      if (isNaN(xRaw)) continue; // aisle column

      const x = xRaw - xOffset;
      const y = yEye;
      const z = zFloor;

      map.set(`${r},${c}`, { row: r, col: c, x, y, z });
    }
  }

  return map;
}

/**
 * Convenience: build full geometry + position map from a seat list.
 */
export function buildHallFromSeats(
  seats: RawSeat[],
  rows: number,
  cols: number,
  isImax: boolean
): { geometry: HallGeometry; positions: Map<string, SeatCoord3D> } {
  const aisleColsAfter = detectAisleColumns(seats, cols);
  const geometry = estimateHall(rows, cols, isImax, aisleColsAfter);
  const positions = computeSeat3DPositions(geometry);
  return { geometry, positions };
}
