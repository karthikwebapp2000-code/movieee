/**
 * POST /api/sync/seatmap
 * ----------------------
 * CORS-enabled endpoint that accepts a normalised seat grid
 * (from the manual import UI or the Chrome extension),
 * upserts it into Firestore, and returns the view URL.
 */

import { NextRequest, NextResponse } from "next/server";
import {
  upsertCity,
  upsertCinema,
  upsertScreen,
  upsertMovie,
  upsertShowtime,
  upsertSeats,
} from "@/lib/firestore";
import type { SyncPayload } from "@/lib/types";

export const runtime = "nodejs";

// ── CORS ─────────────────────────────────────────────────────────────────────

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-Extension-Version",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

// ── POST ─────────────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  let body: SyncPayload;
  try {
    body = (await req.json()) as SyncPayload;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body" },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  // Validate required fields
  const required: Array<keyof SyncPayload> = [
    "platform", "externalId", "movieTitle",
    "cinemaName", "cityName", "screenName", "startsAt", "seats",
  ];
  for (const field of required) {
    if (!body[field]) {
      return NextResponse.json(
        { error: `Missing field: ${field}` },
        { status: 422, headers: CORS_HEADERS }
      );
    }
  }

  if (!["BOOKMYSHOW", "TICKETNEW"].includes(body.platform)) {
    return NextResponse.json(
      { error: "platform must be BOOKMYSHOW or TICKETNEW" },
      { status: 422, headers: CORS_HEADERS }
    );
  }

  const startsAt = new Date(body.startsAt);
  if (isNaN(startsAt.getTime())) {
    return NextResponse.json(
      { error: "startsAt must be a valid ISO date string" },
      { status: 422, headers: CORS_HEADERS }
    );
  }

  try {
    // Infer grid dimensions from seat data
    const rows = body.seats.reduce((m, s) => Math.max(m, s.row), 0) + 1;
    const cols = body.seats.reduce((m, s) => Math.max(m, s.col), 0) + 1;

    // Upsert all entities
    const city    = await upsertCity(body.cityName);
    const cinema  = await upsertCinema({
      name: body.cinemaName,
      address: body.cinemaName,
      cityId: city.id,
    });
    const screen  = await upsertScreen({
      name: body.screenName,
      totalRows: rows,
      totalCols: cols,
      isImax: body.isImax ?? false,
      cinemaId: cinema.id,
    });
    const movie   = await upsertMovie({
      title: body.movieTitle,
      posterUrl: "",
      durationMn: 0,
      genre: "Unknown",
      language: "Unknown",
    });

    const showtime = await upsertShowtime({
      startsAt: startsAt.toISOString(),
      platform: body.platform,
      externalId: body.externalId,
      price: body.seats.find((s) => s.status === "AVAILABLE")?.price ?? 200,
      movieId: movie.id,
      screenId: screen.id,
      // Denormalised
      movieTitle: movie.title,
      movieLanguage: movie.language,
      movieGenre: movie.genre,
      moviePosterUrl: movie.posterUrl,
      movieDurationMn: movie.durationMn,
      screenName: screen.name,
      isImax: screen.isImax,
      cinemaName: cinema.name,
      cityName: city.name,
      cityId: city.id,
    });

    await upsertSeats(
      body.seats.map((s) => ({
        row: s.row,
        col: s.col,
        label: s.label,
        status: s.status,
        price: s.price,
        showtimeId: showtime.id,
      }))
    );

    return NextResponse.json(
      {
        ok: true,
        showtimeId: showtime.id,
        viewUrl: `/view/${showtime.id}`,
        seatsIngested: body.seats.length,
      },
      { headers: CORS_HEADERS }
    );
  } catch (err) {
    console.error("[sync/seatmap]", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
