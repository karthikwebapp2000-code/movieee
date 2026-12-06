/**
 * lib/firestore.ts
 * ----------------
 * Complete data-access layer over Firebase Firestore.
 * Replaces Prisma entirely.
 *
 * Data model (Firestore collections):
 *   cities      { name }
 *   movies      { title, posterUrl, durationMn, genre, language }
 *   cinemas     { name, address, cityId }
 *   screens     { name, totalRows, totalCols, isImax, cinemaId }
 *   showtimes   { startsAt, platform, externalId, price, movieId, screenId,
 *                 + denormalised: movieTitle, screenName, cinemaName,
 *                   cityName, cityId, isImax, moviePosterUrl, ... }
 *   seats       doc id = `${showtimeId}_${row}_${col}`
 *               { row, col, label, status, price, showtimeId }
 */

import { getDb } from "./firebase";
import type { Firestore, CollectionReference, DocumentData } from "firebase-admin/firestore";

// ── Domain types ─────────────────────────────────────────────────────────────

export interface City {
  id: string;
  name: string;
}

export interface Movie {
  id: string;
  title: string;
  posterUrl: string;
  durationMn: number;
  genre: string;
  language: string;
}

export interface Cinema {
  id: string;
  name: string;
  address: string;
  cityId: string;
}

export interface Screen {
  id: string;
  name: string;
  totalRows: number;
  totalCols: number;
  isImax: boolean;
  cinemaId: string;
}

export interface FSSeat {
  id: string;
  row: number;
  col: number;
  label: string;
  status: "AVAILABLE" | "SOLD" | "AISLE";
  price: number;
  showtimeId: string;
}

export interface FSShowtime {
  id: string;
  startsAt: string;
  platform: "BOOKMYSHOW" | "TICKETNEW";
  externalId?: string | null;
  price: number;
  movieId: string;
  screenId: string;
  // Denormalised for filter queries (Firestore can't JOIN)
  movieTitle: string;
  movieLanguage: string;
  movieGenre: string;
  moviePosterUrl: string;
  movieDurationMn: number;
  screenName: string;
  isImax: boolean;
  cinemaName: string;
  cityName: string;
  cityId: string;
}

