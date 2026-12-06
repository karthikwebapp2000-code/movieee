import { NextResponse } from "next/server";
import { getCities, getMovies } from "@/lib/firestore";

export const runtime = "nodejs";

export async function GET() {
  try {
    const [cities, movies] = await Promise.all([getCities(), getMovies()]);
    return NextResponse.json({ cities, movies });
  } catch (err) {
    console.error("[api/meta]", err);
    return NextResponse.json({ error: "Failed to load meta" }, { status: 500 });
  }
}
