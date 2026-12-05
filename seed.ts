import { PrismaClient } from "@prisma/client";

// String literal types used before prisma generate runs
type Platform = "BOOKMYSHOW" | "TICKETNEW";
type SeatStatus = "AVAILABLE" | "SOLD" | "AISLE";

const Platform = {
  BOOKMYSHOW: "BOOKMYSHOW" as Platform,
  TICKETNEW: "TICKETNEW" as Platform,
};

const SeatStatus = {
  AVAILABLE: "AVAILABLE" as SeatStatus,
  SOLD: "SOLD" as SeatStatus,
  AISLE: "AISLE" as SeatStatus,
};

const prisma = new PrismaClient();

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function buildSeatGrid(
  rows: number,
  cols: number,
  aisleColsAfter: number[],
  occupiedClusters: Array<{ r: number; c: number; size: number }>
): Array<{ row: number; col: number; label: string; status: SeatStatus; price: number }> {
  const seats: Array<{
    row: number;
    col: number;
    label: string;
    status: SeatStatus;
    price: number;
  }> = [];

  const rowLabels = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

  // Build a set of occupied (row, col) pairs from clusters
  const occupiedSet = new Set<string>();
  for (const cluster of occupiedClusters) {
    for (let dr = 0; dr < cluster.size; dr++) {
      for (let dc = 0; dc < cluster.size; dc++) {
        const r = cluster.r + dr;
        const c = cluster.c + dc;
        if (r < rows && c < cols) {
          occupiedSet.add(`${r},${c}`);
        }
      }
    }
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const isAisle = aisleColsAfter.includes(c);
      const rowLabel = rowLabels[r] ?? `R${r + 1}`;
      const colLabel = `${c + 1}`;
      const label = `${rowLabel}${colLabel}`;

      const isOccupied = occupiedSet.has(`${r},${c}`);

      // Price tiers: front rows cheaper, middle premium
      let price = 200;
      const relRow = r / rows;
      if (relRow < 0.25) price = 150;
      else if (relRow < 0.5) price = 180;
      else if (relRow < 0.75) price = 220;
      else price = 250;

      seats.push({
        row: r,
        col: c,
        label,
        status: isAisle
          ? SeatStatus.AISLE
          : isOccupied
          ? SeatStatus.SOLD
          : SeatStatus.AVAILABLE,
        price,
      });
    }
  }

  return seats;
}

// ---------------------------------------------------------------------------
// Main seed
// ---------------------------------------------------------------------------

