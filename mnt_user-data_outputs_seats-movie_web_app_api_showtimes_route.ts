import { NextRequest, NextResponse } from "next/server";
import { getShowtimes } from "@/lib/firestore";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  try {
    const data = await getShowtimes({
      cityName: searchParams.get("city")     ?? undefined,
      movieId:  searchParams.get("movie")    ?? undefined,
      platform: searchParams.get("platform") ?? undefined,
    });
    return NextResponse.json(data);
  } catch (err) {
    console.error("[api/showtimes]", err);
    return NextResponse.json({ error: "Failed to load showtimes" }, { status: 500 });
  }
}
