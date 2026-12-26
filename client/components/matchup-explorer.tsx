"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { getMatchup, getPlayerList } from "@/lib/api"
import {
  type MatchupDelivery,
  type MatchupResponse,
  getInitials,
} from "@/lib/cric-data"
import { PageHeader } from "./page-header"
import { CountUp } from "./count-up"
import { cn } from "@/lib/utils"
import { ChevronDown, RotateCcw, Search } from "lucide-react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

type PhaseRow = {
  phase: string
  runs: number
  balls: number
  dismissals: number
  sr: number
}

function computePhasesFromHistory(history: MatchupDelivery[]): PhaseRow[] {
  const buckets: Record<string, { runs: number; balls: number; dismissals: number }> = {
    "Powerplay (1–6)": { runs: 0, balls: 0, dismissals: 0 },
    "Middle (7–15)": { runs: 0, balls: 0, dismissals: 0 },
    "Death (16–20)": { runs: 0, balls: 0, dismissals: 0 },
  }

  for (const d of history) {
    const key =
      d.over < 6
        ? "Powerplay (1–6)"
        : d.over < 15
          ? "Middle (7–15)"
          : "Death (16–20)"
    buckets[key].runs += d.runs
    buckets[key].balls += 1
    if (d.isWicket) buckets[key].dismissals += 1
  }

  return Object.entries(buckets).map(([phase, b]) => ({
    phase,
    runs: b.runs,
    balls: b.balls,
    dismissals: b.dismissals,
    sr: b.balls > 0 ? Number(((b.runs / b.balls) * 100).toFixed(1)) : 0,
  }))
}