async function main() {
  console.log("🌱  Seeding database...");

  // ------------------------------------------------------------------
  // Cities
  // ------------------------------------------------------------------
  const madurai = await prisma.city.upsert({
    where: { name: "Madurai" },
    update: {},
    create: { name: "Madurai" },
  });
  const chennai = await prisma.city.upsert({
    where: { name: "Chennai" },
    update: {},
    create: { name: "Chennai" },
  });
  const bengaluru = await prisma.city.upsert({
    where: { name: "Bengaluru" },
    update: {},
    create: { name: "Bengaluru" },
  });

  // ------------------------------------------------------------------
  // Movies
  // ------------------------------------------------------------------
  const movie1 = await prisma.movie.upsert({
    where: { id: "movie-kalki" },
    update: {},
    create: {
      id: "movie-kalki",
      title: "Kalki 2898-AD",
      posterUrl: "https://image.tmdb.org/t/p/w500/1E5baAaEse26fej7uHcjOgEE2t2.jpg",
      durationMn: 180,
      genre: "Sci-Fi / Action",
      language: "Tamil",
    },
  });

  const movie2 = await prisma.movie.upsert({
    where: { id: "movie-lucky-bhaskar" },
    update: {},
    create: {
      id: "movie-lucky-bhaskar",
      title: "Lucky Bhaskar",
      posterUrl: "https://image.tmdb.org/t/p/w500/5Yqh2Qi3MdJRbSqMiMp4VIOGwuM.jpg",
      durationMn: 150,
      genre: "Drama / Thriller",
      language: "Telugu",
    },
  });

  const movie3 = await prisma.movie.upsert({
    where: { id: "movie-singham" },
    update: {},
    create: {
      id: "movie-singham",
      title: "Singham Again",
      posterUrl: "https://image.tmdb.org/t/p/w500/xDqedpX6juDwJ9TBpXHMhN5tszB.jpg",
      durationMn: 155,
      genre: "Action",
      language: "Hindi",
    },
  });

  // ------------------------------------------------------------------
  // Cinemas & Screens – Madurai
  // ------------------------------------------------------------------
  const vishaalMadurai = await prisma.cinema.upsert({
    where: { id: "cinema-vishaal-madurai" },
    update: {},
    create: {
      id: "cinema-vishaal-madurai",
      name: "Vishaal De Mall",
      address: "Vishaal De Mall, Bypass Road, Madurai – 625010",
      cityId: madurai.id,
    },
  });

  const inoxMadurai = await prisma.cinema.upsert({
    where: { id: "cinema-inox-madurai" },
    update: {},
    create: {
      id: "cinema-inox-madurai",
      name: "INOX Madurai",
      address: "Fun Republic Mall, Anna Nagar, Madurai – 625020",
      cityId: madurai.id,
    },
  });

  const vetriMadurai = await prisma.cinema.upsert({
    where: { id: "cinema-vetri-madurai" },
    update: {},
    create: {
      id: "cinema-vetri-madurai",
      name: "Vetri Cinemas",
      address: "East Veli Street, Madurai – 625001",
      cityId: madurai.id,
    },
  });

  // Screens
  const vishaalScreen1 = await prisma.screen.upsert({
    where: { id: "screen-vishaal-1" },
    update: {},
    create: {
      id: "screen-vishaal-1",
      name: "Screen 1 (Gold)",
      totalRows: 14,
      totalCols: 20,
      isImax: false,
      cinemaId: vishaalMadurai.id,
    },
  });

  const vishaalScreen2 = await prisma.screen.upsert({
    where: { id: "screen-vishaal-2" },
    update: {},
    create: {
      id: "screen-vishaal-2",
      name: "Screen 2 (Platinum IMAX)",
      totalRows: 18,
      totalCols: 24,
      isImax: true,
      cinemaId: vishaalMadurai.id,
    },
  });

  const inoxScreen1 = await prisma.screen.upsert({
    where: { id: "screen-inox-1" },
    update: {},
    create: {
      id: "screen-inox-1",
      name: "Screen 1",
      totalRows: 15,
      totalCols: 22,
      isImax: false,
      cinemaId: inoxMadurai.id,
    },
  });

  const vetriScreen1 = await prisma.screen.upsert({
    where: { id: "screen-vetri-1" },
    update: {},
    create: {
      id: "screen-vetri-1",
      name: "Screen 1",
      totalRows: 12,
      totalCols: 18,
      isImax: false,
      cinemaId: vetriMadurai.id,
    },
  });

  // ------------------------------------------------------------------
  // Cinemas & Screens – Chennai
  // ------------------------------------------------------------------
  const pvrChennai = await prisma.cinema.upsert({
    where: { id: "cinema-pvr-chennai" },
    update: {},
    create: {
      id: "cinema-pvr-chennai",
      name: "PVR VR Mall",
      address: "VR Chennai, Anna Salai, Chennai – 600002",
      cityId: chennai.id,
    },
  });

  const inoxChennai = await prisma.cinema.upsert({
    where: { id: "cinema-inox-chennai" },
    update: {},
    create: {
      id: "cinema-inox-chennai",
      name: "INOX Express Avenue",
      address: "Express Avenue Mall, Royapettah, Chennai – 600014",
      cityId: chennai.id,
    },
  });

  const pvrScreen1 = await prisma.screen.upsert({
    where: { id: "screen-pvr-1" },
    update: {},
    create: {
      id: "screen-pvr-1",
      name: "LUXE Screen 1",
      totalRows: 16,
      totalCols: 24,
      isImax: false,
      cinemaId: pvrChennai.id,
    },
  });

  const inoxChenScreen1 = await prisma.screen.upsert({
    where: { id: "screen-inox-chen-1" },
    update: {},
    create: {
      id: "screen-inox-chen-1",
      name: "IMAX Screen",
      totalRows: 20,
      totalCols: 28,
      isImax: true,
      cinemaId: inoxChennai.id,
    },
  });

  // ------------------------------------------------------------------
  // Cinemas & Screens – Bengaluru
  // ------------------------------------------------------------------
  const pvrBengaluru = await prisma.cinema.upsert({
    where: { id: "cinema-pvr-bengaluru" },
    update: {},
    create: {
      id: "cinema-pvr-bengaluru",
      name: "PVR Forum Nexus Mall",
      address: "Forum Nexus Mall, Whitefield, Bengaluru – 560066",
      cityId: bengaluru.id,
    },
  });

  const pvrBengScreen1 = await prisma.screen.upsert({
    where: { id: "screen-pvr-beng-1" },
    update: {},
    create: {
      id: "screen-pvr-beng-1",
      name: "Screen 1 (4DX)",
      totalRows: 14,
      totalCols: 20,
      isImax: false,
      cinemaId: pvrBengaluru.id,
    },
  });

  // ------------------------------------------------------------------
  // Showtimes – today + tomorrow
  // ------------------------------------------------------------------
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  function showtime(daysOffset: number, hours: number, minutes = 0) {
    const d = new Date(today);
    d.setDate(d.getDate() + daysOffset);
    d.setHours(hours, minutes, 0, 0);
    return d;
  }

  const showtimeDefs = [
    // Vishaal Madurai – Screen 1 – Kalki
    {
      id: "st-vishaal-1-kalki-1",
      startsAt: showtime(0, 10, 0),
      platform: Platform.BOOKMYSHOW,
      movieId: movie1.id,
      screenId: vishaalScreen1.id,
      price: 220,
    },
    {
      id: "st-vishaal-1-kalki-2",
      startsAt: showtime(0, 14, 30),
      platform: Platform.TICKETNEW,
      movieId: movie1.id,
      screenId: vishaalScreen1.id,
      price: 220,
    },
    {
      id: "st-vishaal-1-kalki-3",
      startsAt: showtime(1, 10, 0),
      platform: Platform.BOOKMYSHOW,
      movieId: movie1.id,
      screenId: vishaalScreen1.id,
      price: 220,
    },
    // Vishaal Madurai – Screen 2 IMAX – Lucky Bhaskar
    {
      id: "st-vishaal-2-lucky-1",
      startsAt: showtime(0, 11, 0),
      platform: Platform.BOOKMYSHOW,
      movieId: movie2.id,
      screenId: vishaalScreen2.id,
      price: 350,
    },
    {
      id: "st-vishaal-2-lucky-2",
      startsAt: showtime(0, 16, 0),
      platform: Platform.TICKETNEW,
      movieId: movie2.id,
      screenId: vishaalScreen2.id,
      price: 350,
    },
    // INOX Madurai – Singham
    {
      id: "st-inox-mdu-singham-1",
      startsAt: showtime(0, 9, 30),
      platform: Platform.BOOKMYSHOW,
      movieId: movie3.id,
      screenId: inoxScreen1.id,
      price: 200,
    },
    {
      id: "st-inox-mdu-singham-2",
      startsAt: showtime(0, 13, 0),
      platform: Platform.TICKETNEW,
      movieId: movie3.id,
      screenId: inoxScreen1.id,
      price: 200,
    },
    // Vetri – Kalki
    {
      id: "st-vetri-kalki-1",
      startsAt: showtime(0, 10, 30),
      platform: Platform.BOOKMYSHOW,
      movieId: movie1.id,
      screenId: vetriScreen1.id,
      price: 180,
    },
    // PVR Chennai – Lucky Bhaskar
    {
      id: "st-pvr-chen-lucky-1",
      startsAt: showtime(0, 11, 30),
      platform: Platform.BOOKMYSHOW,
      movieId: movie2.id,
      screenId: pvrScreen1.id,
      price: 300,
    },
    {
      id: "st-pvr-chen-lucky-2",
      startsAt: showtime(0, 15, 0),
      platform: Platform.TICKETNEW,
      movieId: movie2.id,
      screenId: pvrScreen1.id,
      price: 300,
    },
    // INOX Chennai IMAX – Kalki
    {
      id: "st-inox-chen-kalki-1",
      startsAt: showtime(0, 12, 0),
      platform: Platform.BOOKMYSHOW,
      movieId: movie1.id,
      screenId: inoxChenScreen1.id,
      price: 400,
    },
    // PVR Bengaluru – Singham
    {
      id: "st-pvr-beng-singham-1",
      startsAt: showtime(0, 10, 0),
      platform: Platform.BOOKMYSHOW,
      movieId: movie3.id,
      screenId: pvrBengScreen1.id,
      price: 250,
    },
  ];

  for (const def of showtimeDefs) {
    // Get screen info for grid generation
    const screen = await prisma.screen.findUnique({
      where: { id: def.screenId },
    });
    if (!screen) continue;

    const st = await prisma.showtime.upsert({
      where: { id: def.id },
      update: {},
      create: {
        id: def.id,
        startsAt: def.startsAt,
        platform: def.platform,
        price: def.price,
        movieId: def.movieId,
        screenId: def.screenId,
      },
    });

    // Check if seats already exist
    const existingSeats = await prisma.seat.count({
      where: { showtimeId: st.id },
    });
    if (existingSeats > 0) {
      console.log(`  ↳ Seats already seeded for ${st.id}`);
      continue;
    }

    const rows = screen.totalRows;
    const cols = screen.totalCols;

    // Realistic aisle columns (roughly 1/3 and 2/3)
    const aisle1 = Math.floor(cols / 3);
    const aisle2 = Math.floor((cols * 2) / 3);
    const aisleColsAfter = [aisle1, aisle2];

    // Randomly varied occupied clusters per showtime
    const occupiedClusters = [
      { r: 5, c: 8, size: 3 },
      { r: 6, c: 12, size: 4 },
      { r: 8, c: 5, size: 2 },
      { r: 9, c: 15, size: 3 },
      { r: 10, c: 9, size: 2 },
      { r: 11, c: 3, size: 3 },
      { r: 12, c: 11, size: 2 },
      { r: 3, c: 7, size: 2 },
      { r: 4, c: 16, size: 3 },
      { r: 7, c: 1, size: 2 },
    ];

    const seatData = buildSeatGrid(rows, cols, aisleColsAfter, occupiedClusters);

    await prisma.seat.createMany({
      data: seatData.map((s) => ({
        row: s.row,
        col: s.col,
        label: s.label,
        status: s.status,
        price: s.price,
        showtimeId: st.id,
      })),
    });

    console.log(
      `  ✓ Seeded ${seatData.length} seats for showtime ${st.id} (${rows}×${cols})`
    );
  }

  console.log("✅  Seeding complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
