"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { fetchTeams, fetchVenues, predictMatch } from "@/lib/api"
import { type PredictionResponse, type Team, type Venue } from "@/lib/cric-data"
import { TeamLogo } from "./team-logo"
import { PageHeader } from "./page-header"
import { CountUp } from "./count-up"
import { cn } from "@/lib/utils"
import {
  ArrowRight,
  ChevronDown,
  RotateCcw,
  Search,
} from "lucide-react"
import {
  PolarAngleAxis,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
} from "recharts"

type TossDecision = "Bat" | "Bowl"

function stripLeadingEmoji(text: string): string {
  return text.replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, "").trim()
}

function formatPitchLabel(pitchDna?: string, fallback?: string): string {
  if (pitchDna === "batting_friendly") return "Batting friendly"
  if (pitchDna === "bowling_friendly") return "Bowling friendly"
  if (pitchDna === "balanced") return "Balanced"
  return fallback || "Balanced"
}

export function MatchPredictor() {
  const [teams, setTeams] = useState<Team[]>([])
  const [venues, setVenues] = useState<Venue[]>([])
  const [home, setHome] = useState<Team | null>(null)
  const [away, setAway] = useState<Team | null>(null)
  const [venue, setVenue] = useState<Venue | null>(null)
  const [tossWinner, setTossWinner] = useState<Team | null>(null)
  const [tossDecision, setTossDecision] = useState<TossDecision>("Bowl")
  const [pred, setPred] = useState<PredictionResponse | null>(null)
  const [initLoading, setInitLoading] = useState(true)
  const [initError, setInitError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [venueSearch, setVenueSearch] = useState("")

  const loadInitialData = useCallback(async () => {
    setInitLoading(true)
    setInitError(null)
    try {
      const [tData, vData] = await Promise.all([fetchTeams(), fetchVenues()])
      setTeams(tData)
      setVenues(vData)
      if (tData.length > 0) {
        setHome(tData[0])
        setAway(tData[1] ?? tData[0])
        setTossWinner(tData[0])
      }
      if (vData.length > 0) {
        setVenue(vData[0])
      }
    } catch {
      setInitError(
        "Unable to load teams and venues. Start the API server and try again.",
      )
    } finally {
      setInitLoading(false)
    }
  }, [])

  useEffect(() => {
    loadInitialData()
  }, [loadInitialData])

  // Keep tossWinner valid when home or away team changes
  useEffect(() => {
    if (!home || !away) return
    if (!tossWinner || (tossWinner.id !== home.id && tossWinner.id !== away.id)) {
      setTossWinner(home)
    }
  }, [home, away, tossWinner])

  const tossOptions = useMemo(
    () => (home && away ? [home, away] : []),
    [home, away],
  )

  const filteredVenues = useMemo(() => {
    const q = venueSearch.trim().toLowerCase()
    if (!q) return venues
    return venues.filter(
      (v) =>
        v.name.toLowerCase().includes(q) ||
        v.city?.toLowerCase().includes(q),
    )
  }, [venues, venueSearch])

  const handlePredict = async () => {
    if (!home || !away || !venue || !tossWinner) return
    setLoading(true)
    setError(null)
    try {
      const data = await predictMatch({
        team1: home.name,
        team2: away.name,
        venue: venue.name,
        tossWinner: tossWinner.name,
        tossDecision: tossDecision.toLowerCase(),
      })
      setPred(data)
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Prediction request failed"
      setError(
        `Unable to generate prediction (${message}). Confirm the Express API and ML service are running, then try again.`,
      )
      setPred(null)
    } finally {
      setLoading(false)
    }
  }

  if (initLoading) {
    return (
      <div className="flex min-h-[16rem] items-center justify-center" role="status">
        <div className="flex items-center gap-3 text-[0.875rem] text-muted-foreground">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <span>Loading teams and venues…</span>
        </div>
      </div>
    )
  }

  if (initError || !home || !away || !venue || !tossWinner) {
    return (
      <section className="space-y-10">
        <PageHeader
          title="Match predictor"
          description="Select two franchises, a venue, and the toss outcome to estimate win probability with the XGBoost and LightGBM ensemble."
        />
        <div
          role="alert"
          className="surface-panel flex flex-col items-start gap-4 rounded-2xl p-6 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="type-card-body text-foreground">
            {initError || "No team or venue data returned by the API."}
          </p>
          <button
            type="button"
            onClick={loadInitialData}
            className="pressable inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border-strong bg-muted px-3.5 py-2 text-[0.8125rem] font-medium text-foreground hover:bg-accent"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      </section>
    )
  }

  const venueChaseWin =
    typeof venue.chaseWin === "number"
      ? venue.chaseWin
      : Math.max(0, 100 - venue.batFirstWin)

  const homeProb = pred ? Math.round(pred.team1WinProb) : 0
  const awayProb = pred ? Math.round(pred.team2WinProb) : 0
  const confidence = pred ? Math.round(pred.confidence) : 0
  const homeFavored = pred ? pred.team1WinProb >= pred.team2WinProb : false

  return (
    <section className="space-y-10">
      <PageHeader
        title="Match predictor"
        description="Select two franchises, a venue, and the toss outcome to estimate win probability with the XGBoost and LightGBM ensemble."
      />

      {/* Setup */}
      <div className="space-y-5">
        {/* Teams */}
        <div className="grid items-stretch gap-4 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
          <TeamSelector
            side="home"
            team={home}
            teams={teams}
            onChange={(t) => {
              setHome(t)
              setPred(null)
            }}
            disabledId={away.id}
          />

          <div className="flex items-center justify-center py-1 lg:py-0" aria-hidden="true">
            <span className="font-display text-[0.8125rem] font-medium uppercase tracking-[0.14em] text-muted-foreground">
              vs
            </span>
          </div>

          <TeamSelector
            side="away"
            team={away}
            teams={teams}
            onChange={(t) => {
              setAway(t)
              setPred(null)
            }}
            disabledId={home.id}
          />
        </div>

        {/* Venue & Toss */}
        <div className="grid gap-4 md:grid-cols-2">
          {/* Venue card */}
          <div className="surface-panel flex min-w-0 flex-col justify-between gap-4 rounded-2xl p-5">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="type-label">Venue</div>
                  <h2 className="type-card-title mt-1 truncate text-foreground">
                    {venue.name}
                  </h2>
                  <p className="mt-0.5 text-[0.8125rem] text-muted-foreground">
                    {venue.city}
                  </p>
                </div>
                <span className="shrink-0 rounded-md border border-border bg-muted px-2 py-1 text-[0.75rem] text-muted-foreground">
                  {formatPitchLabel(venue.pitchDna, venue.pitch)}
                </span>
              </div>

              <div className="relative">
                <label htmlFor="predictor-venue-search" className="sr-only">
                  Search venues
                </label>
                <Search
                  className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  id="predictor-venue-search"
                  name="venueSearch"
                  type="search"
                  placeholder="Filter by stadium or city"
                  value={venueSearch}
                  onChange={(e) => setVenueSearch(e.target.value)}
                  className="w-full rounded-lg border border-input bg-background py-2 pe-3 ps-9 text-base text-foreground placeholder:text-muted-foreground/80 transition-colors hover:border-border-strong focus:border-primary sm:text-[0.875rem]"
                />
              </div>

              <div
                className="contain-scroll grid max-h-40 grid-cols-1 gap-1.5 overflow-y-auto pe-1 sm:grid-cols-2"
                role="listbox"
                aria-label="Choose a stadium"
              >
                {filteredVenues.map((v) => {
                  const isSelected = venue.id === v.id
                  return (
                    <button
                      key={v.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        setVenue(v)
                        setPred(null)
                      }}
                      className={cn(
                        "pressable min-w-0 cursor-pointer rounded-lg border px-3 py-2 text-start text-[0.8125rem]",
                        isSelected
                          ? "border-primary/60 bg-primary/12 text-foreground"
                          : "border-border bg-background/50 text-muted-foreground hover:border-border-strong hover:text-foreground",
                      )}
                    >
                      <div className="truncate font-medium text-foreground">
                        {v.name.split(",")[0]}
                      </div>
                      <div className="truncate text-[0.75rem] text-muted-foreground">
                        {v.city}
                      </div>
                    </button>
                  )
                })}
                {filteredVenues.length === 0 && (
                  <p className="col-span-full py-4 text-center text-[0.8125rem] text-muted-foreground">
                    No venues match “{venueSearch}”.
                  </p>
                )}
              </div>
            </div>

            <dl className="grid grid-cols-3 gap-3 border-t border-border pt-4">
              <div>
                <dt className="text-[0.75rem] text-muted-foreground">Avg 1st inns</dt>
                <dd className="mt-0.5 font-display text-[1rem] font-medium tabular-nums text-foreground">
                  {venue.avgScore}
                </dd>
              </div>
              <div>
                <dt className="text-[0.75rem] text-muted-foreground">Bat 1st win</dt>
                <dd className="mt-0.5 font-display text-[1rem] font-medium tabular-nums text-foreground">
                  {venue.batFirstWin}%
                </dd>
              </div>
              <div>
                <dt className="text-[0.75rem] text-muted-foreground">Chase win</dt>
                <dd className="mt-0.5 font-display text-[1rem] font-medium tabular-nums text-foreground">
                  {venueChaseWin}%
                </dd>
              </div>
            </dl>
          </div>

          {/* Toss card */}
          <div className="surface-panel flex min-w-0 flex-col justify-between gap-5 rounded-2xl p-5">
            <div className="space-y-4">
              <div>
                <div className="type-label">Toss</div>
                <h2 className="type-card-title mt-1 text-foreground">
                  {tossWinner.short} elected to {tossDecision.toLowerCase()}
                </h2>
                <p className="mt-0.5 text-[0.8125rem] text-muted-foreground">
                  Set the coin toss result before running inference.
                </p>
              </div>

              <fieldset className="space-y-2">
                <legend className="text-[0.75rem] font-medium text-muted-foreground">
                  Toss winner
                </legend>
                <div className="grid grid-cols-2 gap-2.5">
                  {tossOptions.map((t) => {
                    const selected = tossWinner.id === t.id
                    return (
                      <button
                        key={t.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          setTossWinner(t)
                          setPred(null)
                        }}
                        className={cn(
                          "pressable flex cursor-pointer items-center justify-center gap-2.5 rounded-xl border px-3 py-2.5 text-[0.8125rem] font-medium",
                          selected
                            ? "border-primary/60 bg-primary/12 text-foreground"
                            : "border-border bg-background/50 text-muted-foreground hover:border-border-strong hover:text-foreground",
                        )}
                      >
                        <TeamLogo team={t} size="sm" />
                        <span>{t.short}</span>
                      </button>
                    )
                  })}
                </div>
              </fieldset>

              <fieldset className="space-y-2">
                <legend className="text-[0.75rem] font-medium text-muted-foreground">
                  Decision
                </legend>
                <div className="grid grid-cols-2 gap-2.5">
                  {(["Bat", "Bowl"] as TossDecision[]).map((d) => {
                    const selected = tossDecision === d
                    return (
                      <button
                        key={d}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          setTossDecision(d)
                          setPred(null)
                        }}
                        className={cn(
                          "pressable cursor-pointer rounded-xl border px-3 py-2.5 text-[0.8125rem] font-medium",
                          selected
                            ? "border-primary/60 bg-primary/12 text-foreground"
                            : "border-border bg-background/50 text-muted-foreground hover:border-border-strong hover:text-foreground",
                        )}
                      >
                        {d} first
                      </button>
                    )
                  })}
                </div>
              </fieldset>
            </div>

            <p className="border-t border-border pt-4 text-[0.8125rem] text-muted-foreground">
              At {venue.name.split(",")[0]}, teams batting first win{" "}
              <span className="tabular-nums text-foreground">{venue.batFirstWin}%</span>{" "}
              of recorded matches; chasing teams win{" "}
              <span className="tabular-nums text-foreground">{venueChaseWin}%</span>.
            </p>
          </div>
        </div>

        {/* Action */}
        <div className="flex flex-col items-start gap-3 pt-1 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={handlePredict}
            disabled={loading}
            className={cn(
              "cta-primary group inline-flex cursor-pointer items-center gap-2.5 rounded-full px-6 py-3 text-[0.875rem] font-medium",
              loading && "cursor-wait opacity-75",
            )}
          >
            {loading ? (
              <span
                className="h-4 w-4 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent"
                aria-hidden="true"
              />
            ) : null}
            <span>{loading ? "Running prediction…" : "Predict match"}</span>
            {!loading && (
              <ArrowRight
                className="h-4 w-4 transition-transform duration-150 ease-out group-hover:translate-x-[3px]"
                aria-hidden="true"
              />
            )}
          </button>

          <div role="status" aria-live="polite" className="text-[0.8125rem] text-muted-foreground">
            {loading ? "Computing ensemble probability and SHAP values…" : ""}
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-[0.875rem] text-destructive-text"
          >
            {error}
          </div>
        )}
      </div>

      {/* Results */}
      {pred && (
        <div
          key={`${pred.team1}-${pred.team2}-${pred.venue}-${tossWinner.id}-${tossDecision}`}
          className="animate-rise space-y-6"
        >
          {/* Probability Panel */}
          <div className="surface-panel rounded-2xl p-6">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
              <h2 className="type-section-title text-foreground">
                Win probability
              </h2>
              <span className="text-[0.8125rem] text-muted-foreground">
                Predicted winner:{" "}
                <span className="font-medium text-primary-text">
                  {pred.predictedWinner}
                </span>
              </span>
            </div>

            <div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3.5">
                <TeamLogo team={home} size="md" />
                <div>
                  <div className="text-[0.875rem] font-medium text-foreground">
                    {home.name}
                  </div>
                  <div className="mt-0.5 flex items-baseline gap-2">
                    <span
                      className={cn(
                        "font-display text-[1.75rem] font-medium leading-none tabular-nums tracking-[-0.02em]",
                        homeFavored ? "text-primary-text" : "text-foreground",
                      )}
                    >
                      <CountUp value={homeProb} suffix="%" />
                    </span>
                    {homeFavored && (
                      <span className="text-[0.75rem] text-primary-text">
                        Favored
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3.5 sm:flex-row-reverse sm:text-end">
                <TeamLogo team={away} size="md" />
                <div>
                  <div className="text-[0.875rem] font-medium text-foreground">
                    {away.name}
                  </div>
                  <div className="mt-0.5 flex items-baseline gap-2 sm:justify-end">
                    {!homeFavored && (
                      <span className="text-[0.75rem] text-primary-text">
                        Favored
                      </span>
                    )}
                    <span
                      className={cn(
                        "font-display text-[1.75rem] font-medium leading-none tabular-nums tracking-[-0.02em]",
                        !homeFavored ? "text-primary-text" : "text-foreground",
                      )}
                    >
                      <CountUp value={awayProb} suffix="%" />
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Split bar */}
            <div
              className="mt-6 flex h-3 w-full overflow-hidden rounded-full bg-muted"
              role="img"
              aria-label={`${home.name} ${homeProb} percent, ${away.name} ${awayProb} percent`}
            >
              <div
                className="animate-bar-x h-full origin-left"
                style={{
                  width: `${homeProb}%`,
                  backgroundColor: homeFavored ? "#10b981" : "rgba(148, 163, 184, 0.35)",
                }}
              />
              <div className="w-0.5 shrink-0 bg-background" aria-hidden="true" />
              <div
                className="animate-bar-x h-full origin-right flex-1"
                style={{
                  backgroundColor: !homeFavored ? "#10b981" : "rgba(148, 163, 184, 0.35)",
                }}
              />
            </div>
          </div>

          {/* Confidence + SHAP */}
          <div className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
            <ConfidenceGauge value={confidence} />
            <ShapPanel pred={pred} />
          </div>

          {/* Venue snapshot + Insights */}
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
            <div className="surface-panel rounded-2xl p-5">
              <h3 className="type-card-title text-foreground">Venue snapshot</h3>
              <dl className="mt-4 grid grid-cols-2 gap-4">
                <div>
                  <dt className="text-[0.75rem] text-muted-foreground">Pitch type</dt>
                  <dd className="mt-1 font-display text-[1rem] font-medium text-foreground">
                    {formatPitchLabel(pred.venueInfo?.pitch_dna, venue.pitch)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[0.75rem] text-muted-foreground">Avg 1st innings</dt>
                  <dd className="mt-1 font-display text-[1rem] font-medium tabular-nums text-foreground">
                    {pred.venueInfo?.avg_1st_innings
                      ? `${Math.round(pred.venueInfo.avg_1st_innings)} runs`
                      : `${venue.avgScore} runs`}
                  </dd>
                </div>
                <div>
                  <dt className="text-[0.75rem] text-muted-foreground">Bat first win</dt>
                  <dd className="mt-1 font-display text-[1rem] font-medium tabular-nums text-foreground">
                    {pred.venueInfo?.bat_first_win_pct != null
                      ? `${Math.round(pred.venueInfo.bat_first_win_pct * 100)}%`
                      : `${venue.batFirstWin}%`}
                  </dd>
                </div>
                <div>
                  <dt className="text-[0.75rem] text-muted-foreground">Matches logged</dt>
                  <dd className="mt-1 font-display text-[1rem] font-medium tabular-nums text-foreground">
                    {pred.venueInfo?.matches_played ?? venue.matchesPlayed ?? "—"}
                  </dd>
                </div>
              </dl>
            </div>

            {pred.insights && pred.insights.length > 0 && (
              <div className="surface-panel rounded-2xl p-5">
                <h3 className="type-card-title text-foreground">Key matchup notes</h3>
                <ul className="mt-3 space-y-2.5">
                  {pred.insights.map((raw, i) => (
                    <li
                      key={i}
                      className="type-card-body flex gap-3 border-b border-border pb-2.5 text-muted-foreground last:border-b-0 last:pb-0"
                    >
                      <span className="tabular-nums text-foreground">{i + 1}.</span>
                      <span className="text-foreground">{stripLeadingEmoji(raw)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  )
}

function TeamSelector({
  side,
  team,
  teams,
  onChange,
  disabledId,
}: {
  side: "home" | "away"
  team: Team
  teams: Team[]
  onChange: (t: Team) => void
  disabledId?: string
}) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const handlePointerDown = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener("mousedown", handlePointerDown)
    document.addEventListener("keydown", handleKeyDown)
    return () => {
      document.removeEventListener("mousedown", handlePointerDown)
      document.removeEventListener("keydown", handleKeyDown)
    }
  }, [open])

  return (
    <div ref={containerRef} className="surface-panel relative rounded-2xl p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="type-label">
          {side === "home" ? "Team 1" : "Team 2"}
        </span>
        <span className="text-[0.75rem] text-muted-foreground">{team.city}</span>
      </div>

      <div className="mt-4 flex items-center gap-3.5">
        <TeamLogo team={team} size="lg" />
        <div className="min-w-0">
          <div className="font-display text-[1.125rem] font-medium leading-snug tracking-[-0.015em] text-foreground">
            {team.name}
          </div>
          <div className="text-[0.8125rem] text-muted-foreground">{team.short}</div>
        </div>
      </div>

      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((prev) => !prev)}
        className="pressable mt-5 flex w-full cursor-pointer items-center justify-between rounded-lg border border-border bg-muted/70 px-3.5 py-2 text-[0.8125rem] font-medium text-foreground hover:border-border-strong hover:bg-muted"
      >
        <span>Switch {side === "home" ? "team 1" : "team 2"}</span>
        <ChevronDown
          className={cn(
            "h-4 w-4 text-muted-foreground transition-transform duration-150 ease-out",
            open && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={`Select ${side === "home" ? "team 1" : "team 2"}`}
          className="contain-scroll absolute inset-x-4 top-[calc(100%-0.25rem)] z-30 grid max-h-60 grid-cols-1 gap-1 overflow-y-auto rounded-xl border border-border-strong bg-popover p-2 shadow-2xl sm:grid-cols-2"
        >
          {teams.map((t) => {
            const isSelected = t.id === team.id
            const isDisabled = t.id === disabledId
            return (
              <button
                key={t.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                disabled={isDisabled}
                onClick={() => {
                  onChange(t)
                  setOpen(false)
                  triggerRef.current?.focus()
                }}
                className={cn(
                  "pressable flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-start text-[0.8125rem]",
                  isSelected
                    ? "bg-primary/15 text-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  isDisabled && "cursor-not-allowed opacity-35",
                )}
              >
                <TeamLogo team={t} size="sm" />
                <span className="truncate">{t.short}</span>
                <span className="truncate text-[0.75rem] text-muted-foreground">
                  {t.city}
                </span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

function ConfidenceGauge({ value }: { value: number }) {
  const data = [{ name: "confidence", value }]
  const color = value >= 65 ? "#10b981" : value >= 55 ? "#f59e0b" : "#94a3b8"
  const band = value >= 65 ? "Clear edge" : value >= 55 ? "Moderate edge" : "Close contest"

  return (
    <div className="surface-panel flex flex-col justify-between rounded-2xl p-5">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="type-card-title text-foreground">Confidence</h3>
        <span className="text-[0.75rem] text-muted-foreground">{band}</span>
      </div>

      <div className="relative my-2 h-40 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <RadialBarChart
            cx="50%"
            cy="92%"
            innerRadius="76%"
            outerRadius="110%"
            startAngle={180}
            endAngle={0}
            data={data}
          >
            <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
            <RadialBar
              background={{ fill: "rgba(255,255,255,0.08)" }}
              dataKey="value"
              cornerRadius={10}
              fill={color}
            />
          </RadialBarChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-end pb-2">
          <span className="font-display text-[2rem] font-medium leading-none tabular-nums tracking-[-0.02em] text-foreground">
            <CountUp value={value} suffix="%" />
          </span>
          <span className="mt-1 text-[0.75rem] text-muted-foreground">
            Highest win probability
          </span>
        </div>
      </div>

      <p className="border-t border-border pt-3 text-[0.75rem] text-muted-foreground">
        Ensemble mean of calibrated XGBoost and LightGBM models.
      </p>
    </div>
  )
}

function ShapPanel({ pred }: { pred: PredictionResponse }) {
  const factors = pred.shapFactors || []
  const maxVal = Math.max(
    ...factors.map((f) => Math.abs(f.impactPct ?? f.impact * 10)),
    0.1,
  )

  return (
    <div className="surface-panel flex flex-col justify-between rounded-2xl p-5">
      <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between">
        <h3 className="type-card-title text-foreground">SHAP feature drivers</h3>
        <span className="text-[0.75rem] text-muted-foreground">
          Impact on win probability
        </span>
      </div>

      {factors.length === 0 ? (
        <p className="type-card-body py-8 text-muted-foreground">
          No SHAP explanation factors were returned for this prediction.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-border">
          {factors.map((s, i) => {
            const hasPct = typeof s.impactPct === "number"
            const magnitude = hasPct ? Math.abs(s.impactPct!) : Math.abs(s.impact * 10)
            const favorsWinner = s.favorsTeam
              ? s.favorsTeam === pred.predictedWinner
              : s.impact >= 0
            const barWidth = Math.min(100, (magnitude / maxVal) * 100)
            const cleanText = s.plainText?.split(" (+")[0] || s.factor

            return (
              <li
                key={`${s.factor}-${i}`}
                className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:gap-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[0.875rem] leading-snug text-foreground">
                    {cleanText}
                  </div>
                  {s.favorsTeam && (
                    <div className="mt-0.5 text-[0.75rem] text-muted-foreground">
                      Favors {s.favorsTeam}
                    </div>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-3 sm:w-48">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                    <div
                      className="animate-bar-x h-full origin-left rounded-full"
                      style={{
                        width: `${barWidth}%`,
                        backgroundColor: favorsWinner ? "#10b981" : "#ef4444",
                      }}
                    />
                  </div>
                  <span
                    className={cn(
                      "w-16 text-end text-[0.8125rem] font-medium tabular-nums",
                      favorsWinner ? "text-primary-text" : "text-destructive-text",
                    )}
                  >
                    {favorsWinner ? "+" : "−"}
                    {magnitude.toFixed(hasPct ? 1 : 2)}
                    {hasPct ? " pp" : ""}
                  </span>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
