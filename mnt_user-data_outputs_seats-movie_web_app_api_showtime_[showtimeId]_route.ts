import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  _req: NextRequest,
  { params }: { params: { showtimeId: string } }
) {
  const { showtimeId } = params;

  if (!showtimeId || showtimeId === "undefined") {
    return NextResponse.json({ error: "Missing showtimeId" }, { status: 400 });
  }

  try {
    const showtime = await prisma.showtime.findUnique({
      where: { id: showtimeId },
      include: {
        movie: true,
        screen: {
          include: {
            cinema: { include: { city: true } },
          },
        },
        seats: {
          orderBy: [{ row: "asc" }, { col: "asc" }],
        },
      },
    });

    if (!showtime) {
      return NextResponse.json({ error: "Showtime not found" }, { status: 404 });
    }

    return NextResponse.json(showtime);
  } catch (err) {
    console.error("[api/showtime] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
