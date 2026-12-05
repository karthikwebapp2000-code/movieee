/**
 * POST /api/sync/seatmap
 * ----------------------
 * Receives a normalized seat grid from the Chrome extension,
 * upserts it into the database, and returns the view URL.
 *
 * CORS-enabled for chrome-extension:// origins.
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { SyncPayload } from "@/lib/types";

// Prisma enums are generated at prisma generate time.
// We use string literals here to stay compatible before generation.
type Platform = "BOOKMYSHOW" | "TICKETNEW";
type SeatStatus = "AVAILABLE" | "SOLD" | "AISLE";

// ---------------------------------------------------------------------------
// CORS helpers
// ---------------------------------------------------------------------------

const ALLOWED_ORIGINS = [
  "chrome-extension://",
  "http://localhost:3000",
  "https://localhost:3000",
];

function corsHeaders(origin: string | null): Record<string, string> {
  const allowed =
    origin &&
    ALLOWED_ORIGINS.some((o) => origin.startsWith(o));

  return {
    "Access-Control-Allow-Origin": allowed ? origin! : "null",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Extension-Version",
    "Access-Control-Max-Age": "86400",
  };
}

// ---------------------------------------------------------------------------
// OPTIONS (preflight)
// ---------------------------------------------------------------------------

export async function OPTIONS(req: NextRequest) {
  const origin = req.headers.get("origin");
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders(origin),
  });
}

// ---------------------------------------------------------------------------
// POST
// ---------------------------------------------------------------------------

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  const headers = corsHeaders(origin);

  let body: SyncPayload;
  try {
    body = (await req.json()) as SyncPayload;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body" },
      { status: 400, headers }
    );
  }

  // --- Validate required fields ---
  const required: Array<keyof SyncPayload> = [
    "platform",
    "externalId",
    "movieTitle",
    "cinemaName",
    "cityName",
    "screenName",
    "startsAt",
    "seats",
  ];
  for (const field of required) {
    if (!body[field]) {
      return NextResponse.json(
        { error: `Missing field: ${field}` },
        { status: 422, headers }
      );
    }
  }

  // --- Validate platform ---
  const platform: Platform | null =
    body.platform === "BOOKMYSHOW"
      ? "BOOKMYSHOW"
      : body.platform === "TICKETNEW"
      ? "TICKETNEW"
      : null;

  if (!platform) {
    return NextResponse.json(
      { error: "platform must be BOOKMYSHOW or TICKETNEW" },
      { status: 422, headers }
    );
  }

  const startsAt = new Date(body.startsAt);
  if (isNaN(startsAt.getTime())) {
    return NextResponse.json(
      { error: "startsAt must be a valid ISO date string" },
      { status: 422, headers }
    );
  }

  try {
    // --- Upsert City ---
    const city = await prisma.city.upsert({
      where: { name: body.cityName },
      update: {},
      create: { name: body.cityName },
    });

    // --- Upsert Cinema ---
    const cinema = await prisma.cinema.upsert({
      where: { id: `ext-cinema-${slugify(body.cinemaName)}-${city.id}` },
      update: { name: body.cinemaName },
      create: {
        id: `ext-cinema-${slugify(body.cinemaName)}-${city.id}`,
        name: body.cinemaName,
        address: `${body.cinemaName}, ${body.cityName}`,
        cityId: city.id,
      },
    });

    // Infer grid dimensions from seat data
    const rows = body.seats.reduce((m, s) => Math.max(m, s.row), 0) + 1;
    const cols = body.seats.reduce((m, s) => Math.max(m, s.col), 0) + 1;

    // --- Upsert Screen ---
    const screen = await prisma.screen.upsert({
      where: {
        id: `ext-screen-${slugify(body.screenName)}-${cinema.id}`,
      },
      update: { name: body.screenName, totalRows: rows, totalCols: cols },
      create: {
        id: `ext-screen-${slugify(body.screenName)}-${cinema.id}`,
        name: body.screenName,
        totalRows: rows,
        totalCols: cols,
        isImax: body.isImax ?? false,
        cinemaId: cinema.id,
      },
    });

    // --- Upsert Movie ---
    const movie = await prisma.movie.upsert({
      where: { id: `ext-movie-${slugify(body.movieTitle)}` },
      update: { title: body.movieTitle },
      create: {
        id: `ext-movie-${slugify(body.movieTitle)}`,
        title: body.movieTitle,
        posterUrl: "",
        durationMn: 0,
        genre: "Unknown",
        language: "Unknown",
      },
    });

    // --- Upsert Showtime ---
    const showtime = await prisma.showtime.upsert({
      where: {
        screenId_startsAt: {
          screenId: screen.id,
          startsAt,
        },
      },
      update: {
        platform,
        externalId: body.externalId,
      },
      create: {
        startsAt,
        platform,
        externalId: body.externalId,
        price: 200,
        movieId: movie.id,
        screenId: screen.id,
      },
    });

    // --- Upsert all Seats ---
    // Prisma SQLite doesn't support createMany with skipDuplicates well,
    // so we do individual upserts in a transaction.
    const seatOps = body.seats.map((s) =>
      prisma.seat.upsert({
        where: {
          showtimeId_row_col: {
            showtimeId: showtime.id,
            row: s.row,
            col: s.col,
          },
        },
        update: {
          status: s.status as "AVAILABLE" | "SOLD" | "AISLE",
          price: s.price,
          label: s.label,
        },
        create: {
          row: s.row,
          col: s.col,
          label: s.label,
          status: s.status as "AVAILABLE" | "SOLD" | "AISLE",
          price: s.price,
          showtimeId: showtime.id,
        },
      })
    );

    // Batch in chunks of 50 to avoid huge transactions
    const CHUNK = 50;
    for (let i = 0; i < seatOps.length; i += CHUNK) {
      await prisma.$transaction(seatOps.slice(i, i + CHUNK));
    }

    return NextResponse.json(
      {
        ok: true,
        showtimeId: showtime.id,
        viewUrl: `/view/${showtime.id}`,
        seatsIngested: body.seats.length,
      },
      { status: 200, headers }
    );
  } catch (err) {
    console.error("[sync/seatmap] Error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500, headers }
    );
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function slugify(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
}
