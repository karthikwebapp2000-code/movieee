/**
 * lib/seed-firebase.ts
 * --------------------
 * One-time seed script. Run from web/ directory:
 *
 *   npx ts-node --esm lib/seed-firebase.ts
 *
 * Requires ./service-account.json (downloaded from Firebase console).
 * NEVER commit service-account.json — it is in .gitignore.
 */

import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { readFileSync } from "fs";
import { resolve } from "path";

// ── Bootstrap Firebase with local service account ────────────────────────────

const saPath = resolve(process.cwd(), "service-account.json");
let serviceAccount: Record<string, string>;
try {
  serviceAccount = JSON.parse(readFileSync(saPath, "utf-8"));
} catch {
  console.error("❌  service-account.json not found in web/");
  console.error("    Download it from: Firebase Console → Project Settings → Service Accounts");
  process.exit(1);
}

initializeApp({ credential: cert(serviceAccount as any) });
const db = getFirestore();
db.settings({ ignoreUndefinedProperties: true });

// ── Helpers ──────────────────────────────────────────────────────────────────

const ROW_LABELS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function buildSeats(
  rows: number,
  cols: number,
  showtimeId: string
): Array<{ row: number; col: number; label: string; status: string; price: number; showtimeId: string }> {
  const aisle1 = Math.floor(cols / 3);
  const aisle2 = Math.floor((cols * 2) / 3);

  // Realistic occupied clusters
  const occupied = new Set<string>();
  const clusters = [[5,8,3],[6,12,4],[8,5,2],[9,15,3],[10,9,2],[11,3,3],[12,11,2],[3,7,2],[4,16,3],[7,1,2]];
  for (const [r, c, size] of clusters) {
    for (let dr = 0; dr < size; dr++) {
      for (let dc = 0; dc < size; dc++) {
        if (r + dr < rows && c + dc < cols) {
          occupied.add(`${r + dr},${c + dc}`);
        }
      }
    }
  }

  const seats = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const isAisle = c === aisle1 || c === aisle2;
      const isSold = occupied.has(`${r},${c}`);
      const relRow = r / rows;
      const price = relRow < 0.25 ? 150 : relRow < 0.5 ? 180 : relRow < 0.75 ? 220 : 250;
      seats.push({
        row: r,
        col: c,
        label: `${ROW_LABELS[r] ?? `R${r + 1}`}${c + 1}`,
        status: isAisle ? "AISLE" : isSold ? "SOLD" : "AVAILABLE",
        price,
        showtimeId,
      });
    }
  }
  return seats;
}

async function batchWrite(items: Array<{ id: string; col: string; data: Record<string, unknown> }>) {
  const BATCH_SIZE = 400;
  for (let i = 0; i < items.length; i += BATCH_SIZE) {
    const batch = db.batch();
    for (const item of items.slice(i, i + BATCH_SIZE)) {
      batch.set(db.collection(item.col).doc(item.id), item.data, { merge: true });
    }
    await batch.commit();
  }
}

function showtime(daysOffset: number, hours: number, mins = 0): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + daysOffset);
  d.setHours(hours, mins, 0, 0);
  return d.toISOString();
}

// ── Seed data ─────────────────────────────────────────────────────────────────

const MOVIES = [
  { id: "movie-kalki",         title: "Kalki 2898-AD",   posterUrl: "https://image.tmdb.org/t/p/w500/1E5baAaEse26fej7uHcjOgEE2t2.jpg", durationMn: 180, genre: "Sci-Fi / Action",  language: "Tamil" },
  { id: "movie-lucky-bhaskar", title: "Lucky Bhaskar",   posterUrl: "https://image.tmdb.org/t/p/w500/5Yqh2Qi3MdJRbSqMiMp4VIOGwuM.jpg", durationMn: 150, genre: "Drama / Thriller", language: "Telugu" },
  { id: "movie-singham",       title: "Singham Again",   posterUrl: "https://image.tmdb.org/t/p/w500/xDqedpX6juDwJ9TBpXHMhN5tszB.jpg", durationMn: 155, genre: "Action",           language: "Hindi" },
];

