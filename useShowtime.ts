"use client";

import { useState, useEffect, useMemo } from "react";
import type { ShowtimeDetail, ScoredSeat, SeatBlock } from "@/lib/types";
import { buildHallFromSeats } from "@/lib/hallEstimator";
import { scoreAllSeats, findBestBlocks } from "@/lib/scoring";

interface UseShowtimeResult {
  showtime: ShowtimeDetail | null;
  scoredSeats: ScoredSeat[];
  bestBlocks: SeatBlock[];
  loading: boolean;
  error: string | null;
  ticketCount: number;
  setTicketCount: (n: number) => void;
  selectedSeats: ScoredSeat[];
  toggleSeat: (seat: ScoredSeat) => void;
  clearSelection: () => void;
  applyBlock: (block: SeatBlock) => void;
}

export function useShowtime(showtimeId: string): UseShowtimeResult {
  const [showtime, setShowtime] = useState<ShowtimeDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ticketCount, setTicketCount] = useState(2);
  const [selectedSeats, setSelectedSeats] = useState<ScoredSeat[]>([]);

  useEffect(() => {
    if (!showtimeId) {
      setShowtime(null);
      setError(null);
      setSelectedSeats([]);
      return;
    }

    setLoading(true);
    setError(null);
    setSelectedSeats([]);

    fetch(`/api/showtime/${showtimeId}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status} – showtime not found`);
        return res.json();
      })
      .then((data: ShowtimeDetail) => setShowtime(data))
      .catch((e: Error) => setError(e.message ?? "Failed to load showtime"))
      .finally(() => setLoading(false));
  }, [showtimeId]);

  // Compute scored seats
  const { scoredSeats, geometry } = useMemo(() => {
    if (!showtime || !showtime.seats?.length) {
      return { scoredSeats: [], geometry: null };
    }
    const { geometry, positions } = buildHallFromSeats(
      showtime.seats,
      showtime.screen.totalRows,
      showtime.screen.totalCols,
      showtime.screen.isImax
    );
    const scored = scoreAllSeats(showtime.seats, positions, geometry);
    return { scoredSeats: scored, geometry };
  }, [showtime]);

  // Best blocks based on ticket count
  const bestBlocks = useMemo((): SeatBlock[] => {
    if (!geometry || !scoredSeats.length) return [];
    return findBestBlocks(scoredSeats, ticketCount, geometry.aisleColsAfter, 5);
  }, [scoredSeats, ticketCount, geometry]);

  const toggleSeat = (seat: ScoredSeat) => {
    setSelectedSeats((prev) => {
      const idx = prev.findIndex((s) => s.row === seat.row && s.col === seat.col);
      if (idx >= 0) return prev.filter((_, i) => i !== idx);
      if (prev.length >= 6) return prev;
      return [...prev, seat];
    });
  };

  const clearSelection = () => setSelectedSeats([]);

  const applyBlock = (block: SeatBlock) => setSelectedSeats(block.seats);

  return {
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
  };
}
