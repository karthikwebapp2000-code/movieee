import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/** GET /api/meta – returns all cities and movies for filter dropdowns */
export async function GET() {
  try {
    const [cities, movies] = await Promise.all([
      prisma.city.findMany({ orderBy: { name: "asc" } }),
      prisma.movie.findMany({ orderBy: { title: "asc" } }),
    ]);
    return NextResponse.json({ cities, movies });
  } catch (err) {
    console.error("[api/meta] Error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
