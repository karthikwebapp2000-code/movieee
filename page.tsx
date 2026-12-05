"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
interface SeatCell {
  row: number;
  col: number;
  status: "AVAILABLE" | "SOLD" | "AISLE";
  price: number;
}

type DrawMode = "AVAILABLE" | "SOLD" | "AISLE" | "ERASE";

const PLATFORMS = ["BOOKMYSHOW", "TICKETNEW"] as const;
const CITIES = ["Madurai", "Chennai", "Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Kolkata", "Pune", "Other"];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const ROW_LABELS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
function label(row: number, col: number, aisleCols: Set<number>): string {
  // Count non-aisle cols before this col
  let seatNum = 0;
  for (let c = 0; c <= col; c++) {
    if (!aisleCols.has(c)) seatNum++;
  }
  return `${ROW_LABELS[row] ?? `R${row + 1}`}${seatNum}`;
}

function buildGrid(rows: number, cols: number): SeatCell[][] {
  return Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => ({
      row: r,
      col: c,
      status: "AVAILABLE" as const,
      price: 220,
    }))
  );
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export default function ImportPage() {
  const router = useRouter();

  // Form state
  const [platform, setPlatform] = useState<typeof PLATFORMS[number]>("BOOKMYSHOW");
  const [movieTitle, setMovieTitle] = useState("");
  const [cinemaName, setCinemaName] = useState("");
  const [city, setCity] = useState("Madurai");
  const [customCity, setCustomCity] = useState("");
  const [screenName, setScreenName] = useState("Screen 1");
  const [isImax, setIsImax] = useState(false);
  const [externalId, setExternalId] = useState("");
  const [startsAt, setStartsAt] = useState(() => {
    const d = new Date();
    d.setHours(10, 0, 0, 0);
    return d.toISOString().slice(0, 16);
  });

  // Grid state
  const [rows, setRows] = useState(12);
  const [cols, setCols] = useState(18);
  const [grid, setGrid] = useState<SeatCell[][]>(() => buildGrid(12, 18));
  const [drawMode, setDrawMode] = useState<DrawMode>("SOLD");
  const [defaultPrice, setDefaultPrice] = useState(220);
  const [isDrawing, setIsDrawing] = useState(false);
  const [aisleCols, setAisleCols] = useState<Set<number>>(new Set());

  // Submission
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ---------------------------------------------------------------------------
  // Grid manipulation
  // ---------------------------------------------------------------------------
  const resizeGrid = useCallback((newRows: number, newCols: number) => {
    setRows(newRows);
    setCols(newCols);
    setGrid((prev) => {
      const next = Array.from({ length: newRows }, (_, r) =>
        Array.from({ length: newCols }, (_, c) => {
          return prev[r]?.[c] ?? {
            row: r, col: c, status: "AVAILABLE" as const, price: defaultPrice,
          };
        })
      );
      return next;
    });
  }, [defaultPrice]);

  const paintCell = useCallback((r: number, c: number) => {
    setGrid((prev) => {
      const next = prev.map((row) => [...row]);
      const cell = { ...next[r][c] };
      if (drawMode === "ERASE") {
        cell.status = "AVAILABLE";
      } else {
        cell.status = drawMode;
        if (drawMode !== "AISLE") cell.price = defaultPrice;
      }
      next[r][c] = cell;

      // Track aisle columns
      if (drawMode === "AISLE") {
        setAisleCols((prev2) => new Set([...prev2, c]));
      }
      return next;
    });
  }, [drawMode, defaultPrice]);

  const toggleAisleCol = useCallback((c: number) => {
    setGrid((prev) => {
      const next = prev.map((row) => [...row]);
      const isCurrentlyAisle = next.every((row) => row[c].status === "AISLE");
      for (let r = 0; r < rows; r++) {
        next[r][c] = {
          ...next[r][c],
          status: isCurrentlyAisle ? "AVAILABLE" : "AISLE",
        };
      }
      setAisleCols((prev2) => {
        const s = new Set(prev2);
        if (isCurrentlyAisle) s.delete(c);
        else s.add(c);
        return s;
      });
      return next;
    });
  }, [rows]);

  const fillRow = useCallback((r: number, status: SeatCell["status"]) => {
    setGrid((prev) => {
      const next = prev.map((row) => [...row]);
      for (let c = 0; c < cols; c++) {
        if (!aisleCols.has(c)) {
          next[r][c] = { ...next[r][c], status, price: defaultPrice };
        }
      }
      return next;
    });
  }, [cols, aisleCols, defaultPrice]);

  const setRowPrice = useCallback((r: number, price: number) => {
    setGrid((prev) => {
      const next = prev.map((row) => [...row]);
      for (let c = 0; c < cols; c++) {
        if (next[r][c].status !== "AISLE") {
          next[r][c] = { ...next[r][c], price };
        }
      }
      return next;
    });
  }, [cols]);

  const fillAll = useCallback((status: SeatCell["status"]) => {
    setGrid((prev) =>
      prev.map((row) =>
        row.map((cell) => ({
          ...cell,
          status: cell.status === "AISLE" ? "AISLE" : status,
          price: defaultPrice,
        }))
      )
    );
  }, [defaultPrice]);

  // ---------------------------------------------------------------------------
  // Submit
  // ---------------------------------------------------------------------------
  const handleSubmit = async () => {
    if (!movieTitle.trim() || !cinemaName.trim()) {
      setError("Please fill in Movie Title and Cinema Name.");
      return;
    }

    const flatSeats = grid.flat().map((cell) => ({
      row: cell.row,
      col: cell.col,
      label: label(cell.row, cell.col, aisleCols),
      status: cell.status,
      price: cell.price,
    }));

    const payload = {
      platform,
      externalId: externalId || `manual-${Date.now()}`,
      movieTitle: movieTitle.trim(),
      cinemaName: cinemaName.trim(),
      cityName: city === "Other" ? customCity.trim() || "Unknown" : city,
      screenName: screenName.trim() || "Screen 1",
      startsAt: new Date(startsAt).toISOString(),
      seats: flatSeats,
      isImax,
    };

    setSyncing(true);
    setError(null);

    try {
      const res = await fetch("/api/sync/seatmap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? `HTTP ${res.status}`);
      }

      const data = await res.json();
      router.push(`/view/${data.showtimeId}`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Unknown error");
      setSyncing(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Colors
  // ---------------------------------------------------------------------------
  const cellColour = (cell: SeatCell): string => {
    if (cell.status === "AISLE") return "#111827";
    if (cell.status === "SOLD") return "#374151";
    // Available: price-based colour
    if (cell.price >= 350) return "#7c3aed";
    if (cell.price >= 250) return "#4f46e5";
    if (cell.price >= 180) return "#2563eb";
    return "#0891b2";
  };

  const CELL_SIZE = 22;
  const CELL_GAP = 2;

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  return (
    <div className="min-h-screen bg-gray-950 text-white">
      {/* Top bar */}
      <div className="border-b border-gray-800 px-5 py-3 flex items-center gap-4">
        <a href="/" className="text-white font-black text-lg">
          🎬 seats<span className="text-indigo-400">.movie</span>
        </a>
        <span className="text-gray-600">/</span>
        <span className="text-gray-300 text-sm font-semibold">Import Seat Map</span>
        <div className="ml-auto flex items-center gap-2 text-xs text-gray-500">
          <span className="bg-indigo-900/40 border border-indigo-800/40 text-indigo-300 px-2 py-1 rounded">
            No extension needed
          </span>
        </div>
      </div>

      <div className="max-w-7xl mx-auto p-5 grid lg:grid-cols-[320px_1fr] gap-6">
        {/* ── Left panel: metadata ── */}
        <div className="flex flex-col gap-4">
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
            <h2 className="text-white font-bold text-sm uppercase tracking-wider mb-4">
              Showtime Details
            </h2>

            <div className="flex flex-col gap-3">
              {/* Platform */}
              <div>
                <label className="text-xs text-gray-400 mb-1 block">Platform</label>
                <div className="flex gap-2">
                  {PLATFORMS.map((p) => (
                    <button
                      key={p}
                      onClick={() => setPlatform(p)}
                      className={clsx(
                        "flex-1 py-2 rounded-lg text-xs font-bold border transition-colors",
                        platform === p
                          ? p === "BOOKMYSHOW"
                            ? "bg-red-700 border-red-600 text-white"
                            : "bg-blue-700 border-blue-600 text-white"
                          : "bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-500"
                      )}
                    >
                      {p === "BOOKMYSHOW" ? "BookMyShow" : "TicketNew"}
                    </button>
                  ))}
                </div>
              </div>

              {/* Movie */}
              <div>
                <label className="text-xs text-gray-400 mb-1 block">Movie Title *</label>
                <input
                  value={movieTitle}
                  onChange={(e) => setMovieTitle(e.target.value)}
                  placeholder="e.g. Kalki 2898-AD"
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-indigo-500"
                />
              </div>

              {/* Cinema */}
              <div>
                <label className="text-xs text-gray-400 mb-1 block">Cinema Name *</label>
                <input
                  value={cinemaName}
                  onChange={(e) => setCinemaName(e.target.value)}
                  placeholder="e.g. Vishaal De Mall"
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-indigo-500"
                />
              </div>

              {/* City */}
              <div>
                <label className="text-xs text-gray-400 mb-1 block">City</label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                >
                  {CITIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                {city === "Other" && (
                  <input
                    value={customCity}
                    onChange={(e) => setCustomCity(e.target.value)}
                    placeholder="Enter city name"
                    className="mt-2 w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-indigo-500"
                  />
                )}
              </div>

              {/* Screen */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs text-gray-400 mb-1 block">Screen Name</label>
                  <input
                    value={screenName}
                    onChange={(e) => setScreenName(e.target.value)}
                    placeholder="Screen 1"
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-400 mb-1 block">Date & Time</label>
                  <input
                    type="datetime-local"
                    value={startsAt}
                    onChange={(e) => setStartsAt(e.target.value)}
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* IMAX */}
              <label className="flex items-center gap-2 cursor-pointer">
                <div
                  onClick={() => setIsImax(!isImax)}
                  className={clsx(
                    "w-10 h-6 rounded-full transition-colors relative",
                    isImax ? "bg-indigo-600" : "bg-gray-700"
                  )}
                >
                  <div className={clsx(
                    "absolute top-1 w-4 h-4 rounded-full bg-white transition-all",
                    isImax ? "left-5" : "left-1"
                  )} />
                </div>
                <span className="text-sm text-gray-300">IMAX Screen</span>
                {isImax && <span className="text-xs text-indigo-400">(22° rake)</span>}
              </label>

              {/* External ID */}
              <div>
                <label className="text-xs text-gray-400 mb-1 block">
                  Booking URL / ID <span className="text-gray-600">(optional)</span>
                </label>
                <input
                  value={externalId}
                  onChange={(e) => setExternalId(e.target.value)}
                  placeholder="Paste BookMyShow/TicketNew URL"
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>
          </div>

          {/* Grid settings */}
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
            <h2 className="text-white font-bold text-sm uppercase tracking-wider mb-4">
              Grid Size
            </h2>
            <div className="grid grid-cols-2 gap-3 mb-4">
              {[
                { label: "Rows", value: rows, min: 2, max: 30, setter: (v: number) => resizeGrid(v, cols) },
                { label: "Cols", value: cols, min: 4, max: 40, setter: (v: number) => resizeGrid(rows, v) },
              ].map(({ label, value, min, max, setter }) => (
                <div key={label}>
                  <div className="text-xs text-gray-400 mb-1">{label}: <span className="text-white font-mono">{value}</span></div>
                  <input
                    type="range"
                    min={min}
                    max={max}
                    value={value}
                    onChange={(e) => setter(parseInt(e.target.value))}
                    className="w-full accent-indigo-500"
                  />
                </div>
              ))}
            </div>

            {/* Quick fills */}
            <div className="flex flex-col gap-2">
              <p className="text-xs text-gray-500 uppercase tracking-wider">Quick fill</p>
              <div className="flex gap-2 flex-wrap">
                <button onClick={() => fillAll("AVAILABLE")} className="text-xs px-2 py-1 bg-blue-900/40 border border-blue-800/40 text-blue-300 rounded hover:bg-blue-800/40">
                  All Available
                </button>
                <button onClick={() => fillAll("SOLD")} className="text-xs px-2 py-1 bg-gray-800 border border-gray-700 text-gray-400 rounded hover:bg-gray-700">
                  All Sold
                </button>
              </div>
            </div>
          </div>

          {/* Legend & instructions */}
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 text-xs text-gray-400 leading-relaxed">
            <p className="font-semibold text-gray-300 mb-2">How to use</p>
            <ol className="list-decimal list-inside space-y-1">
              <li>Set rows & columns to match the booking page</li>
              <li>Select draw mode (Sold / Aisle) below</li>
              <li>Paint cells to match what you see on the site</li>
              <li>Use the row price slider to set price tiers</li>
              <li>Click "Score & View in 3D" to analyse</li>
            </ol>
          </div>
        </div>

        {/* ── Right panel: grid editor ── */}
        <div className="flex flex-col gap-4">
          {/* Toolbar */}
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 flex flex-wrap gap-3 items-center">
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-400 uppercase tracking-wider">Draw:</span>
              {(["SOLD", "AVAILABLE", "AISLE", "ERASE"] as DrawMode[]).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setDrawMode(mode)}
                  className={clsx(
                    "text-xs px-3 py-1.5 rounded-lg font-semibold border transition-colors",
                    drawMode === mode
                      ? mode === "SOLD" ? "bg-gray-600 border-gray-500 text-white"
                        : mode === "AVAILABLE" ? "bg-blue-600 border-blue-500 text-white"
                        : mode === "AISLE" ? "bg-yellow-700 border-yellow-600 text-white"
                        : "bg-red-900 border-red-700 text-red-200"
                      : "bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-500"
                  )}
                >
                  {mode === "AVAILABLE" ? "Available" : mode === "SOLD" ? "Sold" : mode === "AISLE" ? "Aisle" : "Eraser"}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 ml-auto">
              <span className="text-xs text-gray-400">Default price: ₹</span>
              <input
                type="number"
                min={50}
                max={1500}
                step={10}
                value={defaultPrice}
                onChange={(e) => setDefaultPrice(parseInt(e.target.value) || 200)}
                className="w-20 bg-gray-800 border border-gray-700 rounded px-2 py-1 text-sm text-white font-mono focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Legend */}
          <div className="flex gap-4 flex-wrap px-1">
            {[
              { colour: "#2563eb", label: "Available (₹120–179)" },
              { colour: "#4f46e5", label: "Available (₹180–249)" },
              { colour: "#7c3aed", label: "Available (₹250+)" },
              { colour: "#374151", label: "Sold" },
              { colour: "#111827", label: "Aisle" },
            ].map(({ colour, label }) => (
              <div key={label} className="flex items-center gap-1.5">
                <div className="w-4 h-4 rounded-sm border border-gray-700" style={{ backgroundColor: colour }} />
                <span className="text-gray-500 text-[11px]">{label}</span>
              </div>
            ))}
          </div>

          {/* Seat grid */}
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 overflow-auto">
            {/* Screen indicator */}
            <div className="flex justify-center mb-5">
              <div className="w-2/3 h-2 bg-gradient-to-b from-indigo-400 to-indigo-900 rounded-t-full relative">
                <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-gray-600 text-[10px] uppercase tracking-widest whitespace-nowrap">
                  ◀ SCREEN ▶
                </span>
              </div>
            </div>
            <div className="mt-6" />

            {/* Column headers (click to toggle aisle) */}
            <div className="flex" style={{ marginLeft: 28, marginBottom: 4 }}>
              {Array.from({ length: cols }, (_, c) => (
                <button
                  key={c}
                  onClick={() => toggleAisleCol(c)}
                  title="Click to toggle entire column as aisle"
                  style={{ width: CELL_SIZE, marginRight: CELL_GAP, flexShrink: 0 }}
                  className={clsx(
                    "text-[9px] text-center rounded-sm transition-colors hover:bg-gray-700",
                    aisleCols.has(c) ? "text-yellow-600" : "text-gray-700"
                  )}
                >
                  {c + 1}
                </button>
              ))}
            </div>

            {/* Rows */}
            {grid.map((row, r) => (
              <div key={r} className="flex items-center" style={{ marginBottom: CELL_GAP }}>
                {/* Row label */}
                <span style={{ width: 20, fontSize: 11, color: "#6b7280", textAlign: "right", marginRight: 8, flexShrink: 0 }}>
                  {ROW_LABELS[r] ?? r + 1}
                </span>

                {/* Cells */}
                {row.map((cell, c) => (
                  <div
                    key={c}
                    title={`${label(r, c, aisleCols)} · ${cell.status} · ₹${cell.price}`}
                    style={{
                      width: CELL_SIZE,
                      height: CELL_SIZE,
                      marginRight: CELL_GAP,
                      borderRadius: 3,
                      backgroundColor: cellColour(cell),
                      border: cell.status === "AISLE" ? "1px dashed #374151" : "1px solid transparent",
                      cursor: "pointer",
                      flexShrink: 0,
                      transition: "transform 0.05s",
                    }}
                    onMouseDown={() => { setIsDrawing(true); paintCell(r, c); }}
                    onMouseEnter={() => { if (isDrawing) paintCell(r, c); }}
                    onMouseUp={() => setIsDrawing(false)}
                  />
                ))}

                {/* Row controls */}
                <div className="flex items-center gap-1 ml-2 flex-shrink-0">
                  <button
                    onClick={() => fillRow(r, "SOLD")}
                    title="Fill row as sold"
                    className="text-[10px] text-gray-600 hover:text-gray-400 px-1"
                  >S</button>
                  <button
                    onClick={() => fillRow(r, "AVAILABLE")}
                    title="Fill row as available"
                    className="text-[10px] text-blue-700 hover:text-blue-400 px-1"
                  >A</button>
                  <input
                    type="number"
                    min={50}
                    max={1500}
                    step={10}
                    defaultValue={220}
                    onChange={(e) => setRowPrice(r, parseInt(e.target.value) || 220)}
                    title="Price for this row"
                    className="w-14 bg-gray-800 border border-gray-700 rounded px-1 py-0.5 text-[10px] text-gray-400 font-mono focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Summary + Submit */}
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div className="flex gap-6 text-sm">
                {[
                  { label: "Total", value: grid.flat().filter(c => c.status !== "AISLE").length, colour: "text-white" },
                  { label: "Available", value: grid.flat().filter(c => c.status === "AVAILABLE").length, colour: "text-green-400" },
                  { label: "Sold", value: grid.flat().filter(c => c.status === "SOLD").length, colour: "text-gray-400" },
                  { label: "Aisles", value: grid.flat().filter(c => c.status === "AISLE").length, colour: "text-yellow-600" },
                ].map(({ label, value, colour }) => (
                  <div key={label} className="text-center">
                    <p className={`font-bold text-lg ${colour}`}>{value}</p>
                    <p className="text-gray-500 text-xs">{label}</p>
                  </div>
                ))}
              </div>

              {error && (
                <p className="text-red-400 text-sm">{error}</p>
              )}

              <button
                onClick={handleSubmit}
                disabled={syncing}
                className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold px-8 py-3 rounded-xl transition-colors flex items-center gap-2 text-sm"
              >
                {syncing ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Scoring…
                  </>
                ) : (
                  "🎬 Score & View in 3D →"
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