export function MatchupExplorer() {
  const [batters, setBatters] = useState<string[]>([])
  const [bowlers, setBowlers] = useState<string[]>([])
  const [batter, setBatter] = useState<string>("")
  const [bowler, setBowler] = useState<string>("")
  const [result, setResult] = useState<MatchupResponse | null>(null)
  const [initLoading, setInitLoading] = useState(true)
  const [initError, setInitError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [showAllBalls, setShowAllBalls] = useState(false)

  const loadPlayers = useCallback(async () => {
    setInitLoading(true)
    setInitError(null)
    try {
      const data = await getPlayerList()
      const batList = data.batters || []
      const bowlList = data.bowlers || []
      setBatters(batList)
      setBowlers(bowlList)
      if (batList.length > 0) setBatter((prev) => prev || batList[0])
      if (bowlList.length > 0) setBowler((prev) => prev || bowlList[0])
    } catch {
      setInitError(
        "Unable to load players for matchup analysis. Start the API server and try again.",
      )
    } finally {
      setInitLoading(false)
    }
  }, [])

  useEffect(() => {
    loadPlayers()
  }, [loadPlayers])

  useEffect(() => {
    if (!batter || !bowler) return
    let cancelled = false

    const loadMatchup = async () => {
      setLoading(true)
      setFetchError(null)
      setShowAllBalls(false)
      try {
        const res = await getMatchup(batter, bowler)
        if (!cancelled) setResult(res)
      } catch (err) {
        if (!cancelled) {
          setResult(null)
          setFetchError(
            err instanceof Error ? err.message : "Unable to load matchup data.",
          )
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadMatchup()
    return () => {
      cancelled = true
    }
  }, [batter, bowler])

  const phaseRows = useMemo(
    () =>
      result?.history && result.history.length > 0
        ? computePhasesFromHistory(result.history)
        : [],
    [result],
  )

  const visibleHistory = useMemo(() => {
    const list = result?.history ? [...result.history].reverse() : []
    return showAllBalls ? list : list.slice(0, 24)
  }, [result, showAllBalls])

  if (initLoading) {
    return (
      <div className="flex min-h-[16rem] items-center justify-center" role="status">
        <div className="flex items-center gap-3 text-[0.875rem] text-muted-foreground">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <span>Loading batters and bowlers…</span>
        </div>
      </div>
    )
  }

  if (initError) {
    return (
      <section className="space-y-10">
        <PageHeader
          title="Matchups"
          description="Inspect head-to-head batting and bowling records, phase splits, and ball-by-ball history from IPL deliveries."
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

  const summary = result?.summary
  const verdictCode = result?.verdictCode || "neutral"
  const verdictColor =
    verdictCode === "batter"
      ? "text-primary-text"
      : verdictCode === "bowler"
        ? "text-destructive-text"
        : "text-secondary-text"

  const verdictBorder =
    verdictCode === "batter"
      ? "border-primary/40"
      : verdictCode === "bowler"
        ? "border-destructive/40"
        : "border-secondary/40"

  return (
    <section className="space-y-10">
      <PageHeader
        title="Matchups"
        description="Inspect head-to-head batting and bowling records, phase splits, and ball-by-ball history from IPL deliveries."
      />

      {/* Pickers */}
      <div className="grid items-stretch gap-4 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        <MatchupPicker
          id="matchup-batter"
          label="Batter"
          selected={batter}
          options={batters}
          onSelect={setBatter}
        />

        <div className="flex items-center justify-center py-1 lg:py-0" aria-hidden="true">
          <span className="font-display text-[0.8125rem] font-medium uppercase tracking-[0.14em] text-muted-foreground">
            vs
          </span>
        </div>

        <MatchupPicker
          id="matchup-bowler"
          label="Bowler"
          selected={bowler}
          options={bowlers}
          onSelect={setBowler}
        />
      </div>

      {/* Output */}
      {loading && (
        <div
          role="status"
          className="surface-panel flex min-h-[12rem] items-center justify-center rounded-2xl p-6 text-[0.875rem] text-muted-foreground"
        >
          <span className="me-3 h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          Loading head-to-head record…
        </div>
      )}

      {!loading && fetchError && (
        <div
          role="alert"
          className="rounded-2xl border border-destructive/40 bg-destructive/10 p-5 text-[0.875rem] text-destructive-text"
        >
          {fetchError}
        </div>
      )}

      {!loading && !fetchError && result?.error && (
        <div className="surface-panel rounded-2xl p-8 text-center">
          <h2 className="type-card-title text-foreground">No head-to-head deliveries</h2>
          <p className="type-card-body mx-auto mt-2 max-w-md text-muted-foreground">
            {batter} and {bowler} have no recorded IPL deliveries against each other in this dataset. Choose another pairing to compare.
          </p>
        </div>
      )}

      {!loading && !fetchError && summary && !result?.error && (
        <div className="animate-rise space-y-5">
          {/* Verdict */}
          <div className={cn("surface-panel rounded-2xl border p-5", verdictBorder)}>
            <div className="type-label">Matchup verdict</div>
            <h2 className={cn("type-section-title mt-1", verdictColor)}>
              {result?.verdict || "Even contest"}
            </h2>
            <p className="type-card-body mt-1 text-muted-foreground tabular-nums">
              {summary.runs} runs from {summary.balls} balls · {summary.dismissals}{" "}
              {summary.dismissals === 1 ? "dismissal" : "dismissals"} ·{" "}
              {summary.fours} fours, {summary.sixes} sixes
            </p>
          </div>

          {/* Real KPI Summary */}
          <dl className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-6">
            <Kpi label="Runs" value={summary.runs} />
            <Kpi label="Balls" value={summary.balls} />
            <Kpi label="Strike rate" value={summary.strike_rate} decimals={1} />
            <Kpi label="Economy" value={summary.economy} decimals={2} />
            <Kpi label="Dismissals" value={summary.dismissals} />
            <Kpi label="Dot ball %" value={summary.dot_pct} decimals={1} suffix="%" />
          </dl>

          {/* Real phase splits computed from ball-by-ball history */}
          {phaseRows.some((p) => p.balls > 0) && (
            <div className="surface-panel rounded-2xl p-5">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="type-card-title text-foreground">Phase breakdown</h3>
                <span className="text-[0.75rem] text-muted-foreground">
                  Computed from recorded deliveries
                </span>
              </div>

              <div className="mt-4 h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={phaseRows}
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
                      dataKey="sr"
                      name="Strike rate"
                      fill="#10b981"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <dl className="mt-3 grid grid-cols-1 gap-2 border-t border-border pt-3 text-[0.8125rem] text-muted-foreground sm:grid-cols-3">
                {phaseRows.map((p) => (
                  <div key={p.phase} className="flex justify-between sm:block">
                    <dt>{p.phase}</dt>
                    <dd className="tabular-nums text-foreground sm:mt-0.5">
                      {p.runs} ({p.balls}) · {p.dismissals}{" "}
                      {p.dismissals === 1 ? "out" : "outs"}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {/* Ball-by-ball log */}
          {visibleHistory.length > 0 && (
            <div className="surface-panel rounded-2xl p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="type-card-title text-foreground">Ball-by-ball log</h3>
                <span className="text-[0.75rem] text-muted-foreground tabular-nums">
                  {result?.history?.length || 0} recorded deliveries
                </span>
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[420px] text-start text-[0.8125rem]">
                  <thead>
                    <tr className="border-b border-border text-[0.75rem] text-muted-foreground">
                      <th className="py-2 pe-4 text-start font-medium">Season</th>
                      <th className="py-2 pe-4 text-start font-medium">Over</th>
                      <th className="py-2 pe-4 text-start font-medium">Outcome</th>
                      <th className="py-2 text-start font-medium">Detail</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {visibleHistory.map((d, i) => (
                      <tr key={`${d.matchId}-${d.over}-${d.ball}-${i}`}>
                        <td className="py-2.5 pe-4 tabular-nums text-muted-foreground">
                          {d.season}
                        </td>
                        <td className="py-2.5 pe-4 tabular-nums text-foreground">
                          {d.over}.{d.ball + 1}
                        </td>
                        <td className="py-2.5 pe-4">
                          {d.isWicket ? (
                            <span className="inline-flex rounded bg-destructive/15 px-2 py-0.5 text-[0.75rem] font-medium text-destructive-text">
                              W
                            </span>
                          ) : d.isBoundary ? (
                            <span className="inline-flex rounded bg-primary/15 px-2 py-0.5 text-[0.75rem] font-medium tabular-nums text-primary-text">
                              {d.runs}
                            </span>
                          ) : (
                            <span className="tabular-nums text-foreground">
                              {d.isDot ? "0 (dot)" : d.runs}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 text-muted-foreground">
                          {d.isWicket
                            ? d.wicketKind || "Wicket"
                            : d.runs === 6
                              ? "Six"
                              : d.runs === 4
                                ? "Four"
                                : d.isDot
                                  ? "Dot ball"
                                  : `${d.runs} ${d.runs === 1 ? "run" : "runs"}`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {result?.history && result.history.length > 24 && (
                <button
                  type="button"
                  onClick={() => setShowAllBalls((prev) => !prev)}
                  className="pressable mt-4 cursor-pointer rounded-lg border border-border bg-muted px-3.5 py-2 text-[0.8125rem] font-medium text-foreground hover:bg-accent"
                >
                  {showAllBalls
                    ? "Show latest 24 deliveries"
                    : `Show all ${result.history.length} deliveries`}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  )
}

function MatchupPicker({
  id,
  label,
  selected,
  options,
  onSelect,
}: {
  id: string
  label: string
  selected: string
  options: string[]
  onSelect: (name: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = q ? options.filter((n) => n.toLowerCase().includes(q)) : options
    return list.slice(0, 50)
  }, [options, search])

  return (
    <div ref={containerRef} className="surface-panel relative rounded-2xl p-5">
      <div className="type-label">{label}</div>

      <div className="mt-3.5 flex items-center gap-3.5">
        <span
          className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-muted font-display text-[0.875rem] font-medium text-foreground"
          aria-hidden="true"
        >
          {selected ? getInitials(selected) : "—"}
        </span>
        <div className="min-w-0 font-display text-[1.125rem] font-medium leading-snug text-foreground">
          {selected || `Choose ${label.toLowerCase()}`}
        </div>
      </div>

      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((prev) => !prev)}
        className="pressable mt-4 flex w-full cursor-pointer items-center justify-between rounded-lg border border-border bg-muted/70 px-3.5 py-2 text-[0.8125rem] font-medium text-foreground hover:border-border-strong hover:bg-muted"
      >
        <span>Change {label.toLowerCase()}</span>
        <ChevronDown
          className={cn(
            "h-4 w-4 text-muted-foreground transition-transform duration-150 ease-out",
            open && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="absolute inset-x-4 top-[calc(100%-0.25rem)] z-30 space-y-2 rounded-xl border border-border-strong bg-popover p-3 shadow-2xl">
          <div className="relative">
            <label htmlFor={`${id}-search`} className="sr-only">
              Search {label.toLowerCase()}s
            </label>
            <Search
              className="pointer-events-none absolute start-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              id={`${id}-search`}
              type="search"
              placeholder={`Search ${label.toLowerCase()}s`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-input bg-background py-1.5 pe-3 ps-8 text-base text-foreground placeholder:text-muted-foreground/80 focus:border-primary sm:text-[0.875rem]"
            />
          </div>

          <div
            role="listbox"
            aria-label={`Select ${label.toLowerCase()}`}
            className="contain-scroll max-h-56 space-y-0.5 overflow-y-auto pe-1"
          >
            {filtered.map((name) => (
              <button
                key={name}
                type="button"
                role="option"
                aria-selected={name === selected}
                onClick={() => {
                  onSelect(name)
                  setOpen(false)
                  setSearch("")
                  triggerRef.current?.focus()
                }}
                className={cn(
                  "pressable w-full cursor-pointer rounded-lg px-2.5 py-2 text-start text-[0.8125rem]",
                  name === selected
                    ? "bg-primary/15 font-medium text-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {name}
              </button>
            ))}
            {filtered.length === 0 && (
              <p className="py-4 text-center text-[0.8125rem] text-muted-foreground">
                No matches found.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function Kpi({
  label,
  value,
  decimals = 0,
  suffix = "",
}: {
  label: string
  value: number
  decimals?: number
  suffix?: string
}) {
  return (
    <div className="surface-panel rounded-2xl p-4">
      <dt className="text-[0.75rem] text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-display text-[1.375rem] font-medium leading-none tabular-nums text-foreground">
        <CountUp value={value} decimals={decimals} suffix={suffix} />
      </dd>
    </div>
  )
}
