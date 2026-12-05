"use client";

import { useState, useCallback } from "react";
import dynamic from "next/dynamic";
import { FilterBar } from "@/components/FilterBar";
import { SeatMap2D } from "@/components/SeatMap2D";
import { BookingDrawer } from "@/components/BookingDrawer";
import { useShowtime } from "@/hooks/useShowtime";
import type { ScoredSeat, SeatBlock } from "@/lib/types";
import clsx from "clsx";
import Link from "next/link";
import { ScoreBadge } from "@/components/ScoreBadge";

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

export default function ExplorePage() {
  const [selectedShowtimeId, setSelectedShowtimeId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("2d");
  const [focusSeat, setFocusSeat] = useState<ScoredSeat | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);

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
  } = useShowtime(selectedShowtimeId ?? "");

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

  const availableCount = scoredSeats.filter((s) => s.status === "AVAILABLE").length;
  const soldCount = scoredSeats.filter((s) => s.status === "SOLD").length;

  return (
    <div className="flex flex-col h-screen bg-gray-950 overflow-hidden">
      {/* Top nav */}
      <div className="flex items-center px-4 py-3 border-b border-gray-800 shrink-0 gap-4 flex-wrap">
        <a href="/" className="flex items-center gap-1.5 shrink-0">
          <span className="text-lg">🎬</span>
          <span className="text-white font-black text-base tracking-tight">
            seats<span className="text-indigo-400">.movie</span>
          </span>
        </a>

        {showtime ? (
          <div className="flex items-center gap-2 text-sm text-gray-400 min-w-0">
            <span className="truncate">{showtime.screen.cinema.city.name}</span>
            <span className="text-gray-700">›</span>
            <span className="truncate">{showtime.screen.cinema.name}</span>
            <span className="text-gray-700">›</span>
            <span className="text-white font-semibold truncate">{showtime.movie.title}</span>
          </div>
        ) : (
          <span className="text-gray-600 text-sm">Select a showtime below</span>
        )}

        <div className="ml-auto flex items-center gap-2 shrink-0">
          {/* Seat counts */}
          {showtime && (
            <div className="hidden sm:flex items-center gap-3 text-xs mr-2">
              <span className="text-green-400 font-mono font-bold">{availableCount} avail</span>
              <span className="text-gray-600 font-mono">{soldCount} sold</span>
            </div>
          )}

          {/* View toggle */}
          {showtime && (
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
          )}

          <Link
            href="/import"
            className="text-xs bg-gray-800 hover:bg-gray-700 border border-gray-700 text-gray-300 px-3 py-1.5 rounded-lg transition-colors"
          >
            + Import
          </Link>
        </div>
      </div>

      {/* Filter bar */}
      <div className="shrink-0 border-b border-gray-800">
        <FilterBar
          onSelectShowtime={setSelectedShowtimeId}
          ticketCount={ticketCount}
          onTicketCountChange={setTicketCount}
          selectedShowtimeId={selectedShowtimeId}
        />
      </div>

      {/* Main */}
      <div className="flex-1 overflow-hidden relative">
        {/* Empty state */}
        {!selectedShowtimeId && (
          <div className="h-full flex flex-col items-center justify-center gap-5 text-center px-6">
            <div className="text-7xl opacity-80">🎭</div>
            <div>
              <h2 className="text-white text-2xl font-bold mb-2">Choose a Showtime</h2>
              <p className="text-gray-500 max-w-sm">
                Select a city, movie, and showtime above to see the interactive seat map and 3D auditorium.
              </p>
            </div>
            <div className="flex gap-3 mt-2">
              <Link href="/import" className="bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition-colors">
                Import Seat Map →
              </Link>
            </div>
          </div>
        )}

        {/* Loading */}
        {selectedShowtimeId && loading && (
          <div className="h-full flex items-center justify-center">
            <div className="flex flex-col items-center gap-3">
              <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
              <p className="text-gray-400 text-sm">Loading seats…</p>
            </div>
          </div>
        )}

        {/* Error */}
        {selectedShowtimeId && error && (
          <div className="h-full flex items-center justify-center">
            <div className="text-center">
              <p className="text-red-400 text-lg font-semibold mb-1">Failed to load</p>
              <p className="text-gray-500 text-sm">{error}</p>
            </div>
          </div>
        )}

        {/* Content */}
        {selectedShowtimeId && !loading && !error && scoredSeats.length > 0 && (
          <div className="h-full flex">
            {/* Best-blocks sidebar */}
            {sidebarOpen && bestBlocks.length > 0 && (
              <div className="hidden lg:flex flex-col w-72 border-r border-gray-800 bg-gray-900/60 overflow-y-auto shrink-0">
                <div className="p-4 border-b border-gray-800 flex items-center justify-between">
                  <div>
                    <p className="text-white font-bold text-sm">Best Blocks</p>
                    <p className="text-gray-500 text-xs">{ticketCount} ticket{ticketCount !== 1 ? "s" : ""}</p>
                  </div>
                  <button onClick={() => setSidebarOpen(false)} className="text-gray-600 hover:text-gray-400 text-sm">✕</button>
                </div>
                <div className="flex-1 p-3 flex flex-col gap-2">
                  {bestBlocks.map((block, i) => (
                    <button
                      key={i}
                      onClick={() => handleBlockClick(block)}
                      className="bg-gray-800 hover:bg-gray-750 border border-gray-700 hover:border-indigo-600 rounded-xl p-3 text-left transition-all group"
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <span className="text-white font-semibold text-sm">
                            {block.startLabel === block.endLabel ? block.startLabel : `${block.startLabel}–${block.endLabel}`}
                          </span>
                          <p className="text-gray-500 text-xs">
                            Row {block.seats[0].label[0]}
                          </p>
                        </div>
                        <ScoreBadge score={block.avgScore} size="lg" />
                      </div>

                      {/* Score bar */}
                      <div className="w-full bg-gray-700 rounded-full h-1.5 mb-2">
                        <div
                          className="h-1.5 rounded-full bg-gradient-to-r from-indigo-500 to-purple-500"
                          style={{ width: `${block.avgScore}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-indigo-400 text-xs font-mono">
                          ₹{block.seats.reduce((s, seat) => s + seat.price, 0)}
                        </span>
                        <span className="text-gray-600 text-xs group-hover:text-indigo-400 transition-colors">
                          Select →
                        </span>
                      </div>
                    </button>
                  ))}
                </div>

                {/* Score legend */}
                <div className="p-3 border-t border-gray-800">
                  <p className="text-gray-600 text-[10px] uppercase tracking-wider mb-2">Score Legend</p>
                  {[
                    ["85–100", "Excellent", "#22c55e"],
                    ["70–84", "Great", "#84cc16"],
                    ["55–69", "Good", "#eab308"],
                    ["40–54", "Fair", "#f97316"],
                    ["< 40", "Poor", "#ef4444"],
                  ].map(([range, label, color]) => (
                    <div key={range} className="flex items-center gap-2 mb-1">
                      <div className="w-3 h-3 rounded-sm" style={{ backgroundColor: color }} />
                      <span className="text-gray-500 text-[11px]">{range} · {label}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Map / 3D area */}
            <div className="flex-1 overflow-auto relative">
              {!sidebarOpen && bestBlocks.length > 0 && (
                <button
                  onClick={() => setSidebarOpen(true)}
                  className="absolute top-3 left-3 z-10 bg-gray-800 border border-gray-700 text-gray-300 text-xs px-3 py-1.5 rounded-lg hover:bg-gray-700 transition-colors"
                >
                  ☰ Best Blocks
                </button>
              )}

              {viewMode === "2d" ? (
                <div className="p-4 h-full overflow-auto">
                  <SeatMap2D
                    scoredSeats={scoredSeats}
                    selectedSeats={selectedSeats}
                    bestBlocks={bestBlocks}
                    rows={showtime!.screen.totalRows}
                    cols={showtime!.screen.totalCols}
                    onSeatClick={handleSeatClick}
                    onBlockClick={handleBlockClick}
                    onSeatHover={() => {}}
                  />
                </div>
              ) : (
                <div className="h-full p-4">
                  <Auditorium3D
                    scoredSeats={scoredSeats}
                    selectedSeats={selectedSeats}
                    bestBlocks={bestBlocks}
                    rows={showtime!.screen.totalRows}
                    cols={showtime!.screen.totalCols}
                    isImax={showtime!.screen.isImax}
                    onSeatClick={handleSeatClick}
                    focusSeat={focusSeat}
                  />
                </div>
              )}
            </div>
          </div>
        )}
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
