"use client"

import { CountUp } from "./count-up"
import { cn } from "@/lib/utils"

export function ScoreRing({
  value,
  size = "md",
}: {
  value: number
  size?: "sm" | "md" | "lg"
}) {
  const sizeMap = {
    sm: { box: 64, r: 26, stroke: 4, text: "text-[1.125rem]", sub: "text-[10px]" },
    md: { box: 84, r: 35, stroke: 5, text: "text-[1.375rem]", sub: "text-[10px]" },
    lg: { box: 108, r: 45, stroke: 6, text: "text-[1.75rem]", sub: "text-[11px]" },
  }
  const cfg = sizeMap[size]
  const circ = 2 * Math.PI * cfg.r
  const safeVal = Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0
  const offset = circ - (safeVal / 100) * circ

  const strokeColor =
    safeVal >= 75
      ? "#10b981"
      : safeVal >= 60
        ? "#f59e0b"
        : "#94a3b8"

  const textColor =
    safeVal >= 75
      ? "text-primary-text"
      : safeVal >= 60
        ? "text-secondary-text"
        : "text-foreground"

  return (
    <div
      className="relative flex shrink-0 items-center justify-center"
      style={{ width: cfg.box, height: cfg.box }}
      role="img"
      aria-label={`Scouting score ${safeVal.toFixed(0)} out of 100`}
    >
      <svg
        viewBox={`0 0 ${cfg.box} ${cfg.box}`}
        className="-rotate-90"
        style={{ width: cfg.box, height: cfg.box }}
        aria-hidden="true"
      >
        <circle
          cx={cfg.box / 2}
          cy={cfg.box / 2}
          r={cfg.r}
          stroke="rgba(255, 255, 255, 0.1)"
          strokeWidth={cfg.stroke}
          fill="none"
        />
        <circle
          cx={cfg.box / 2}
          cy={cfg.box / 2}
          r={cfg.r}
          stroke={strokeColor}
          strokeWidth={cfg.stroke}
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
          fill="none"
          className="transition-[stroke-dashoffset] duration-500 ease-out"
        />
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span
          className={cn(
            "font-display leading-none font-medium tabular-nums tracking-[-0.02em]",
            cfg.text,
            textColor,
          )}
        >
          <CountUp value={safeVal} decimals={0} />
        </span>
        <span className={cn("mt-0.5 text-muted-foreground leading-none", cfg.sub)}>
          / 100
        </span>
      </div>
    </div>
  )
}
