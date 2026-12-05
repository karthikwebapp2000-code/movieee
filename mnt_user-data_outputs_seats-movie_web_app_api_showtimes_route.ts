import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * GET /api/showtimes?city=Madurai&movie=movie-kalki&platform=BOOKMYSHOW&date=2024-06-10
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const city = searchParams.get("city");
  const movieId = searchParams.get("movie");
  const platform = searchParams.get("platform") as
    | "BOOKMYSHOW"
    | "TICKETNEW"
    | null;
  const date = searchParams.get("date");

  const dateFilter = date ? new Date(date) : new Date();
  const startOfDay = new Date(dateFilter);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(dateFilter);
  endOfDay.setHours(23, 59, 59, 999);

  try {
    const showtimes = await prisma.showtime.findMany({
      where: {
        startsAt: { gte: startOfDay, lte: endOfDay },
        ...(platform ? { platform } : {}),
        ...(movieId ? { movieId } : {}),
        screen: {
          cinema: {
            ...(city
              ? { city: { name: { contains: city } } }
              : {}),
          },
        },
      },
      include: {
        movie: { select: { id: true, title: true, genre: true, language: true, posterUrl: true } },
        screen: {
          include: {
            cinema: {
              include: { city: { select: { id: true, name: true } } },
            },
          },
        },
        _count: { select: { seats: true } },
      },
      orderBy: { startsAt: "asc" },
    });

    return NextResponse.json(showtimes);
  } catch (err) {
    console.error("[api/showtimes] Error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
