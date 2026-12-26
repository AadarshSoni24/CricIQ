"use client"

import { cn } from "@/lib/utils"
import type { KeyboardEvent } from "react"

export type TabKey = "predictor" | "scout" | "auction" | "matchup" | "venue"

export const TABS: { key: TabKey; label: string }[] = [
  { key: "predictor", label: "Predictor" },
  { key: "scout", label: "Scout" },
  { key: "auction", label: "Auction" },
  { key: "matchup", label: "Matchups" },
  { key: "venue", label: "Venues" },
]

type Props = {
  active: TabKey
  onChange: (k: TabKey) => void
  className?: string
}

export function NavTabs({ active, onChange, className }: Props) {
  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex = -1
    if (e.key === "ArrowRight") nextIndex = (index + 1) % TABS.length
    else if (e.key === "ArrowLeft") nextIndex = (index - 1 + TABS.length) % TABS.length
    else if (e.key === "Home") nextIndex = 0
    else if (e.key === "End") nextIndex = TABS.length - 1

    if (nextIndex !== -1) {
      e.preventDefault()
      const nextTab = TABS[nextIndex]
      onChange(nextTab.key)
      const target = document.getElementById(`tab-${nextTab.key}`)
      target?.focus()
    }
  }

  return (
    <div
      role="tablist"
      aria-label="CricIQ sections"
      className={cn(
        "flex items-center gap-1 overflow-x-auto no-scrollbar",
        className,
      )}
    >
      {TABS.map((tab, index) => {
        const isActive = active === tab.key
        return (
          <button
            key={tab.key}
            id={`tab-${tab.key}`}
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-controls={`panel-${tab.key}`}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onChange(tab.key)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            className={cn(
              "relative shrink-0 cursor-pointer rounded-lg px-3.5 py-2 text-[0.875rem] font-medium whitespace-nowrap transition-colors duration-150",
              isActive
                ? "bg-muted text-foreground"
                : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
            )}
          >
            {tab.label}
            {isActive && (
              <span
                className="pointer-events-none absolute inset-x-3 bottom-0 h-[2px] rounded-full bg-primary"
                aria-hidden="true"
              />
            )}
          </button>
        )
      })}
    </div>
  )
}
