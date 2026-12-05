"use client";

import { useState, useEffect } from "react";
import clsx from "clsx";

interface City { id: string; name: string; }
interface Movie { id: string; title: string; language: string; genre: string; }
interface ShowtimeSummary {
  id: string;
  startsAt: string;
  platform: "BOOKMYSHOW" | "TICKETNEW";
  price: number;
  movie: { id: string; title: string; language: string; };
  screen: { name: string; isImax: boolean; cinema: { name: string; city: { name: string } } };
  _count?: { seats: number };
}

interface FilterBarProps {
  onSelectShowtime: (showtimeId: string) => void;
  ticketCount: number;
  onTicketCountChange: (n: number) => void;
  selectedShowtimeId: string | null;
}

export function FilterBar({
  onSelectShowtime,
  ticketCount,
  onTicketCountChange,
  selectedShowtimeId,
}: FilterBarProps) {
  const [cities, setCities] = useState<City[]>([]);
  const [movies, setMovies] = useState<Movie[]>([]);
  const [showtimes, setShowtimes] = useState<ShowtimeSummary[]>([]);
  const [selectedCity, setSelectedCity] = useState("");
  const [selectedMovie, setSelectedMovie] = useState("");
  const [selectedPlatform, setSelectedPlatform] = useState<"" | "BOOKMYSHOW" | "TICKETNEW">("");
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [loadingShowtimes, setLoadingShowtimes] = useState(false);

  // Load cities + movies on mount
  useEffect(() => {
    fetch("/api/meta")
      .then((r) => r.json())
      .then(({ cities, movies }) => {
        setCities(cities ?? []);
        setMovies(movies ?? []);
        if (cities?.length > 0) setSelectedCity(cities[0].name);
      })
      .catch(console.error)
      .finally(() => setLoadingMeta(false));
  }, []);

  // Load showtimes when filters change
  useEffect(() => {
    const params = new URLSearchParams();
    if (selectedCity) params.set("city", selectedCity);
    if (selectedMovie) params.set("movie", selectedMovie);
    if (selectedPlatform) params.set("platform", selectedPlatform);

    setLoadingShowtimes(true);
    fetch(`/api/showtimes?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => setShowtimes(Array.isArray(data) ? data : []))
      .catch(console.error)
      .finally(() => setLoadingShowtimes(false));
  }, [selectedCity, selectedMovie, selectedPlatform]);

  const selectClass =
    "bg-gray-800 border border-gray-700 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer hover:border-gray-600 transition-colors";

  return (
    <div className="bg-gray-900/60 px-4 py-3">
      {/* Filter controls */}
      <div className="flex flex-wrap gap-3 items-end mb-3">
        {/* City */}
        <div className="flex flex-col gap-1">
          <label className="text-[10px] text-gray-500 font-semibold uppercase tracking-widest">City</label>
          <select className={selectClass} value={selectedCity} onChange={(e) => setSelectedCity(e.target.value)}>
            <option value="">All Cities</option>
            {cities.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
          </select>
        </div>

        {/* Movie */}
        <div className="flex flex-col gap-1">
          <label className="text-[10px] text-gray-500 font-semibold uppercase tracking-widest">Movie</label>
          <select className={selectClass} value={selectedMovie} onChange={(e) => setSelectedMovie(e.target.value)}>
            <option value="">All Movies</option>
            {movies.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
          </select>
        </div>

        {/* Platform */}
        <div className="flex flex-col gap-1">
          <label className="text-[10px] text-gray-500 font-semibold uppercase tracking-widest">Platform</label>
          <div className="flex gap-1">
            {(["", "BOOKMYSHOW", "TICKETNEW"] as const).map((p) => (
              <button
                key={p}
                onClick={() => setSelectedPlatform(p)}
                className={clsx(
                  "text-xs px-3 py-2 rounded-lg border font-semibold transition-colors",
                  selectedPlatform === p
                    ? p === "BOOKMYSHOW"
                      ? "bg-red-700/70 border-red-600 text-white"
                      : p === "TICKETNEW"
                      ? "bg-blue-700/70 border-blue-600 text-white"
                      : "bg-indigo-600 border-indigo-500 text-white"
                    : "bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-500"
                )}
              >
                {p === "" ? "All" : p === "BOOKMYSHOW" ? "BMS" : "TN"}
              </button>
            ))}
          </div>
        </div>

        {/* Ticket count */}
        <div className="flex flex-col gap-1">
          <label className="text-[10px] text-gray-500 font-semibold uppercase tracking-widest">Tickets</label>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <button
                key={n}
                onClick={() => onTicketCountChange(n)}
                className={clsx(
                  "w-9 h-9 rounded-lg text-sm font-bold transition-colors",
                  ticketCount === n
                    ? "bg-indigo-600 text-white shadow-lg shadow-indigo-900/50"
                    : "bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white border border-gray-700"
                )}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        {/* Loading indicator */}
        {loadingShowtimes && (
          <div className="flex items-center gap-2 text-gray-500 text-xs pb-1">
            <div className="w-3 h-3 border border-gray-500 border-t-transparent rounded-full animate-spin" />
            Loading…
          </div>
        )}
      </div>

      {/* Showtime pills */}
      {showtimes.length > 0 && (
        <div className="flex flex-wrap gap-2 overflow-x-auto pb-1">
          {showtimes.map((st) => {
            const time = new Date(st.startsAt).toLocaleTimeString("en-IN", {
              hour: "2-digit",
              minute: "2-digit",
              hour12: true,
            });
            const isSelected = selectedShowtimeId === st.id;
            const isBMS = st.platform === "BOOKMYSHOW";

            return (
              <button
                key={st.id}
                onClick={() => onSelectShowtime(st.id)}
                className={clsx(
                  "flex flex-col items-start px-3 py-2 rounded-xl border text-left transition-all shrink-0",
                  isSelected
                    ? "border-indigo-500 bg-indigo-900/50 shadow-lg shadow-indigo-900/30"
                    : "border-gray-700 bg-gray-800/60 hover:border-gray-500 hover:bg-gray-800"
                )}
              >
                <div className="flex items-center gap-2">
                  <span className="text-white font-bold text-sm">{time}</span>
                  <span
                    className={clsx(
                      "text-[10px] font-black px-1.5 py-0.5 rounded",
                      isBMS
                        ? "bg-red-700/60 text-red-200"
                        : "bg-blue-700/60 text-blue-200"
                    )}
                  >
                    {isBMS ? "BMS" : "TN"}
                  </span>
                  {st.screen.isImax && (
                    <span className="text-[10px] font-bold text-indigo-400">IMAX</span>
                  )}
                </div>
                <span className="text-gray-400 text-xs truncate max-w-[200px]">
                  {st.screen.cinema.name}
                </span>
                <span className="text-gray-600 text-[11px] truncate max-w-[200px]">
                  {st.movie.title}
                </span>
                <span className="text-indigo-400 text-[11px] font-mono font-bold">
                  ₹{st.price}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {!loadingShowtimes && showtimes.length === 0 && !loadingMeta && (
        <p className="text-gray-600 text-sm py-1">
          No showtimes for selected filters.{" "}
          <a href="/import" className="text-indigo-400 hover:underline">Import one →</a>
        </p>
      )}
    </div>
  );
}
