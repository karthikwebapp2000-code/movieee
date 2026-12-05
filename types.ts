// ---------------------------------------------------------------------------
// Core domain types used across lib, components, and API routes
// ---------------------------------------------------------------------------

export type SeatStatus = "AVAILABLE" | "SOLD" | "AISLE";
export type Platform = "BOOKMYSHOW" | "TICKETNEW";

export interface RawSeat {
  row: number;
  col: number;
  label: string;
  status: SeatStatus;
  price: number;
}

export interface ScoredSeat extends RawSeat {
  /** 0-100 composite score */
  score: number;
  /** 3D coordinates relative to screen center (metres) */
  x3d: number;
  y3d: number;
  z3d: number;
  /** Individual sub-scores */
  horizontalScore: number;
  distanceScore: number;
  verticalScore: number;
}

export interface SeatBlock {
  seats: ScoredSeat[];
  avgScore: number;
  startLabel: string;
  endLabel: string;
}

export interface HallGeometry {
  /** Screen width in metres */
  screenWidth: number;
  /** Screen height in metres */
  screenHeight: number;
  /** Distance from screen to first row (metres) */
  firstRowDistance: number;
  /** Row pitch in metres */
  rowPitch: number;
  /** Seat width in metres */
  seatWidth: number;
  /** Rake angle in degrees */
  rakeAngleDeg: number;
  /** Total rows */
  rows: number;
  /** Total columns */
  cols: number;
  /** Aisle column indices */
  aisleColsAfter: number[];
  /** Is IMAX */
  isImax: boolean;
}

export interface SeatCoord3D {
  row: number;
  col: number;
  x: number; // horizontal (metres, centre = 0)
  y: number; // vertical (metres, floor = 0)
  z: number; // depth (metres, screen = 0, increasing away)
}

export interface ShowtimeDetail {
  id: string;
  startsAt: string;
  platform: Platform;
  price: number;
  externalId?: string | null;
  movie: {
    id: string;
    title: string;
    posterUrl: string;
    durationMn: number;
    genre: string;
    language: string;
  };
  screen: {
    id: string;
    name: string;
    totalRows: number;
    totalCols: number;
    isImax: boolean;
    cinema: {
      id: string;
      name: string;
      address: string;
      city: { id: string; name: string };
    };
  };
  seats: RawSeat[];
}

// Extension sync payload
export interface SyncPayload {
  platform: Platform;
  externalId: string;
  movieTitle: string;
  cinemaName: string;
  cityName: string;
  screenName: string;
  startsAt: string;
  seats: RawSeat[];
  isImax?: boolean;
}