type ShowDef = { movie: string; t: string; plat: string; price: number };
type ScreenDef = { name: string; rows: number; cols: number; isImax: boolean; shows: ShowDef[] };
type CinemaDef = { name: string; addr: string; city: string; screens: ScreenDef[] };

const CINEMA_DATA: CinemaDef[] = [
  {
    cinema: { name: "Vishaal De Mall",      addr: "Bypass Road, Madurai – 625010",           city: "Madurai" },
    screens: [
      { name: "Screen 1 (Gold)",            rows: 14, cols: 20, isImax: false, shows: [
        { movie: "movie-kalki",         t: showtime(0,10),    plat: "BOOKMYSHOW", price: 220 },
        { movie: "movie-kalki",         t: showtime(0,14,30), plat: "TICKETNEW",  price: 220 },
        { movie: "movie-kalki",         t: showtime(1,10),    plat: "BOOKMYSHOW", price: 220 },
      ]},
      { name: "Screen 2 (Platinum IMAX)",   rows: 18, cols: 24, isImax: true,  shows: [
        { movie: "movie-lucky-bhaskar", t: showtime(0,11),    plat: "BOOKMYSHOW", price: 350 },
        { movie: "movie-lucky-bhaskar", t: showtime(0,16),    plat: "TICKETNEW",  price: 350 },
      ]},
    ],
  },
  {
    cinema: { name: "INOX Madurai",         addr: "Fun Republic Mall, Anna Nagar, Madurai",   city: "Madurai" },
    screens: [
      { name: "Screen 1",                   rows: 15, cols: 22, isImax: false, shows: [
        { movie: "movie-singham",       t: showtime(0,9,30),  plat: "BOOKMYSHOW", price: 200 },
        { movie: "movie-singham",       t: showtime(0,13),    plat: "TICKETNEW",  price: 200 },
      ]},
    ],
  },
  {
    cinema: { name: "Vetri Cinemas",        addr: "East Veli Street, Madurai – 625001",       city: "Madurai" },
    screens: [
      { name: "Screen 1",                   rows: 12, cols: 18, isImax: false, shows: [
        { movie: "movie-kalki",         t: showtime(0,10,30), plat: "BOOKMYSHOW", price: 180 },
      ]},
    ],
  },
  {
    cinema: { name: "PVR VR Mall",          addr: "VR Chennai, Anna Salai, Chennai – 600002", city: "Chennai" },
    screens: [
      { name: "LUXE Screen 1",              rows: 16, cols: 24, isImax: false, shows: [
        { movie: "movie-lucky-bhaskar", t: showtime(0,11,30), plat: "BOOKMYSHOW", price: 300 },
        { movie: "movie-lucky-bhaskar", t: showtime(0,15),    plat: "TICKETNEW",  price: 300 },
      ]},
    ],
  },
  {
    cinema: { name: "INOX Express Avenue",  addr: "Express Avenue Mall, Royapettah, Chennai", city: "Chennai" },
    screens: [
      { name: "IMAX Screen",                rows: 20, cols: 28, isImax: true,  shows: [
        { movie: "movie-kalki",         t: showtime(0,12),    plat: "BOOKMYSHOW", price: 400 },
      ]},
    ],
  },
  {
    cinema: { name: "PVR Forum Nexus Mall", addr: "Forum Nexus Mall, Whitefield, Bengaluru",  city: "Bengaluru" },
    screens: [
      { name: "Screen 1 (4DX)",             rows: 14, cols: 20, isImax: false, shows: [
        { movie: "movie-singham",       t: showtime(0,10),    plat: "BOOKMYSHOW", price: 250 },
      ]},
    ],
  },
] as any;

// ── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log("🌱  Seeding Firestore…\n");

  // ── Cities ────────────────────────────────────────────────────────────────
  const cityIds: Record<string, string> = {};
  for (const name of ["Madurai", "Chennai", "Bengaluru"]) {
    const snap = await db.collection("cities").where("name", "==", name).limit(1).get();
    let id: string;
    if (!snap.empty) {
      id = snap.docs[0].id;
    } else {
      const ref = db.collection("cities").doc();
      await ref.set({ name });
      id = ref.id;
    }
    cityIds[name] = id;
    console.log(`  ✓ City: ${name} (${id})`);
  }

  // ── Movies ────────────────────────────────────────────────────────────────
  for (const { id, ...data } of MOVIES) {
    await db.collection("movies").doc(id).set(data, { merge: true });
    console.log(`  ✓ Movie: ${data.title}`);
  }

  // ── Cinemas + Screens + Showtimes + Seats ─────────────────────────────────
  for (const entry of CINEMA_DATA) {
    const { cinema, screens } = entry as { cinema: CinemaDef["cinema"]; screens: ScreenDef[] };
    const cityId = cityIds[cinema.city];

    // Upsert cinema
    const cinemaSnap = await db.collection("cinemas").where("name", "==", cinema.name).limit(1).get();
    let cinemaId: string;
    if (!cinemaSnap.empty) {
      cinemaId = cinemaSnap.docs[0].id;
    } else {
      const ref = db.collection("cinemas").doc();
      await ref.set({ name: cinema.name, address: cinema.addr, cityId });
      cinemaId = ref.id;
    }
    console.log(`\n  🎪  ${cinema.name} (${cinema.city})`);

    for (const screen of screens) {
      // Upsert screen
      const screenSnap = await db.collection("screens")
        .where("cinemaId", "==", cinemaId)
        .where("name", "==", screen.name)
        .limit(1).get();
      let screenId: string;
      if (!screenSnap.empty) {
        screenId = screenSnap.docs[0].id;
      } else {
        const ref = db.collection("screens").doc();
        await ref.set({
          name: screen.name,
          totalRows: screen.rows,
          totalCols: screen.cols,
          isImax: screen.isImax,
          cinemaId,
        });
        screenId = ref.id;
      }
      console.log(`    🖥  ${screen.name} (${screen.rows}×${screen.cols}${screen.isImax ? " IMAX" : ""})`);

      for (const show of screen.shows) {
        const movie = MOVIES.find((m) => m.id === show.movie)!;

        // Check existing showtime
        const stSnap = await db.collection("showtimes")
          .where("screenId", "==", screenId)
          .where("startsAt", "==", show.t)
          .limit(1).get();

        let showtimeId: string;
        const stData = {
          startsAt: show.t,
          platform: show.plat,
          externalId: null,
          price: show.price,
          movieId: movie.id,
          screenId,
          // Denormalised fields
          movieTitle: movie.title,
          movieLanguage: movie.language,
          movieGenre: movie.genre,
          moviePosterUrl: movie.posterUrl,
          movieDurationMn: movie.durationMn,
          screenName: screen.name,
          isImax: screen.isImax,
          cinemaName: cinema.name,
          cityName: cinema.city,
          cityId,
        };

        if (!stSnap.empty) {
          showtimeId = stSnap.docs[0].id;
          await stSnap.docs[0].ref.set(stData, { merge: true });
        } else {
          const ref = db.collection("showtimes").doc();
          await ref.set(stData);
          showtimeId = ref.id;
        }

        const time = new Date(show.t).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
        console.log(`       ⏰ ${time} ${show.plat} (${showtimeId.slice(0, 8)}…)`);

        // Check if seats already exist
        const existingSeats = await db.collection("seats")
          .where("showtimeId", "==", showtimeId)
          .count().get();

        if (existingSeats.data().count > 0) {
          console.log(`          ↳ ${existingSeats.data().count} seats already exist — skipping`);
          continue;
        }

        // Write seats
        const seats = buildSeats(screen.rows, screen.cols, showtimeId);
        const seatItems = seats.map((s) => ({
          id: `${showtimeId}_${s.row}_${s.col}`,
          col: "seats",
          data: s as unknown as Record<string, unknown>,
        }));
        await batchWrite(seatItems);
        console.log(`          ↳ ${seats.length} seats written`);
      }
    }
  }

  console.log("\n✅  Firestore seeding complete!");
  process.exit(0);
}

main().catch((e) => {
  console.error("❌  Seed error:", e);
  process.exit(1);
});
