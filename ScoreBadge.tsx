"use client";

import { scoreToBadgeClass } from "@/lib/scoring";
import clsx from "clsx";

interface ScoreBadgeProps {
  score: number;
  size?: "sm" | "md" | "lg";
  showLabel?: boolean;
}

export function ScoreBadge({ score, size = "md", showLabel = false }: ScoreBadgeProps) {
  const badgeClass = scoreToBadgeClass(score);
  const label =
    score >= 85 ? "Excellent"
    : score >= 70 ? "Great"
    : score >= 55 ? "Good"
    : score >= 40 ? "Fair"
    : "Poor";

  const sizeClasses = {
    sm: "text-[10px] px-1.5 py-0.5 rounded gap-1",
    md: "text-xs px-2 py-0.5 rounded-md gap-1",
    lg: "text-sm px-2.5 py-1 rounded-lg gap-1.5 font-bold",
  };

  return (
    <span className={clsx("inline-flex items-center font-mono font-bold shrink-0", badgeClass, sizeClasses[size])}>
      {score}
      {showLabel && (
        <span className={clsx("font-sans font-normal opacity-80", size === "sm" ? "text-[9px]" : "text-[10px]")}>
          {label}
        </span>
      )}
    </span>
  );
}

export function ScoreRing({ score, size = 48 }: { score: number; size?: number }) {
  const radius = (size - 8) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  const strokeW = Math.max(3, size / 14);

  const color =
    score >= 85 ? "#22c55e"
    : score >= 70 ? "#84cc16"
    : score >= 55 ? "#eab308"
    : score >= 40 ? "#f97316"
    : "#ef4444";

  const fontSize = Math.round(size * 0.26);

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0">
      {/* Track */}
      <circle
        cx={size / 2} cy={size / 2} r={radius}
        stroke="#1f2937" strokeWidth={strokeW} fill="none"
      />
      {/* Progress */}
      <circle
        cx={size / 2} cy={size / 2} r={radius}
        stroke={color} strokeWidth={strokeW} fill="none"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{ transition: "stroke-dashoffset 0.6s cubic-bezier(0.4,0,0.2,1)" }}
      />
      {/* Score text */}
      <text
        x={size / 2} y={size / 2}
        dominantBaseline="central" textAnchor="middle"
        fill="white" fontSize={fontSize} fontWeight="800"
        fontFamily="monospace"
      >
        {score}
      </text>
    </svg>
  );
}
