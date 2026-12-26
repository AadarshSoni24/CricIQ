"use client"

import { useState } from "react"
import { SiteHeader } from "@/components/site-header"
import { type TabKey } from "@/components/nav-tabs"
import { MatchPredictor } from "@/components/match-predictor"
import { PlayerScout } from "@/components/player-scout"
import { AuctionIntelligence } from "@/components/auction-intelligence"
import { MatchupExplorer } from "@/components/matchup-explorer"
import { VenueIntel } from "@/components/venue-intel"

export default function Page() {
  const [tab, setTab] = useState<TabKey>("predictor")

  return (
    <div className="min-h-dvh bg-background text-foreground selection:bg-primary/25 selection:text-foreground">
      <SiteHeader activeTab={tab} onTabChange={setTab} />

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-[1280px] px-4 py-8 sm:px-6 sm:py-10 lg:px-8"
      >
        <div
          id={`panel-${tab}`}
          role="tabpanel"
          aria-labelledby={`tab-${tab}`}
          className="animate-rise"
          key={tab}
        >
          {tab === "predictor" && <MatchPredictor />}
          {tab === "scout" && <PlayerScout />}
          {tab === "auction" && <AuctionIntelligence />}
          {tab === "matchup" && <MatchupExplorer />}
          {tab === "venue" && <VenueIntel />}
        </div>

        <footer className="mt-14 border-t border-border pt-6 pb-8">
          <div className="flex flex-col gap-2 text-[0.8125rem] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <span>CricIQ · Historical IPL analytics and ML inference</span>
            <span>XGBoost + LightGBM ensemble · SHAP explanations</span>
          </div>
        </footer>
      </main>
    </div>
  )
}
