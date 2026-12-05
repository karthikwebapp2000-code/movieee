"use client";

import { useMemo, useState, useRef } from "react";
import clsx from "clsx";
import { scoreToColour } from "@/lib/scoring";
import type { ScoredSeat, SeatBlock } from "@/lib/types";
import { ScoreBadge } from "./ScoreBadge";

type ColorMode = "score" | "price";

interface SeatMap2DProps {
  scoredSeats: ScoredSeat[];
  selectedSeats: ScoredSeat[];
  bestBlocks: SeatBlock[];
  rows: number;
  cols: number;
  onSeatClick: (seat: ScoredSeat) => void;
  onBlockClick: (block: SeatBlock) => void;
  onSeatHover: (seat: ScoredSeat | null) => void;
}

export function SeatMap2D({
  scoredSeats,
  selectedSeats,
  bestBlocks,
  rows,
  cols,
  onSeatClick,
  onBlockClick,
  onSeatHover,
}: SeatMap2DProps) {
  const [colorMode, setColorMode] = useState<ColorMode>("score");
  const [hoveredSeat, setHoveredSeat] = useState<ScoredSeat | null>(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const isDrawingRef = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const ROW_LABELS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const SEAT_SIZE = 20;
  const SEAT_GAP = 2;
  const AISLE_GAP = 12;

  // ── Lookup maps ──────────────────────────────────────────────────────────
  const seatMap = useMemo(() => {
    const m = new Map<string, ScoredSeat>();
    for (const s of scoredSeats) m.set(`${s.row},${s.col}`, s);
    return m;
  }, [scoredSeats]);

  const selectedSet = useMemo(
    () => new Set(selectedSeats.map((s) => `${s.row},${s.col}`)),
    [selectedSeats]
  );

  const bestBlockSeatsSet = useMemo(() => {
    if (!bestBlocks.length) return new Set<string>();
    return new Set(bestBlocks[0].seats.map((s) => `${s.row},${s.col}`));
  }, [bestBlocks]);

  // ── Detect aisle columns ─────────────────────────────────────────────────
  const aisleColSet = useMemo(() => {
    const colAisle = new Map<number, number>();
    const colTotal = new Map<number, number>();
    for (const s of scoredSeats) {
      colTotal.set(s.col, (colTotal.get(s.col) ?? 0) + 1);
      if (s.status === "AISLE") colAisle.set(s.col, (colAisle.get(s.col) ?? 0) + 1);
    }
    const result = new Set<number>();
    for (const [c, total] of colTotal) {
      const aisleCount = colAisle.get(c) ?? 0;
      if (total > 0 && aisleCount / total > 0.5) result.add(c);
    }
    return result;
  }, [scoredSeats]);

  // ── Build column X positions ─────────────────────────────────────────────
  const colX = useMemo(() => {
    const xs: number[] = [];
    let x = 0;
    for (let c = 0; c < cols; c++) {
      if (aisleColSet.has(c)) {
        xs.push(NaN);
        x += AISLE_GAP;
      } else {
        xs.push(x);
        x += SEAT_SIZE + SEAT_GAP;
      }
    }
    return xs;
  }, [cols, aisleColSet]);

  const totalWidth = useMemo(() => {
    let max = 0;
    for (const x of colX) if (!isNaN(x)) max = Math.max(max, x);
    return max + SEAT_SIZE;
  }, [colX]);

  // ── Colour helpers ───────────────────────────────────────────────────────
  const priceToColour = (price: number): string => {
    if (price >= 400) return "#9333ea";
    if (price >= 300) return "#7c3aed";
    if (price >= 220) return "#4f46e5";
    if (price >= 160) return "#2563eb";
    return "#0891b2";
  };

  const getSeatColour = (seat: ScoredSeat): string => {
    if (seat.status === "AISLE") return "transparent";
    if (seat.status === "SOLD") return "#1f2937";
    return colorMode === "score" ? scoreToColour(seat.score) : priceToColour(seat.price);
  };

  // ── Mouse drag painting ──────────────────────────────────────────────────
  const handleMouseDown = (seat: ScoredSeat, e: React.MouseEvent) => {
    if (seat.status !== "AVAILABLE") return;
    isDrawingRef.current = true;
    onSeatClick(seat);
  };

  const handleMouseEnter = (seat: ScoredSeat, e: React.MouseEvent) => {
    if (seat.status === "AVAILABLE") {
      setHoveredSeat(seat);
      onSeatHover(seat);
      const rect = containerRef.current?.getBoundingClientRect();
      if (rect) setTooltipPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    }
  };

  const handleMouseLeave = () => {
    setHoveredSeat(null);
    onSeatHover(null);
  };

  return (
    <div className="bg-gray-900 rounded-xl border border-gray-800 overflow-hidden">
      {/* ── Toolbar ── */}
      <div className="flex items-center justify-between flex-wrap gap-3 px-5 py-3 border-b border-gray-800">
        <div className="flex items-center gap-2">
          <span className="text-white font-semibold text-sm">Seat Map</span>
          <span className="text-gray-600 text-xs">· {rows}×{cols}</span>
        </div>
        <div className="flex gap-2 items-center">
          <span className="text-gray-500 text-xs">Colour:</span>
          {(["score", "price"] as ColorMode[]).map((mode) => (
            <button
              key={mode}
              onClick={() => setColorMode(mode)}
              className={clsx(
                "text-xs px-3 py-1 rounded-full border transition-colors font-medium",
                colorMode === mode
                  ? "bg-indigo-600 border-indigo-500 text-white"
                  : "border-gray-700 text-gray-400 hover:border-gray-500 hover:text-gray-300"
              )}
            >
              {mode === "score" ? "Score Heat" : "Price Tier"}
            </button>
          ))}
        </div>
      </div>

      <div className="p-5" ref={containerRef} onMouseUp={() => { isDrawingRef.current = false; }}>
        {/* ── Screen indicator ── */}
        <div className="flex justify-center mb-6">
          <div className="relative">
            <div className="w-64 h-2.5 bg-gradient-to-b from-indigo-300 via-indigo-500 to-transparent rounded-t-full shadow-lg shadow-indigo-500/30" />
            <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-gray-600 text-[10px] uppercase tracking-[0.2em] whitespace-nowrap">
              ◀ SCREEN ▶
            </span>
          </div>
        </div>
        <div className="mt-7" />

        {/* ── Seat grid ── */}
        <div className="overflow-x-auto select-none">
          <div style={{ position: "relative", width: totalWidth + 56, minWidth: "fit-content" }}>
            {Array.from({ length: rows }).map((_, r) => {
              const rowLabel = ROW_LABELS[r] ?? `R${r + 1}`;
              return (
                <div
                  key={r}
                  style={{ display: "flex", alignItems: "center", marginBottom: SEAT_GAP }}
                >
                  {/* Left row label */}
                  <span style={{ width: 20, fontSize: 11, color: "#6b7280", textAlign: "right", marginRight: 8, flexShrink: 0, fontFamily: "monospace" }}>
                    {rowLabel}
                  </span>

                  {/* Seats */}
                  {Array.from({ length: cols }).map((_, c) => {
                    const seat = seatMap.get(`${r},${c}`);
                    if (!seat) return null;
                    const x = colX[c];

                    // Aisle gap
                    if (isNaN(x)) {
                      return (
                        <div key={c} style={{ width: AISLE_GAP, height: SEAT_SIZE, flexShrink: 0 }} />
                      );
                    }

                    const key = `${r},${c}`;
                    const isSelected = selectedSet.has(key);
                    const isBest = bestBlockSeatsSet.has(key);
                    const isHovered = hoveredSeat?.row === r && hoveredSeat?.col === c;
                    const isAvailable = seat.status === "AVAILABLE";
                    const colour = getSeatColour(seat);

                    return (
                      <div
                        key={c}
                        style={{
                          width: SEAT_SIZE,
                          height: SEAT_SIZE,
                          marginRight: SEAT_GAP,
                          borderRadius: 3,
                          backgroundColor: isSelected ? "#6366f1" : colour,
                          opacity: seat.status === "SOLD" ? 0.3 : 1,
                          cursor: isAvailable ? "pointer" : "default",
                          border: isSelected
                            ? "2px solid #a5b4fc"
                            : isBest && !isSelected
                            ? "1.5px solid #818cf8"
                            : isHovered
                            ? "1.5px solid #e5e7eb"
                            : "1px solid rgba(255,255,255,0.05)",
                          transform: isHovered && isAvailable ? "scale(1.35)" : "scale(1)",
                          transition: "transform 0.08s ease, border 0.08s ease",
                          flexShrink: 0,
                          position: "relative",
                          zIndex: isHovered ? 10 : 1,
                          boxShadow: isSelected
                            ? "0 0 8px rgba(99,102,241,0.6)"
                            : isBest
                            ? "0 0 4px rgba(129,140,248,0.4)"
                            : "none",
                        }}
                        onMouseDown={(e) => handleMouseDown(seat, e)}
                        onMouseEnter={(e) => handleMouseEnter(seat, e)}
                        onMouseLeave={handleMouseLeave}
                      />
                    );
                  })}

                  {/* Right row label */}
                  <span style={{ width: 20, fontSize: 11, color: "#6b7280", textAlign: "left", marginLeft: 8, flexShrink: 0, fontFamily: "monospace" }}>
                    {rowLabel}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* ── Tooltip ── */}
        {hoveredSeat && hoveredSeat.status === "AVAILABLE" && (
          <div
            className="absolute z-50 pointer-events-none bg-gray-800 border border-gray-600 rounded-xl shadow-2xl p-3 min-w-[200px]"
            style={{
              left: Math.min(tooltipPos.x + 12, (containerRef.current?.clientWidth ?? 400) - 220),
              top: Math.max(tooltipPos.y - 80, 8),
            }}
          >
            <div className="flex items-center gap-2 mb-2">
              <span className="text-white font-bold text-sm">{hoveredSeat.label}</span>
              <ScoreBadge score={hoveredSeat.score} size="md" showLabel />
            </div>
            <div className="grid grid-cols-3 gap-1 text-[11px]">
              {[
                { label: "Centre", value: hoveredSeat.horizontalScore, weight: "35%" },
                { label: "FOV", value: hoveredSeat.distanceScore, weight: "40%" },
                { label: "Tilt", value: hoveredSeat.verticalScore, weight: "25%" },
              ].map(({ label, value, weight }) => (
                <div key={label} className="bg-gray-700/60 rounded px-2 py-1 text-center">
                  <p className="text-white font-mono font-bold">{Math.round(value)}</p>
                  <p className="text-gray-500">{label}</p>
                  <p className="text-gray-600 text-[9px]">{weight}</p>
                </div>
              ))}
            </div>
            <div className="mt-2 flex justify-between text-xs text-gray-400">
              <span>₹{hoveredSeat.price}</span>
              <span className="text-gray-600">Click to select</span>
            </div>
          </div>
        )}

        {/* ── Legend ── */}
        <div className="mt-5 flex flex-wrap gap-3 items-center">
          {colorMode === "score" ? (
            <>
              {[
                { colour: "#22c55e", label: "85–100 Excellent" },
                { colour: "#84cc16", label: "70–84 Great" },
                { colour: "#eab308", label: "55–69 Good" },
                { colour: "#f97316", label: "40–54 Fair" },
                { colour: "#ef4444", label: "< 40 Poor" },
              ].map(({ colour, label }) => (
                <div key={label} className="flex items-center gap-1.5">
                  <div className="w-3.5 h-3.5 rounded-sm" style={{ backgroundColor: colour }} />
                  <span className="text-gray-500 text-[11px]">{label}</span>
                </div>
              ))}
            </>
          ) : (
            <>
              {[
                { colour: "#0891b2", label: "< ₹160" },
                { colour: "#2563eb", label: "₹160–219" },
                { colour: "#4f46e5", label: "₹220–299" },
                { colour: "#7c3aed", label: "₹300–399" },
                { colour: "#9333ea", label: "₹400+" },
              ].map(({ colour, label }) => (
                <div key={label} className="flex items-center gap-1.5">
                  <div className="w-3.5 h-3.5 rounded-sm" style={{ backgroundColor: colour }} />
                  <span className="text-gray-500 text-[11px]">{label}</span>
                </div>
              ))}
            </>
          )}
          <div className="flex items-center gap-1.5">
            <div className="w-3.5 h-3.5 rounded-sm bg-gray-800 opacity-40 border border-gray-700" />
            <span className="text-gray-500 text-[11px]">Sold</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3.5 h-3.5 rounded-sm bg-indigo-500 border-2 border-indigo-300" />
            <span className="text-gray-500 text-[11px]">Selected</span>
          </div>
          {bestBlocks.length > 0 && (
            <div className="flex items-center gap-1.5">
              <div className="w-3.5 h-3.5 rounded-sm bg-indigo-900/60 border border-indigo-500" />
              <span className="text-gray-500 text-[11px]">Best block</span>
            </div>
          )}
        </div>

        {/* ── Best blocks ── */}
        {bestBlocks.length > 0 && (
          <div className="mt-5 border-t border-gray-800 pt-5">
            <div className="flex items-center justify-between mb-3">
              <p className="text-gray-400 text-xs font-semibold uppercase tracking-widest">
                Top Seat Blocks
              </p>
              <p className="text-gray-600 text-xs">{bestBlocks.length} options found</p>
            </div>
            <div className="flex flex-col gap-1.5">
              {bestBlocks.map((block, i) => (
                <button
                  key={i}
                  onClick={() => onBlockClick(block)}
                  className={clsx(
                    "flex items-center gap-3 px-3 py-2.5 rounded-xl border text-left transition-all group",
                    selectedSet.has(`${block.seats[0]?.row},${block.seats[0]?.col}`)
                      ? "border-indigo-500 bg-indigo-900/30"
                      : "border-gray-700 bg-gray-800/50 hover:border-indigo-600 hover:bg-gray-800"
                  )}
                >
                  <span className="text-gray-600 text-xs font-mono w-5 text-center shrink-0">
                    {i + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-white text-sm font-semibold">
                        {block.startLabel === block.endLabel
                          ? block.startLabel
                          : `${block.startLabel} – ${block.endLabel}`}
                      </span>
                      <span className="text-gray-600 text-xs">Row {block.seats[0]?.label?.[0]}</span>
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <div className="flex-1 bg-gray-700 rounded-full h-1">
                        <div
                          className="h-1 rounded-full bg-gradient-to-r from-indigo-500 to-purple-500"
                          style={{ width: `${block.avgScore}%` }}
                        />
                      </div>
                    </div>
                  </div>
                  <ScoreBadge score={block.avgScore} />
                  <span className="text-indigo-400 text-xs font-mono font-bold shrink-0">
                    ₹{block.seats.reduce((s, seat) => s + seat.price, 0).toLocaleString()}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
