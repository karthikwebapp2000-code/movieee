"use client";

import { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { ScoredSeat, ShowtimeDetail } from "@/lib/types";
import { ScoreBadge, ScoreRing } from "./ScoreBadge";
import clsx from "clsx";

interface BookingDrawerProps {
  showtime: ShowtimeDetail | null;
  selectedSeats: ScoredSeat[];
  onClose: () => void;
  onClearSeats: () => void;
}

export function BookingDrawer({ showtime, selectedSeats, onClose, onClearSeats }: BookingDrawerProps) {
  const isOpen = selectedSeats.length > 0 && showtime !== null;
  const prevCount = useRef(0);

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  if (!showtime) return null;

  const totalPrice = selectedSeats.reduce((s, seat) => s + seat.price, 0);
  const avgScore = selectedSeats.length > 0
    ? Math.round(selectedSeats.reduce((s, seat) => s + seat.score, 0) / selectedSeats.length)
    : 0;

  const time = new Date(showtime.startsAt).toLocaleString("en-IN", {
    weekday: "short", day: "numeric", month: "short",
    hour: "2-digit", minute: "2-digit", hour12: true,
  });

  const getBookingUrl = (platform: "BOOKMYSHOW" | "TICKETNEW") => {
    const city = showtime.screen.cinema.city.name.toLowerCase();
    if (platform === "BOOKMYSHOW") {
      if (showtime.externalId && !showtime.externalId.startsWith("manual-") && !showtime.externalId.startsWith("ext-")) {
        return `https://in.bookmyshow.com/buytickets/${showtime.externalId}`;
      }
      return `https://in.bookmyshow.com/explore/movies-${city}`;
    } else {
      if (showtime.externalId && !showtime.externalId.startsWith("manual-")) {
        return `https://www.ticketnew.com/movie-tickets/${showtime.externalId}`;
      }
      return `https://www.ticketnew.com/online-movie/movie-list/city-${city}`;
    }
  };

  const primaryUrl = getBookingUrl(showtime.platform);
  const secondaryPlatform: "BOOKMYSHOW" | "TICKETNEW" =
    showtime.platform === "BOOKMYSHOW" ? "TICKETNEW" : "BOOKMYSHOW";
  const secondaryUrl = getBookingUrl(secondaryPlatform);

  const scoreLabel = avgScore >= 85 ? "Excellent" : avgScore >= 70 ? "Great" : avgScore >= 55 ? "Good" : avgScore >= 40 ? "Fair" : "Poor";

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            className="fixed inset-0 bg-black/30 backdrop-blur-sm z-40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />

          {/* Drawer */}
          <motion.div
            className="fixed bottom-0 left-0 right-0 z-50 bg-gray-900 border-t border-gray-700 rounded-t-2xl shadow-2xl max-w-2xl mx-auto"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 220 }}
          >
            {/* Handle */}
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-10 h-1 bg-gray-700 rounded-full" />
            </div>

            <div className="px-5 pb-7 pt-2 max-h-[90vh] overflow-y-auto">
              {/* Header row */}
              <div className="flex items-start justify-between mb-5">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <h3 className="text-white font-black text-xl truncate">{showtime.movie.title}</h3>
                    <span className={clsx(
                      "text-xs font-bold px-2 py-0.5 rounded shrink-0",
                      showtime.platform === "BOOKMYSHOW" ? "bg-red-700/60 text-red-200" : "bg-blue-700/60 text-blue-200"
                    )}>
                      {showtime.platform === "BOOKMYSHOW" ? "BookMyShow" : "TicketNew"}
                    </span>
                  </div>
                  <p className="text-gray-400 text-sm">{showtime.screen.cinema.name} · {showtime.screen.name}</p>
                  <p className="text-gray-500 text-xs">{time}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0 ml-3">
                  <div className="text-center">
                    <ScoreRing score={avgScore} size={56} />
                    <p className="text-xs text-gray-500 mt-0.5">{scoreLabel}</p>
                  </div>
                  <button onClick={onClose} className="text-gray-500 hover:text-white transition-colors text-lg leading-none">
                    ✕
                  </button>
                </div>
              </div>

              {/* Selected seats grid */}
              <div className="bg-gray-800/60 border border-gray-700 rounded-xl p-4 mb-4">
                <p className="text-gray-400 text-xs font-semibold uppercase tracking-widest mb-3">
                  Selected Seats ({selectedSeats.length})
                </p>
                <div className="flex flex-wrap gap-2">
                  {selectedSeats.map((seat) => (
                    <div
                      key={`${seat.row},${seat.col}`}
                      className="flex items-center gap-2 bg-gray-700/60 border border-gray-600 rounded-lg px-3 py-2"
                    >
                      <span className="text-white font-bold text-sm">{seat.label}</span>
                      <ScoreBadge score={seat.score} size="sm" />
                      <span className="text-gray-400 text-xs font-mono">₹{seat.price}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Score breakdown */}
              {selectedSeats.length > 0 && (
                <div className="grid grid-cols-3 gap-2 mb-5">
                  {[
                    {
                      icon: "⬛", label: "Centering", weight: "35%",
                      value: Math.round(selectedSeats.reduce((s, seat) => s + seat.horizontalScore, 0) / selectedSeats.length),
                      desc: "How central your seats are",
                    },
                    {
                      icon: "🎯", label: "Optimal FOV", weight: "40%",
                      value: Math.round(selectedSeats.reduce((s, seat) => s + seat.distanceScore, 0) / selectedSeats.length),
                      desc: "38°–44° ideal range",
                    },
                    {
                      icon: "🏔", label: "Neck Tilt", weight: "25%",
                      value: Math.round(selectedSeats.reduce((s, seat) => s + seat.verticalScore, 0) / selectedSeats.length),
                      desc: "THX ≤15° recommended",
                    },
                  ].map(({ icon, label, weight, value, desc }) => (
                    <div key={label} className="bg-gray-800 border border-gray-700 rounded-xl p-3 text-center">
                      <span className="text-base">{icon}</span>
                      <p className="text-white font-black text-2xl font-mono mt-1">{value}</p>
                      <p className="text-gray-300 text-xs font-semibold">{label}</p>
                      <p className="text-gray-600 text-[10px]">{weight} · {desc}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Price + booking */}
              <div className="flex items-end justify-between gap-4 flex-wrap">
                <div>
                  <p className="text-gray-500 text-xs mb-0.5">Total (excl. fees)</p>
                  <p className="text-white font-black text-3xl font-mono">
                    ₹{totalPrice.toLocaleString()}
                  </p>
                  <p className="text-gray-600 text-xs mt-0.5">
                    {selectedSeats.length} seat{selectedSeats.length !== 1 ? "s" : ""} ·{" "}
                    ₹{Math.round(totalPrice / selectedSeats.length)} avg
                  </p>
                </div>

                <div className="flex flex-col gap-2 flex-1 max-w-xs">
                  <a
                    href={primaryUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={clsx(
                      "text-center text-white font-bold py-3 px-6 rounded-xl transition-all text-sm hover:scale-[1.02] active:scale-[0.98]",
                      showtime.platform === "BOOKMYSHOW"
                        ? "bg-red-600 hover:bg-red-500 shadow-lg shadow-red-900/40"
                        : "bg-blue-600 hover:bg-blue-500 shadow-lg shadow-blue-900/40"
                    )}
                  >
                    Book on {showtime.platform === "BOOKMYSHOW" ? "BookMyShow" : "TicketNew"} →
                  </a>

                  <a
                    href={secondaryUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-center text-gray-400 font-medium py-2 px-6 rounded-xl border border-gray-700 hover:border-gray-500 hover:text-gray-200 transition-colors text-xs"
                  >
                    Also check {secondaryPlatform === "BOOKMYSHOW" ? "BookMyShow" : "TicketNew"}
                  </a>

                  <button
                    onClick={onClearSeats}
                    className="text-gray-600 text-xs hover:text-gray-400 transition-colors text-center"
                  >
                    Clear selection
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
