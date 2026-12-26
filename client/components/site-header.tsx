"use client"

import { CricketBall } from "./cricket-icons"
import { NavTabs, type TabKey } from "./nav-tabs"

type Props = {
  activeTab: TabKey
  onTabChange: (tab: TabKey) => void
}

export function SiteHeader({ activeTab, onTabChange }: Props) {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-2 px-4 py-3 sm:px-6 md:h-16 md:flex-row md:items-center md:justify-between md:gap-6 md:py-0 lg:px-8">
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-primary/15 text-primary-text ring-1 ring-primary/30">
            <CricketBall className="h-4 w-4" aria-hidden="true" />
          </div>
          <span className="font-display text-[1.125rem] font-medium tracking-[-0.02em] text-foreground">
            CricIQ
          </span>
        </div>

        <nav aria-label="Primary navigation" className="min-w-0">
          <NavTabs active={activeTab} onChange={onTabChange} />
        </nav>
      </div>
    </header>
  )
}
