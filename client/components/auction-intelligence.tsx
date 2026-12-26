"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import {
  getAuctionFilters,
  getAuctionRecommendation,
  getPlayerList,
} from "@/lib/api"
import {
  type AuctionFiltersResponse,
  type AuctionRecommendResponse,
  formatLakhs,
  getInitials,
} from "@/lib/cric-data"
import { PageHeader } from "./page-header"
import { ScoreRing } from "./score-ring"
import { cn } from "@/lib/utils"
import { RotateCcw, Search } from "lucide-react"

type PlayerOption = {
  name: string
  role: "batter" | "bowler" | "allrounder"
}

const BASE_PRICE_PRESETS = [
  { label: "₹20 L", value: 20 },
  { label: "₹50 L", value: 50 },
  { label: "₹1 Cr", value: 100 },
  { label: "₹2 Cr", value: 200 },
]

export function AuctionIntelligence() {
  const [players, setPlayers] = useState<PlayerOption[]>([])
  const [filtersMeta, setFiltersMeta] = useState<AuctionFiltersResponse | null>(null)
  const [roleFilter, setRoleFilter] = useState<"all" | "batter" | "bowler" | "allrounder">("all")
  const [search, setSearch] = useState("")
  const [selectedName, setSelectedName] = useState("")
  const [basePriceLakh, setBasePriceLakh] = useState<number>(200)
  const [estimate, setEstimate] = useState<AuctionRecommendResponse | null>(null)
  const [initLoading, setInitLoading] = useState(true)
  const [initError, setInitError] = useState<string | null>(null)
  const [calcLoading, setCalcLoading] = useState(false)
  const [calcError, setCalcError] = useState<string | null>(null)

  const loadInit = useCallback(async () => {
    setInitLoading(true)
    setInitError(null)
    try {
      const [listData, filterData] = await Promise.all([
        getPlayerList(),
        getAuctionFilters().catch(() => null),
      ])
      const batSet = new Set(listData.batters || [])
      const bowlSet = new Set(listData.bowlers || [])
      const names = Array.from(new Set([...batSet, ...bowlSet])).sort()
      const options: PlayerOption[] = names.map((name) => {
        const inBat = batSet.has(name)
        const inBowl = bowlSet.has(name)
        return {
          name,
          role: inBat && inBowl ? "allrounder" : inBowl ? "bowler" : "batter",
        }
      })
      setPlayers(options)
      setFiltersMeta(filterData)
      if (options.length > 0) {
        setSelectedName((prev) => prev || options[0].name)
      }
    } catch {
      setInitError(
        "Unable to load players for auction valuation. Start the API server and try again.",
      )
    } finally {
      setInitLoading(false)
    }
  }, [])

  useEffect(() => {
    loadInit()
  }, [loadInit])

  const selectedPlayer = useMemo(
    () => players.find((p) => p.name === selectedName) ?? null,
    [players, selectedName],
  )

  useEffect(() => {
    if (!selectedPlayer) return
    let cancelled = false

    const fetchValuation = async () => {
      setCalcLoading(true)
      setCalcError(null)
      try {
        const res = await getAuctionRecommendation({
          player: selectedPlayer.name,
          role: selectedPlayer.role,
          basePriceLakh: Math.max(0, basePriceLakh || 0),
        })
        if (!cancelled) {
          if (res.error || !res.bidRange) {
            setEstimate(null)
            setCalcError(res.error || "No valuation available for this player.")
          } else {
            setEstimate(res)
          }
        }
      } catch (err) {
        if (!cancelled) {
          setEstimate(null)
          setCalcError(
            err instanceof Error
              ? err.message
              : "Unable to calculate auction valuation.",
          )
        }
      } finally {
        if (!cancelled) setCalcLoading(false)
      }
    }

    fetchValuation()
    return () => {
      cancelled = true
    }
  }, [selectedPlayer, basePriceLakh])

  const filteredPlayers = useMemo(() => {
    const q = search.trim().toLowerCase()
    return players
      .filter((p) => {
        if (roleFilter !== "all" && p.role !== roleFilter) return false
        if (q && !p.name.toLowerCase().includes(q)) return false
        return true
      })
      .slice(0, 60)
  }, [players, roleFilter, search])

  if (initLoading) {
    return (
      <div className="flex min-h-[16rem] items-center justify-center" role="status">
        <div className="flex items-center gap-3 text-[0.875rem] text-muted-foreground">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <span>Loading auction valuation pool…</span>
        </div>
      </div>
    )
  }

  if (initError) {
    return (
      <section className="space-y-10">
        <PageHeader
          title="Auction valuation"
          description="Estimate recommended bid ranges and pricing multipliers directly from the backend valuation model."
        />
        <div
          role="alert"
          className="surface-panel flex flex-col items-start gap-4 rounded-2xl p-6 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="type-card-body text-foreground">{initError}</p>
          <button
            type="button"
            onClick={loadInit}
            className="pressable inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border-strong bg-muted px-3.5 py-2 text-[0.8125rem] font-medium text-foreground hover:bg-accent"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      </section>
    )
  }

  const minL = estimate?.bidRange?.minLakh ?? 0
  const maxL = estimate?.bidRange?.maxLakh ?? 0
  const recL = estimate?.bidRange?.recommendedLakh ?? 0
  const span = Math.max(1, maxL - minL)
  const recPct = Math.min(100, Math.max(0, ((recL - minL) / span) * 100))

  return (
    <section className="space-y-10">
      <PageHeader
        title="Auction valuation"
        description="Estimate recommended bid ranges and pricing multipliers directly from the backend valuation model."
      />

      <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        {/* Player selector */}
        <div className="surface-panel flex min-w-0 flex-col gap-3 rounded-2xl p-4 lg:self-start">
          <div className="relative">
            <label htmlFor="auction-player-search" className="sr-only">
              Search players
            </label>
            <Search
              className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              id="auction-player-search"
              name="auctionSearch"
              type="search"
              placeholder="Search player name"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-input bg-background py-2 pe-3 ps-9 text-base text-foreground placeholder:text-muted-foreground/80 transition-colors hover:border-border-strong focus:border-primary sm:text-[0.875rem]"
            />
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by role">
            {(["all", "batter", "bowler", "allrounder"] as const).map((r) => {
              const active = roleFilter === r
              return (
                <button
                  key={r}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setRoleFilter(r)}
                  className={cn(
                    "pressable cursor-pointer rounded-md border px-2.5 py-1 text-[0.75rem] font-medium capitalize",
                    active
                      ? "border-primary/60 bg-primary/15 text-primary-text"
                      : "border-border bg-background/50 text-muted-foreground hover:text-foreground",
                  )}
                >
                  {r}
                </button>
              )
            })}
          </div>

          <div
            className="contain-scroll max-h-[26rem] space-y-1 overflow-y-auto pe-1"
            role="listbox"
            aria-label="Select a player to value"
          >
            {filteredPlayers.map((p) => {
              const isSelected = p.name === selectedName
              return (
                <button
                  key={p.name}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => setSelectedName(p.name)}
                  className={cn(
                    "pressable flex w-full cursor-pointer items-center gap-2.5 rounded-lg border px-2.5 py-2 text-start",
                    isSelected
                      ? "border-primary/60 bg-primary/12 text-foreground"
                      : "border-transparent text-muted-foreground hover:bg-muted/70 hover:text-foreground",
                  )}
                >
                  <span
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-muted text-[10px] font-medium text-foreground"
                    aria-hidden="true"
                  >
                    {getInitials(p.name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[0.875rem] font-medium text-foreground">
                      {p.name}
                    </div>
                    <div className="text-[0.75rem] capitalize text-muted-foreground">
                      {p.role}
                    </div>
                  </div>
                </button>
              )
            })}
            {filteredPlayers.length === 0 && (
              <p className="py-6 text-center text-[0.8125rem] text-muted-foreground">
                No players match “{search}”.
              </p>
            )}
          </div>
        </div>

        {/* Valuation workspace */}
        <div className="min-w-0 space-y-5">
          {/* Base price control */}
          <div className="surface-panel flex flex-col gap-4 rounded-2xl p-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-1.5">
              <label
                htmlFor="auction-base-price"
                className="block text-[0.8125rem] font-medium text-foreground"
              >
                Base price (₹ lakhs)
              </label>
              <input
                id="auction-base-price"
                name="basePriceLakh"
                type="number"
                min={0}
                max={2000}
                step={10}
                value={basePriceLakh}
                onChange={(e) => setBasePriceLakh(Number(e.target.value))}
                className="w-40 rounded-lg border border-input bg-background px-3 py-2 text-base tabular-nums text-foreground transition-colors hover:border-border-strong focus:border-primary sm:text-[0.875rem]"
              />
            </div>

            <div className="flex flex-wrap gap-2" role="group" aria-label="Base price presets">
              {BASE_PRICE_PRESETS.map((preset) => {
                const active = basePriceLakh === preset.value
                return (
                  <button
                    key={preset.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setBasePriceLakh(preset.value)}
                    className={cn(
                      "pressable cursor-pointer rounded-lg border px-3 py-1.5 text-[0.8125rem] font-medium tabular-nums",
                      active
                        ? "border-secondary/60 bg-secondary/15 text-secondary-text"
                        : "border-border bg-muted/60 text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {preset.label}
                  </button>
                )
              })}
            </div>
          </div>

          {calcLoading && (
            <div
              role="status"
              className="surface-panel flex min-h-[12rem] items-center justify-center rounded-2xl p-6 text-[0.875rem] text-muted-foreground"
            >
              <span className="me-3 h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              Calculating bid range for {selectedName}…
            </div>
          )}

          {!calcLoading && calcError && (
            <div
              role="alert"
              className="rounded-2xl border border-destructive/40 bg-destructive/10 p-5 text-[0.875rem] text-destructive-text"
            >
              {calcError}
            </div>
          )}

          {!calcLoading && !calcError && estimate && estimate.bidRange && (
            <div className="animate-rise space-y-5">
              {/* Primary Estimate Card */}
              <div className="surface-panel space-y-6 rounded-2xl p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="type-label capitalize">
                      {estimate.role} · {estimate.tier}
                    </div>
                    <h2 className="type-section-title text-foreground">
                      {selectedName}
                    </h2>
                    <p className="type-card-body text-muted-foreground">
                      Archetype: {estimate.archetype || "—"}
                    </p>
                  </div>
                  <ScoreRing value={estimate.scoutingScore ?? 0} size="md" />
                </div>

                {/* Bid Range Display */}
                <dl className="grid grid-cols-1 gap-4 border-t border-border pt-6 sm:grid-cols-3">
                  <div>
                    <dt className="text-[0.75rem] text-muted-foreground">Minimum bid</dt>
                    <dd className="mt-1 font-display text-[1.375rem] font-medium tabular-nums text-foreground">
                      {formatLakhs(estimate.bidRange.minLakh)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[0.75rem] text-muted-foreground">Recommended bid</dt>
                    <dd className="mt-1 font-display text-[1.625rem] font-medium tabular-nums text-secondary-text">
                      {formatLakhs(estimate.bidRange.recommendedLakh)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[0.75rem] text-muted-foreground">Upper ceiling</dt>
                    <dd className="mt-1 font-display text-[1.375rem] font-medium tabular-nums text-foreground">
                      {formatLakhs(estimate.bidRange.maxLakh)}
                    </dd>
                  </div>
                </dl>

                {/* Range Marker */}
                <div className="space-y-2">
                  <div className="relative h-2 w-full rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-secondary/40"
                      style={{ width: "100%" }}
                    />
                    <span
                      className="absolute top-1/2 h-4 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-secondary"
                      style={{ left: `${recPct}%` }}
                      aria-hidden="true"
                    />
                  </div>
                  <div className="flex justify-between text-[0.75rem] tabular-nums text-muted-foreground">
                    <span>{formatLakhs(minL)}</span>
                    <span>Recommended: {formatLakhs(recL)}</span>
                    <span>{formatLakhs(maxL)}</span>
                  </div>
                </div>
              </div>

              {/* Pricing Factors */}
              {estimate.factors && (
                <div className="surface-panel rounded-2xl p-5">
                  <h3 className="type-card-title text-foreground">Valuation factors</h3>
                  <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
                    <div>
                      <dt className="text-[0.75rem] text-muted-foreground">Impact score</dt>
                      <dd className="mt-1 font-display text-[1.25rem] font-medium tabular-nums text-foreground">
                        {estimate.factors.impactScore.toFixed(2)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[0.75rem] text-muted-foreground">Archetype multiplier</dt>
                      <dd className="mt-1 font-display text-[1.25rem] font-medium tabular-nums text-foreground">
                        {estimate.factors.archetypeMultiplier.toFixed(2)}×
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[0.75rem] text-muted-foreground">Trend multiplier</dt>
                      <dd className="mt-1 font-display text-[1.25rem] font-medium tabular-nums text-foreground">
                        {estimate.factors.trendMultiplier.toFixed(2)}×
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[0.75rem] text-muted-foreground">Season trend</dt>
                      <dd className="mt-1 font-display text-[1.25rem] font-medium capitalize text-foreground">
                        {estimate.factors.seasonTrend}
                      </dd>
                    </div>
                  </dl>
                </div>
              )}
            </div>
          )}

          {/* Reference bands from GET /api/auction/filters */}
          {filtersMeta && filtersMeta.priceRanges?.length > 0 && (
            <div className="surface-panel rounded-2xl p-5">
              <h3 className="type-card-title text-foreground">Backend price tiers</h3>
              <ul className="mt-3 flex flex-wrap gap-2">
                {filtersMeta.priceRanges.map((range) => (
                  <li
                    key={range.label}
                    className="rounded-md border border-border bg-muted/60 px-2.5 py-1 text-[0.75rem] text-muted-foreground"
                  >
                    {range.label}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
