"use client";

import { useState, useCallback } from "react";
import dynamic from "next/dynamic";
import { SeatMap2D } from "@/components/SeatMap2D";
import { BookingDrawer } from "@/components/BookingDrawer";
import { ScoreBadge, ScoreRing } from "@/components/ScoreBadge";
import { useShowtime } from "@/hooks/useShowtime";
import type { ScoredSeat, SeatBlock } from "@/lib/types";
import clsx from "clsx";
import Link from "next/link";

const Auditorium3D = dynamic(
  () => import("@/components/Auditorium3D").then((m) => m.Auditorium3D),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full bg-gray-950 rounded-xl flex flex-col items-center justify-center gap-3">
        <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        <span className="text-gray-500 text-sm">Loading 3D Auditorium…</span>
      </div>
    ),
  }
);

type ViewMode = "2d" | "3d";

interface PageProps {
  params: { showtimeId: string };
}

export default function ShowtimePage({ params }: PageProps) {
  const { showtimeId } = params;
  const [viewMode, setViewMode] = useState<ViewMode>("3d");
  const [focusSeat, setFocusSeat] = useState<ScoredSeat | null>(null);
  const [panelTab, setPanelTab] = useState<"blocks" | "info">("blocks");

  const {
    showtime,
    scoredSeats,
    bestBlocks,
    loading,
    error,
    ticketCount,
    setTicketCount,
    selectedSeats,
    toggleSeat,
    clearSelection,
    applyBlock,
  } = useShowtime(showtimeId);

  const handleSeatClick = useCallback(
    (seat: ScoredSeat) => {
      toggleSeat(seat);
      if (viewMode === "3d") setFocusSeat(seat);
    },
    [toggleSeat, viewMode]
  );

  const handleBlockClick = useCallback(
    (block: SeatBlock) => {
      applyBlock(block);
      if (viewMode === "3d" && block.seats.length > 0) {
        setFocusSeat(block.seats[Math.floor(block.seats.length / 2)]);
      }
    },
    [applyBlock, viewMode]
  );

  // ── Loading / error states ──────────────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-14 h-14 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-gray-400 text-sm">Scoring your seats…</p>
        </div>
      </div>
    );
  }

  if (error || !showtime) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-center">
          <div className="text-5xl mb-4">😕</div>
          <p className="text-red-400 text-xl font-bold mb-2">Showtime Not Found</p>
          <p className="text-gray-500 mb-6">{error ?? "This showtime could not be loaded."}</p>
          <Link href="/explore" className="text-indigo-400 hover:underline text-sm">
            ← Browse all showtimes
          </Link>
        </div>
      </div>
    );
  }

  const time = new Date(showtime.startsAt).toLocaleString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });

  const availableCount = scoredSeats.filter((s) => s.status === "AVAILABLE").length;
  const soldCount = scoredSeats.filter((s) => s.status === "SOLD").length;
  const fillPct = scoredSeats.length > 0
    ? Math.round((soldCount / (availableCount + soldCount)) * 100)
    : 0;

  const avgSelectedScore =
    selectedSeats.length > 0
      ? Math.round(selectedSeats.reduce((s, seat) => s + seat.score, 0) / selectedSeats.length)
      : null;

  return (
    <div className="flex flex-col h-screen bg-gray-950 overflow-hidden">
      {/* ── Top bar ── */}
      <div className="shrink-0 px-4 py-3 border-b border-gray-800 flex items-center gap-3 flex-wrap">
        <a href="/" className="flex items-center gap-1.5 shrink-0">
          <span className="text-lg">🎬</span>
          <span className="text-white font-black text-base tracking-tight">
            seats<span className="text-indigo-400">.movie</span>
          </span>
        </a>

        <div className="flex flex-col min-w-0">
          <span className="text-white font-semibold text-sm truncate">{showtime.movie.title}</span>
          <span className="text-gray-500 text-xs truncate">
            {showtime.screen.cinema.name} · {showtime.screen.name} · {time}
          </span>
        </div>

        <div className="ml-auto flex items-center gap-2 shrink-0 flex-wrap">
          {/* Platform */}
          <span
            className={clsx(
              "text-xs font-bold px-2 py-1 rounded-md",
              showtime.platform === "BOOKMYSHOW"
                ? "bg-red-700/60 text-red-200 border border-red-700/40"
                : "bg-blue-700/60 text-blue-200 border border-blue-700/40"
            )}
          >
            {showtime.platform === "BOOKMYSHOW" ? "BookMyShow" : "TicketNew"}
          </span>

          {/* IMAX badge */}
          {showtime.screen.isImax && (
            <span className="text-xs font-bold px-2 py-1 rounded-md bg-indigo-900/60 text-indigo-300 border border-indigo-800/40">
              IMAX
            </span>
          )}

          {/* View toggle */}
          <div className="flex bg-gray-800 rounded-lg p-0.5 gap-0.5">
            {(["2d", "3d"] as ViewMode[]).map((mode) => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                className={clsx(
                  "px-3 py-1 rounded-md text-xs font-bold transition-colors",
                  viewMode === mode
                    ? "bg-indigo-600 text-white"
                    : "text-gray-400 hover:text-white"
                )}
              >
                {mode === "2d" ? "2D Map" : "3D View"}
              </button>
            ))}
          </div>

          {/* Ticket count */}
          <div className="flex gap-0.5">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <button
                key={n}
                onClick={() => setTicketCount(n)}
                className={clsx(
                  "w-7 h-7 rounded-lg text-xs font-bold transition-colors",
                  ticketCount === n
                    ? "bg-indigo-600 text-white"
                    : "bg-gray-800 text-gray-500 hover:bg-gray-700 hover:text-gray-300"
                )}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Main layout ── */}
      <div className="flex-1 flex overflow-hidden">
        {/* ── Side panel ── */}
        <div className="hidden lg:flex flex-col w-80 border-r border-gray-800 bg-gray-900/40 shrink-0 overflow-hidden">
          {/* Stats row */}
          <div className="grid grid-cols-3 gap-px border-b border-gray-800">
            {[
              { label: "Available", value: availableCount, colour: "text-green-400" },
              { label: "Sold", value: soldCount, colour: "text-gray-500" },
              { label: "Fill %", value: `${fillPct}%`, colour: fillPct > 70 ? "text-red-400" : "text-yellow-400" },
            ].map(({ label, value, colour }) => (
              <div key={label} className="bg-gray-900 py-3 text-center">
                <p className={`font-bold text-lg font-mono ${colour}`}>{value}</p>
                <p className="text-gray-600 text-[10px] uppercase tracking-wider">{label}</p>
              </div>
            ))}
          </div>

          {/* Fill bar */}
          <div className="px-4 py-2 border-b border-gray-800">
            <div className="w-full bg-gray-800 rounded-full h-1.5">
              <div
                className={clsx(
                  "h-1.5 rounded-full transition-all",
                  fillPct > 80 ? "bg-red-500" : fillPct > 50 ? "bg-yellow-500" : "bg-green-500"
                )}
                style={{ width: `${fillPct}%` }}
              />
            </div>
          </div>

          {/* Tab switcher */}
          <div className="flex border-b border-gray-800">
            {(["blocks", "info"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setPanelTab(tab)}
                className={clsx(
                  "flex-1 py-2.5 text-xs font-semibold uppercase tracking-wider transition-colors",
                  panelTab === tab
                    ? "text-white border-b-2 border-indigo-500"
                    : "text-gray-500 hover:text-gray-300"
                )}
              >
                {tab === "blocks" ? "Best Blocks" : "Screen Info"}
              </button>
            ))}
          </div>

          {/* Tab content */}
          <div className="flex-1 overflow-y-auto">
            {panelTab === "blocks" && (
              <div className="p-3 flex flex-col gap-2">
                {bestBlocks.length === 0 ? (
                  <div className="text-center py-8 text-gray-600 text-sm">
                    No blocks found for {ticketCount} tickets
                  </div>
                ) : (
                  bestBlocks.map((block, i) => {
                    const isSelected = selectedSeats.length > 0 &&
                      block.seats[0]?.row === selectedSeats[0]?.row &&
                      block.seats[0]?.col === selectedSeats[0]?.col;
                    return (
                      <button
                        key={i}
                        onClick={() => handleBlockClick(block)}
                        className={clsx(
                          "rounded-xl p-3 text-left transition-all border",
                          isSelected
                            ? "bg-indigo-900/40 border-indigo-600"
                            : "bg-gray-800/60 border-gray-700 hover:border-indigo-700 hover:bg-gray-800"
                        )}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-gray-500 text-xs font-mono">#{i + 1}</span>
                              <span className="text-white font-bold text-sm">
                                {block.startLabel === block.endLabel
                                  ? block.startLabel
                                  : `${block.startLabel} – ${block.endLabel}`}
                              </span>
                            </div>
                            <p className="text-gray-500 text-[11px] mt-0.5">
                              Row {block.seats[0].label[0]} · {block.seats.length} seats
                            </p>
                          </div>
                          <ScoreBadge score={block.avgScore} size="lg" showLabel />
                        </div>

                        {/* Sub-scores */}
                        <div className="grid grid-cols-3 gap-1 mb-2">
                          {[
                            { label: "Centre", value: Math.round(block.seats.reduce((s, seat) => s + seat.horizontalScore, 0) / block.seats.length) },
                            { label: "FOV", value: Math.round(block.seats.reduce((s, seat) => s + seat.distanceScore, 0) / block.seats.length) },
                            { label: "Tilt", value: Math.round(block.seats.reduce((s, seat) => s + seat.verticalScore, 0) / block.seats.length) },
                          ].map(({ label, value }) => (
                            <div key={label} className="bg-gray-900/60 rounded px-1.5 py-1 text-center">
                              <p className="text-white text-xs font-mono font-bold">{value}</p>
                              <p className="text-gray-600 text-[9px]">{label}</p>
                            </div>
                          ))}
                        </div>

                        <div className="flex items-center justify-between">
                          <span className="text-indigo-400 text-xs font-mono font-bold">
                            ₹{block.seats.reduce((s, seat) => s + seat.price, 0).toLocaleString()}
                          </span>
                          <span className={clsx(
                            "text-[10px] font-semibold",
                            isSelected ? "text-indigo-300" : "text-gray-600"
                          )}>
                            {isSelected ? "✓ Selected" : "Click to select"}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            )}

            {panelTab === "info" && (
              <div className="p-4 flex flex-col gap-4">
                {/* Movie poster + info */}
                <div className="flex gap-3">
                  {showtime.movie.posterUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={showtime.movie.posterUrl}
                      alt={showtime.movie.title}
                      className="w-16 h-24 object-cover rounded-lg shrink-0 bg-gray-800"
                      onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                    />
                  )}
                  <div>
                    <p className="text-white font-bold">{showtime.movie.title}</p>
                    <p className="text-gray-400 text-xs mt-1">{showtime.movie.genre}</p>
                    <p className="text-gray-500 text-xs">{showtime.movie.language}</p>
                    <p className="text-gray-500 text-xs">{showtime.movie.durationMn} min</p>
                  </div>
                </div>

                {/* Screen geometry */}
                <div className="bg-gray-800 rounded-xl p-3">
                  <p className="text-gray-400 text-xs uppercase tracking-wider mb-2">Auditorium Geometry</p>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {[
                      ["Rows", showtime.screen.totalRows],
                      ["Cols", showtime.screen.totalCols],
                      ["Row pitch", showtime.screen.isImax ? "1.10 m" : "1.05 m"],
                      ["Seat width", showtime.screen.isImax ? "0.60 m" : "0.58 m"],
                      ["Rake angle", showtime.screen.isImax ? "22°" : "14°"],
                      ["Type", showtime.screen.isImax ? "IMAX" : "Standard"],
                    ].map(([label, value]) => (
                      <div key={String(label)} className="flex justify-between">
                        <span className="text-gray-500">{label}</span>
                        <span className="text-white font-mono">{value}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Scoring weights */}
                <div className="bg-gray-800 rounded-xl p-3">
                  <p className="text-gray-400 text-xs uppercase tracking-wider mb-2">Score Formula</p>
                  {[
                    { label: "Horizontal", pct: 35, color: "bg-indigo-500" },
                    { label: "FOV Distance", pct: 40, color: "bg-purple-500" },
                    { label: "Neck Tilt", pct: 25, color: "bg-pink-500" },
                  ].map(({ label, pct, color }) => (
                    <div key={label} className="flex items-center gap-2 mb-2 last:mb-0">
                      <span className="text-gray-400 text-xs w-24 shrink-0">{label}</span>
                      <div className="flex-1 bg-gray-700 rounded-full h-1.5">
                        <div className={`${color} h-1.5 rounded-full`} style={{ width: `${pct}%` }} />
                      </div>
                      <span className="text-white text-xs font-mono w-8 text-right">{pct}%</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Selected seat summary */}
          {selectedSeats.length > 0 && (
            <div className="border-t border-gray-800 p-3 bg-gray-900">
              <div className="flex items-center gap-3 mb-2">
                <div className="flex-1">
                  <p className="text-white font-semibold text-sm">
                    {selectedSeats.map((s) => s.label).join(", ")}
                  </p>
                  <p className="text-gray-500 text-xs">
                    ₹{selectedSeats.reduce((s, seat) => s + seat.price, 0).toLocaleString()} total
                  </p>
                </div>
                {avgSelectedScore !== null && (
                  <ScoreRing score={avgSelectedScore} size={44} />
                )}
              </div>
              <button
                onClick={clearSelection}
                className="text-xs text-gray-500 hover:text-gray-300 transition-colors"
              >
                Clear selection
              </button>
            </div>
          )}
        </div>

        {/* ── Map / 3D area ── */}
        <div className="flex-1 overflow-hidden">
          {viewMode === "2d" ? (
            <div className="h-full overflow-auto p-4">
              <SeatMap2D
                scoredSeats={scoredSeats}
                selectedSeats={selectedSeats}
                bestBlocks={bestBlocks}
                rows={showtime.screen.totalRows}
                cols={showtime.screen.totalCols}
                onSeatClick={handleSeatClick}
                onBlockClick={handleBlockClick}
                onSeatHover={() => {}}
              />
            </div>
          ) : (
            <div className="h-full p-3">
              <Auditorium3D
                scoredSeats={scoredSeats}
                selectedSeats={selectedSeats}
                bestBlocks={bestBlocks}
                rows={showtime.screen.totalRows}
                cols={showtime.screen.totalCols}
                isImax={showtime.screen.isImax}
                onSeatClick={handleSeatClick}
                focusSeat={focusSeat}
              />
            </div>
          )}
        </div>
      </div>

      {/* Booking drawer */}
      <BookingDrawer
        showtime={showtime as any}
        selectedSeats={selectedSeats}
        onClose={() => {}}
        onClearSeats={clearSelection}
      />
    </div>
  );
}
