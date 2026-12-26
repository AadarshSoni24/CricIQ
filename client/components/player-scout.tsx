"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { getAuctionRecommendation, getPlayer, getPlayerList } from "@/lib/api"
import {
  type AuctionRecommendResponse,
  type BattingPhases,
  type BowlingPhases,
  type ScoutResponse,
  formatLakhs,
  getInitials,
} from "@/lib/cric-data"
import { PageHeader } from "./page-header"
import { ScoreRing } from "./score-ring"
import { CountUp } from "./count-up"
import { cn } from "@/lib/utils"
import { RotateCcw, Search } from "lucide-react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

type PlayerEntry = {
  name: string
  role: "Batter" | "Bowler" | "Allrounder"
}

type RoleFilter = "All" | "Batter" | "Bowler" | "Allrounder"

function isBattingPhases(
  phases: BattingPhases | BowlingPhases | undefined,
): phases is BattingPhases {
  return Boolean(phases && "sr" in phases.powerplay)
}

function isBowlingPhases(
  phases: BattingPhases | BowlingPhases | undefined,
): phases is BowlingPhases {
  return Boolean(phases && "economy" in phases.powerplay)
}

export function PlayerScout() {
  const [players, setPlayers] = useState<PlayerEntry[]>([])
  const [query, setQuery] = useState("")
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("All")
  const [selectedName, setSelectedName] = useState<string>("")
  const [details, setDetails] = useState<ScoutResponse | null>(null)
  const [valuation, setValuation] = useState<AuctionRecommendResponse | null>(null)
  const [initLoading, setInitLoading] = useState(true)
  const [initError, setInitError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [detailError, setDetailError] = useState<string | null>(null)

  const loadPlayers = useCallback(async () => {
    setInitLoading(true)
    setInitError(null)
    try {
      const data = await getPlayerList()
      const batSet = new Set(data.batters || [])
      const bowlSet = new Set(data.bowlers || [])
      const allNames = Array.from(new Set([...batSet, ...bowlSet])).sort()

      const merged: PlayerEntry[] = allNames.map((name) => {
        const inBat = batSet.has(name)
        const inBowl = bowlSet.has(name)
        return {
          name,
          role: inBat && inBowl ? "Allrounder" : inBowl ? "Bowler" : "Batter",
        }
      })

      setPlayers(merged)
      if (merged.length > 0) {
        setSelectedName((prev) => prev || merged[0].name)
      }
    } catch {
      setInitError(
        "Unable to load the player list. Start the Express API and ML service, then try again.",
      )
    } finally {
      setInitLoading(false)
    }
  }, [])

  useEffect(() => {
    loadPlayers()
  }, [loadPlayers])

  useEffect(() => {
    if (!selectedName) return
    let cancelled = false

    const loadProfile = async () => {
      setLoading(true)
      setDetailError(null)
      setValuation(null)
      try {
        const scoutData = await getPlayer(selectedName)
        if (cancelled) return
        setDetails(scoutData)

        // Fetch real auction valuation from backend instead of mocking a formula
        try {
          const valData = await getAuctionRecommendation({
            player: scoutData.resolvedName || selectedName,
            role: scoutData.role,
            basePriceLakh: 200,
          })
          if (!cancelled) setValuation(valData)
        } catch {
          if (!cancelled) setValuation(null)
        }
      } catch (err) {
        if (!cancelled) {
          setDetails(null)
          setDetailError(
            err instanceof Error
              ? err.message
              : "Unable to load player scouting profile.",
          )
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadProfile()
    return () => {
      cancelled = true
    }
  }, [selectedName])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return players
      .filter((p) => {
        if (roleFilter !== "All" && p.role !== roleFilter) return false
        if (q && !p.name.toLowerCase().includes(q)) return false
        return true
      })
      .slice(0, 60)
  }, [players, roleFilter, query])

  if (initLoading) {
    return (
      <div className="flex min-h-[16rem] items-center justify-center" role="status">
        <div className="flex items-center gap-3 text-[0.875rem] text-muted-foreground">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <span>Loading player registry…</span>
        </div>
      </div>
    )
  }

  if (initError) {
    return (
      <section className="space-y-10">
        <PageHeader
          title="Player scout"
          description="Explore scouting scores, archetypes, career aggregates, and phase splits computed directly from IPL ball-by-ball records."
        />
        <div
          role="alert"
          className="surface-panel flex flex-col items-start gap-4 rounded-2xl p-6 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="type-card-body text-foreground">{initError}</p>
          <button
            type="button"
            onClick={loadPlayers}
            className="pressable inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border-strong bg-muted px-3.5 py-2 text-[0.8125rem] font-medium text-foreground hover:bg-accent"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      </section>
    )
  }

  const isBowlerOnly = details?.role === "bowler"
  const battingPhases = isBattingPhases(details?.phases) ? details.phases : null
  const bowlingPhases = isBowlingPhases(details?.phases) ? details.phases : null
  const hasPaceSpin =
    typeof details?.profile?.srVsSpin === "number" ||
    typeof details?.profile?.srVsPace === "number"

  const phaseChartData = battingPhases
    ? [
        { phase: "Powerplay", value: Number(battingPhases.powerplay.sr.toFixed(1)), volume: battingPhases.powerplay.runs },
        { phase: "Middle", value: Number(battingPhases.middle.sr.toFixed(1)), volume: battingPhases.middle.runs },
        { phase: "Death", value: Number(battingPhases.death.sr.toFixed(1)), volume: battingPhases.death.runs },
      ]
    : bowlingPhases
      ? [
          { phase: "Powerplay", value: Number(bowlingPhases.powerplay.economy.toFixed(2)), volume: bowlingPhases.powerplay.wickets },
          { phase: "Middle", value: Number(bowlingPhases.middle.economy.toFixed(2)), volume: bowlingPhases.middle.wickets },
          { phase: "Death", value: Number(bowlingPhases.death.economy.toFixed(2)), volume: bowlingPhases.death.wickets },
        ]
      : []

  const trendText = details?.seasonTrend
    ? details.seasonTrend.charAt(0).toUpperCase() + details.seasonTrend.slice(1)
    : "—"

  return (
    <section className="space-y-10">
      <PageHeader
        title="Player scout"
        description="Explore scouting scores, archetypes, career aggregates, and phase splits computed directly from IPL ball-by-ball records."
      />

      <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        {/* Search & player list */}
        <div className="surface-panel flex min-w-0 flex-col gap-3 rounded-2xl p-4 lg:self-start">
          <div className="relative">
            <label htmlFor="scout-player-search" className="sr-only">
              Search players
            </label>
            <Search
              className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              id="scout-player-search"
              name="playerSearch"
              type="search"
              placeholder="Search player name"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full rounded-lg border border-input bg-background py-2 pe-3 ps-9 text-base text-foreground placeholder:text-muted-foreground/80 transition-colors hover:border-border-strong focus:border-primary sm:text-[0.875rem]"
            />
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by role">
            {(["All", "Batter", "Bowler", "Allrounder"] as RoleFilter[]).map((role) => {
              const active = roleFilter === role
              return (
                <button
                  key={role}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setRoleFilter(role)}
                  className={cn(
                    "pressable cursor-pointer rounded-md border px-2.5 py-1 text-[0.75rem] font-medium",
                    active
                      ? "border-primary/60 bg-primary/15 text-primary-text"
                      : "border-border bg-background/50 text-muted-foreground hover:text-foreground",
                  )}
                >
                  {role}
                </button>
              )
            })}
          </div>

          <div className="text-[0.75rem] text-muted-foreground">
            Showing {filtered.length} of {players.length} players
          </div>

          <div
            className="contain-scroll max-h-[26rem] space-y-1 overflow-y-auto pe-1"
            role="listbox"
            aria-label="Players"
          >
            {filtered.map((p) => {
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
                    <div className="text-[0.75rem] text-muted-foreground">{p.role}</div>
                  </div>
                </button>
              )
            })}
            {filtered.length === 0 && (
              <p className="py-6 text-center text-[0.8125rem] text-muted-foreground">
                No players match “{query}”.
              </p>
            )}
          </div>
        </div>

        {/* Profile content */}
        <div className="min-w-0 space-y-5">
          {loading && (
            <div
              role="status"
              className="surface-panel flex min-h-[16rem] items-center justify-center rounded-2xl p-6 text-[0.875rem] text-muted-foreground"
            >
              <span className="me-3 h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              Loading profile for {selectedName}…
            </div>
          )}

          {!loading && detailError && (
            <div
              role="alert"
              className="rounded-2xl border border-destructive/40 bg-destructive/10 p-5 text-[0.875rem] text-destructive-text"
            >
              {detailError}
            </div>
          )}

          {!loading && !detailError && details && (
            <div className="animate-rise space-y-5">
              {/* Hero Summary */}
              <div className="surface-panel flex flex-col gap-5 rounded-2xl p-6 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 space-y-1.5">
                  <div className="type-label capitalize">{details.role}</div>
                  <h2 className="type-section-title text-foreground">
                    {details.player}
                  </h2>
                  <p className="type-card-body text-muted-foreground">
                    {details.archetype} · Trend:{" "}
                    <span
                      className={cn(
                        "font-medium",
                        details.seasonTrend === "improving"
                          ? "text-primary-text"
                          : details.seasonTrend === "declining"
                            ? "text-destructive-text"
                            : "text-foreground",
                      )}
                    >
                      {trendText}
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-6">
                  {valuation?.bidRange && (
                    <div className="sm:text-end">
                      <div className="text-[0.75rem] text-muted-foreground">
                        Recommended bid
                      </div>
                      <div className="mt-0.5 font-display text-[1.375rem] font-medium tabular-nums text-secondary-text">
                        {formatLakhs(valuation.bidRange.recommendedLakh)}
                      </div>
                      <div className="text-[0.75rem] text-muted-foreground tabular-nums">
                        {formatLakhs(valuation.bidRange.minLakh)} –{" "}
                        {formatLakhs(valuation.bidRange.maxLakh)}
                      </div>
                    </div>
                  )}
                  <ScoreRing value={details.scoutingScore} size="md" />
                </div>
              </div>

              {/* Career Aggregates */}
              <div className="surface-panel rounded-2xl p-5">
                <h3 className="type-card-title text-foreground">
                  {isBowlerOnly ? "Bowling aggregates" : "Batting aggregates"}
                </h3>
                {isBowlerOnly ? (
                  <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
                    <Metric label="Wickets" value={details.profile.totalWickets} />
                    <Metric label="Economy" value={details.profile.economy} decimals={2} />
                    <Metric label="Bowling SR" value={details.profile.bowlingSR} decimals={1} />
                    <Metric label="Dot ball %" value={details.profile.dotPct} decimals={1} suffix="%" />
                    <Metric label="Death score" value={details.profile.deathSpecialist} decimals={1} />
                    <div>
                      <dt className="text-[0.75rem] text-muted-foreground">Bowler type</dt>
                      <dd className="mt-1 font-display text-[1.125rem] font-medium capitalize text-foreground">
                        {details.profile.bowlerType || "—"}
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
                    <Metric label="Total runs" value={details.profile.totalRuns} />
                    <Metric label="Innings" value={details.profile.totalInnings} />
                    <Metric label="Strike rate" value={details.profile.overallSR} decimals={1} />
                    <Metric label="Average" value={details.profile.overallAvg} decimals={1} />
                    <Metric label="Boundary %" value={details.profile.boundaryPct} decimals={1} suffix="%" />
                    <Metric label="Dot ball %" value={details.profile.dotPct} decimals={1} suffix="%" />
                    <Metric label="Intent score" value={details.profile.intentScore} decimals={1} />
                    <Metric label="Consistency" value={details.profile.consistency} decimals={2} />
                  </dl>
                )}
              </div>

              {/* All-rounder secondary bowling block */}
              {details.role === "allrounder" && details.profile.bowling && (
                <div className="surface-panel rounded-2xl p-5">
                  <h3 className="type-card-title text-foreground">Bowling aggregates</h3>
                  <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
                    <Metric label="Wickets" value={details.profile.bowling.totalWickets} />
                    <Metric label="Economy" value={details.profile.bowling.economy} decimals={2} />
                    <Metric label="Bowling SR" value={details.profile.bowling.bowlingSR} decimals={1} />
                    <Metric label="Dot ball %" value={details.profile.bowling.dotPct} decimals={1} suffix="%" />
                    <Metric label="Death score" value={details.profile.bowling.deathSpecialist} decimals={1} />
                    <div>
                      <dt className="text-[0.75rem] text-muted-foreground">Bowler type</dt>
                      <dd className="mt-1 font-display text-[1.125rem] font-medium capitalize text-foreground">
                        {details.profile.bowling.bowlerType || "—"}
                      </dd>
                    </div>
                  </dl>
                </div>
              )}

              {/* Phase Splits & vs Pace/Spin */}
              <div
                className={cn(
                  "grid gap-4",
                  hasPaceSpin && !isBowlerOnly ? "lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]" : "grid-cols-1",
                )}
              >
                {phaseChartData.length > 0 && (
                  <div className="surface-panel rounded-2xl p-5">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="type-card-title text-foreground">Phase splits</h3>
                      <span className="text-[0.75rem] text-muted-foreground">
                        {battingPhases ? "Strike rate by phase" : "Economy by phase"}
                      </span>
                    </div>
                    <div className="mt-4 h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={phaseChartData}
                          margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                        >
                          <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                          <XAxis
                            dataKey="phase"
                            tick={{ fill: "#94a3b8", fontSize: 12 }}
                            axisLine={{ stroke: "rgba(255,255,255,0.08)" }}
                            tickLine={false}
                          />
                          <YAxis
                            tick={{ fill: "#94a3b8", fontSize: 12 }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip
                            cursor={{ fill: "rgba(255,255,255,0.04)" }}
                            contentStyle={{
                              backgroundColor: "#131924",
                              border: "1px solid rgba(255,255,255,0.12)",
                              borderRadius: "10px",
                              fontSize: "13px",
                              color: "#f3f5f8",
                            }}
                          />
                          <Bar
                            dataKey="value"
                            name={battingPhases ? "Strike rate" : "Economy"}
                            fill="#10b981"
                            radius={[6, 6, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-border pt-3 text-[0.75rem] text-muted-foreground">
                      {phaseChartData.map((row) => (
                        <div key={row.phase}>
                          <dt>{row.phase}</dt>
                          <dd className="mt-0.5 tabular-nums text-foreground">
                            {row.volume} {battingPhases ? "runs" : "wkts"}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                )}

                {hasPaceSpin && !isBowlerOnly && (
                  <div className="surface-panel flex flex-col justify-between rounded-2xl p-5">
                    <div>
                      <h3 className="type-card-title text-foreground">
                        Strike rate vs bowling type
                      </h3>
                      <p className="type-card-body mt-1 text-muted-foreground">
                        Career scoring speed split by spin and pace attacks.
                      </p>
                    </div>
                    <dl className="mt-6 space-y-5">
                      <div>
                        <div className="flex items-baseline justify-between">
                          <dt className="text-[0.875rem] text-muted-foreground">vs Pace</dt>
                          <dd className="font-display text-[1.375rem] font-medium tabular-nums text-foreground">
                            {typeof details.profile.srVsPace === "number"
                              ? details.profile.srVsPace.toFixed(1)
                              : "—"}
                          </dd>
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className="animate-bar-x h-full origin-left rounded-full bg-primary"
                            style={{
                              width: `${Math.min(100, ((details.profile.srVsPace || 0) / 200) * 100)}%`,
                            }}
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex items-baseline justify-between">
                          <dt className="text-[0.875rem] text-muted-foreground">vs Spin</dt>
                          <dd className="font-display text-[1.375rem] font-medium tabular-nums text-foreground">
                            {typeof details.profile.srVsSpin === "number"
                              ? details.profile.srVsSpin.toFixed(1)
                              : "—"}
                          </dd>
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className="animate-bar-x h-full origin-left rounded-full bg-secondary"
                            style={{
                              width: `${Math.min(100, ((details.profile.srVsSpin || 0) / 200) * 100)}%`,
                            }}
                          />
                        </div>
                      </div>
                    </dl>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

function Metric({
  label,
  value,
  decimals = 0,
  suffix = "",
}: {
  label: string
  value?: number
  decimals?: number
  suffix?: string
}) {
  return (
    <div>
      <dt className="text-[0.75rem] text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-display text-[1.25rem] font-medium leading-none tabular-nums text-foreground">
        {typeof value === "number" && Number.isFinite(value) ? (
          <CountUp value={value} decimals={decimals} suffix={suffix} />
        ) : (
          "—"
        )}
      </dd>
    </div>
  )
}