/** Full showtime detail returned to the frontend */
export interface ShowtimeDetail {
  id: string;
  startsAt: string;
  platform: "BOOKMYSHOW" | "TICKETNEW";
  externalId?: string | null;
  price: number;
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
  seats: FSSeat[];
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function docToObj<T>(doc: FirebaseFirestore.DocumentSnapshot): T {
  return { id: doc.id, ...doc.data() } as T;
}

function col(name: string): CollectionReference<DocumentData> {
  return getDb().collection(name);
}

function slugify(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
}

// ── Cities ───────────────────────────────────────────────────────────────────

export async function getCities(): Promise<City[]> {
  const snap = await col("cities").orderBy("name").get();
  return snap.docs.map((d) => docToObj<City>(d));
}

export async function upsertCity(name: string): Promise<City> {
  const snap = await col("cities").where("name", "==", name).limit(1).get();
  if (!snap.empty) return docToObj<City>(snap.docs[0]);
  const ref = col("cities").doc();
  await ref.set({ name });
  return { id: ref.id, name };
}

// ── Movies ───────────────────────────────────────────────────────────────────

export async function getMovies(): Promise<Movie[]> {
  const snap = await col("movies").orderBy("title").get();
  return snap.docs.map((d) => docToObj<Movie>(d));
}

export async function upsertMovie(
  data: Omit<Movie, "id">,
  customId?: string
): Promise<Movie> {
  const id = customId ?? `movie-${slugify(data.title)}`;
  const ref = col("movies").doc(id);
  const existing = await ref.get();
  if (existing.exists) return docToObj<Movie>(existing);
  await ref.set(data);
  return { id, ...data };
}

// ── Cinemas ──────────────────────────────────────────────────────────────────

export async function getCinemas(): Promise<Cinema[]> {
  const snap = await col("cinemas").get();
  return snap.docs.map((d) => docToObj<Cinema>(d));
}

export async function upsertCinema(
  data: Omit<Cinema, "id">,
  customId?: string
): Promise<Cinema> {
  const id = customId ?? `cinema-${slugify(data.name)}-${data.cityId.slice(0, 8)}`;
  const ref = col("cinemas").doc(id);
  const existing = await ref.get();
  if (existing.exists) return docToObj<Cinema>(existing);
  await ref.set(data);
  return { id, ...data };
}

// ── Screens ──────────────────────────────────────────────────────────────────

export async function getScreensByCinema(cinemaId: string): Promise<Screen[]> {
  const snap = await col("screens").where("cinemaId", "==", cinemaId).get();
  return snap.docs.map((d) => docToObj<Screen>(d));
}

export async function upsertScreen(
  data: Omit<Screen, "id">,
  customId?: string
): Promise<Screen> {
  const id = customId ?? `screen-${slugify(data.name)}-${data.cinemaId.slice(0, 8)}`;
  const ref = col("screens").doc(id);
  await ref.set(data, { merge: true });
  return { id, ...data };
}

// ── Showtimes ────────────────────────────────────────────────────────────────

export async function getShowtimes(filters: {
  cityName?: string;
  movieId?: string;
  platform?: string;
}): Promise<FSShowtime[]> {
  const db = getDb();

  // Today's window
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date();
  endOfDay.setHours(23, 59, 59, 999);

  let q = db.collection("showtimes") as FirebaseFirestore.Query;

  if (filters.cityName) q = q.where("cityName", "==", filters.cityName);
  if (filters.movieId)  q = q.where("movieId",  "==", filters.movieId);
  if (filters.platform) q = q.where("platform",  "==", filters.platform);

  q = q
    .where("startsAt", ">=", startOfDay.toISOString())
    .where("startsAt", "<=", endOfDay.toISOString())
    .orderBy("startsAt");

  const snap = await q.get();
  return snap.docs.map((d) => docToObj<FSShowtime>(d));
}

export async function getShowtimeById(id: string): Promise<ShowtimeDetail | null> {
  const db = getDb();

  const doc = await db.collection("showtimes").doc(id).get();
  if (!doc.exists) return null;

  const st = docToObj<FSShowtime>(doc);

  // Load seats (ordered by row then col)
  const seatsSnap = await db
    .collection("seats")
    .where("showtimeId", "==", id)
    .orderBy("row")
    .orderBy("col")
    .get();

  const seats = seatsSnap.docs.map((d) => docToObj<FSSeat>(d));

  // Load screen + cinema + city from stored IDs
  const [screenDoc, movieDoc] = await Promise.all([
    db.collection("screens").doc(st.screenId).get(),
    db.collection("movies").doc(st.movieId).get(),
  ]);

  const screen = screenDoc.exists
    ? docToObj<Screen>(screenDoc)
    : {
        id: st.screenId,
        name: st.screenName,
        totalRows: Math.max(...seats.map((s) => s.row)) + 1,
        totalCols: Math.max(...seats.map((s) => s.col)) + 1,
        isImax: st.isImax,
        cinemaId: "",
      };

  const cinemaDoc = screen.cinemaId
    ? await db.collection("cinemas").doc(screen.cinemaId).get()
    : null;

  const cinema = cinemaDoc?.exists
    ? docToObj<Cinema>(cinemaDoc)
    : { id: "", name: st.cinemaName, address: st.cinemaName, cityId: st.cityId };

  const movie = movieDoc.exists
    ? docToObj<Movie>(movieDoc)
    : {
        id: st.movieId,
        title: st.movieTitle,
        posterUrl: st.moviePosterUrl ?? "",
        durationMn: st.movieDurationMn ?? 0,
        genre: st.movieGenre ?? "Unknown",
        language: st.movieLanguage ?? "Unknown",
      };

  return {
    id: st.id,
    startsAt: st.startsAt,
    platform: st.platform,
    externalId: st.externalId ?? null,
    price: st.price,
    movie: { id: movie.id, title: movie.title, posterUrl: movie.posterUrl, durationMn: movie.durationMn, genre: movie.genre, language: movie.language },
    screen: {
      id: screen.id,
      name: screen.name,
      totalRows: screen.totalRows,
      totalCols: screen.totalCols,
      isImax: screen.isImax,
      cinema: {
        id: cinema.id,
        name: cinema.name,
        address: cinema.address,
        city: { id: st.cityId, name: st.cityName },
      },
    },
    seats,
  };
}

export async function upsertShowtime(data: Omit<FSShowtime, "id">): Promise<FSShowtime> {
  const db = getDb();

  // Find existing by screenId + startsAt
  const existing = await db
    .collection("showtimes")
    .where("screenId", "==", data.screenId)
    .where("startsAt", "==", data.startsAt)
    .limit(1)
    .get();

  if (!existing.empty) {
    const ref = existing.docs[0].ref;
    await ref.update({
      platform: data.platform,
      externalId: data.externalId ?? null,
    });
    return { id: ref.id, ...data };
  }

  const ref = db.collection("showtimes").doc();
  await ref.set(data);
  return { id: ref.id, ...data };
}

// ── Seats (batch write) ──────────────────────────────────────────────────────

export async function upsertSeats(
  seats: Omit<FSSeat, "id">[]
): Promise<void> {
  const db = getDb();
  const BATCH_SIZE = 400; // Firestore max per batch is 500

  for (let i = 0; i < seats.length; i += BATCH_SIZE) {
    const batch = db.batch();
    for (const seat of seats.slice(i, i + BATCH_SIZE)) {
      const id = `${seat.showtimeId}_${seat.row}_${seat.col}`;
      batch.set(db.collection("seats").doc(id), seat, { merge: true });
    }
    await batch.commit();
  }
}

// ── Stats ────────────────────────────────────────────────────────────────────

export async function getStats(): Promise<{
  cinemaCount: number;
  movieCount: number;
  showtimeCount: number;
  seatCount: number;
}> {
  const db = getDb();
  const [cinemas, movies, showtimes, seats] = await Promise.all([
    db.collection("cinemas").count().get(),
    db.collection("movies").count().get(),
    db.collection("showtimes").count().get(),
    db.collection("seats").where("status", "==", "AVAILABLE").count().get(),
  ]);
  return {
    cinemaCount: cinemas.data().count,
    movieCount: movies.data().count,
    showtimeCount: showtimes.data().count,
    seatCount: seats.data().count,
  };
}

// ── Cinemas page data ─────────────────────────────────────────────────────────

export async function getCitiesWithCinemas() {
  const db = getDb();

  const [citiesSnap, cinemasSnap, screensSnap] = await Promise.all([
    db.collection("cities").orderBy("name").get(),
    db.collection("cinemas").get(),
    db.collection("screens").get(),
  ]);

  const cities = citiesSnap.docs.map((d) => docToObj<City>(d));
  const cinemas = cinemasSnap.docs.map((d) => docToObj<Cinema>(d));
  const screens = screensSnap.docs.map((d) => docToObj<Screen>(d));

  // Showtime counts per screen
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const showtimesSnap = await db
    .collection("showtimes")
    .where("startsAt", ">=", today.toISOString())
    .get();

  const showtimeCountByScreen = new Map<string, number>();
  for (const d of showtimesSnap.docs) {
    const screenId = d.data().screenId as string;
    showtimeCountByScreen.set(screenId, (showtimeCountByScreen.get(screenId) ?? 0) + 1);
  }

  return cities.map((city) => ({
    ...city,
    cinemas: cinemas
      .filter((c) => c.cityId === city.id)
      .map((cinema) => ({
        ...cinema,
        screens: screens
          .filter((s) => s.cinemaId === cinema.id)
          .map((screen) => ({
            ...screen,
            showtimeCount: showtimeCountByScreen.get(screen.id) ?? 0,
          })),
      })),
  }));
}
