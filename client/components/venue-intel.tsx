"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { fetchVenues } from "@/lib/api"
import { type Venue } from "@/lib/cric-data"
import { PageHeader } from "./page-header"
import { CountUp } from "./count-up"
import { cn } from "@/lib/utils"
import { RotateCcw, Search } from "lucide-react"

function pitchLabel(venue: Venue): string {
  if (venue.pitchDna === "batting_friendly") return "Batting friendly"
  if (venue.pitchDna === "bowling_friendly") return "Bowling friendly"
  if (venue.pitchDna === "balanced") return "Balanced"
  return venue.pitch || "Balanced"
}

export function VenueIntel() {
  const [venues, setVenues] = useState<Venue[]>([])
  const [selectedId, setSelectedId] = useState<string>("")
  const [search, setSearch] = useState("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadVenues = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await fetchVenues()
      setVenues(data)
      if (data.length > 0) {
        setSelectedId((prev) => prev || data[0].id)
      }
    } catch {
      setError("Unable to load venue statistics. Start the API server and try again.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadVenues()
  }, [loadVenues])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return venues
    return venues.filter(
      (v) =>
        v.name.toLowerCase().includes(q) ||
        v.city.toLowerCase().includes(q) ||
        pitchLabel(v).toLowerCase().includes(q),
    )
  }, [venues, search])

  const selected = useMemo(
    () => venues.find((v) => v.id === selectedId) ?? venues[0] ?? null,
    [venues, selectedId],
  )

  if (loading) {
    return (
      <div className="flex min-h-[16rem] items-center justify-center" role="status">
        <div className="flex items-center gap-3 text-[0.875rem] text-muted-foreground">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <span>Loading venue data…</span>
        </div>
      </div>
    )
  }

  if (error || !selected) {
    return (
      <section className="space-y-10">
        <PageHeader
          title="Venues"
          description="Historical first-innings scores, bat-first versus chasing win rates, and pitch classifications from the IPL dataset."
        />
        <div
          role="alert"
          className="surface-panel flex flex-col items-start gap-4 rounded-2xl p-6 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="type-card-body text-foreground">
            {error || "No venue records were returned by the API."}
          </p>
          <button
            type="button"
            onClick={loadVenues}
            className="pressable inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border-strong bg-muted px-3.5 py-2 text-[0.8125rem] font-medium text-foreground hover:bg-accent"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      </section>
    )
  }

  const chaseWin =
    typeof selected.chaseWin === "number"
      ? selected.chaseWin
      : Math.max(0, 100 - selected.batFirstWin)

  const biasSummary =
    chaseWin >= 55
      ? `Chasing teams hold a clear historical edge here (${chaseWin}% vs ${selected.batFirstWin}% defending).`
      : selected.batFirstWin >= 55
        ? `Defending teams hold a clear historical edge here (${selected.batFirstWin}% vs ${chaseWin}% chasing).`
        : `Results are roughly balanced between setting (${selected.batFirstWin}%) and chasing (${chaseWin}%).`

  const scoreSummary =
    selected.pitchDna === "batting_friendly"
      ? `Average first-innings total is ${selected.avgScore}, indicating a high-scoring surface.`
      : selected.pitchDna === "bowling_friendly"
        ? `Average first-innings total is ${selected.avgScore}, indicating conditions that assist bowlers.`
        : `Average first-innings total is ${selected.avgScore}, close to a balanced T20 par score.`

  return (
    <section className="space-y-10">
      <PageHeader
        title="Venues"
        description="Historical first-innings scores, bat-first versus chasing win rates, and pitch classifications from the IPL dataset."
      />

      <div className="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
        {/* Venue selector list */}
        <div className="surface-panel flex min-w-0 flex-col gap-3 rounded-2xl p-4">
          <div className="relative">
            <label htmlFor="venue-intel-search" className="sr-only">
              Search stadiums
            </label>
            <Search
              className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              id="venue-intel-search"
              name="venueSearch"
              type="search"
              placeholder="Search stadium or city"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-input bg-background py-2 pe-3 ps-9 text-base text-foreground placeholder:text-muted-foreground/80 transition-colors hover:border-border-strong focus:border-primary sm:text-[0.875rem]"
            />
          </div>

          <div className="text-[0.75rem] text-muted-foreground">
            {filtered.length} of {venues.length} venues
          </div>

          <div
            className="contain-scroll max-h-[26rem] space-y-1 overflow-y-auto pe-1"
            role="listbox"
            aria-label="IPL venues"
          >
            {filtered.map((v) => {
              const isSelected = v.id === selected.id
              return (
                <button
                  key={v.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => setSelectedId(v.id)}
                  className={cn(
                    "pressable flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-start",
                    isSelected
                      ? "border-primary/60 bg-primary/12 text-foreground"
                      : "border-transparent text-muted-foreground hover:bg-muted/70 hover:text-foreground",
                  )}
                >
                  <div className="min-w-0">
                    <div className="truncate text-[0.875rem] font-medium text-foreground">
                      {v.name.split(",")[0]}
                    </div>
                    <div className="truncate text-[0.75rem] text-muted-foreground">
                      {v.city} · {pitchLabel(v)}
                    </div>
                  </div>
                  <span className="shrink-0 text-[0.8125rem] tabular-nums text-foreground">
                    {v.avgScore}
                  </span>
                </button>
              )
            })}
            {filtered.length === 0 && (
              <p className="py-6 text-center text-[0.8125rem] text-muted-foreground">
                No venues match “{search}”.
              </p>
            )}
          </div>
        </div>

        {/* Venue detail panel */}
        <div className="space-y-4">
          <div className="surface-panel rounded-2xl p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <div className="type-label">{selected.city}</div>
                <h2 className="type-section-title mt-1 text-foreground">
                  {selected.name}
                </h2>
              </div>
              <span className="shrink-0 self-start rounded-md border border-border bg-muted px-2.5 py-1 text-[0.75rem] font-medium text-foreground">
                {pitchLabel(selected)}
              </span>
            </div>

            <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-border pt-6 sm:grid-cols-4">
              <div>
                <dt className="text-[0.75rem] text-muted-foreground">Avg 1st innings</dt>
                <dd className="mt-1 font-display text-[1.5rem] font-medium leading-none tabular-nums text-foreground">
                  <CountUp value={selected.avgScore} />
                </dd>
              </div>
              <div>
                <dt className="text-[0.75rem] text-muted-foreground">Bat first win</dt>
                <dd className="mt-1 font-display text-[1.5rem] font-medium leading-none tabular-nums text-primary-text">
                  <CountUp value={selected.batFirstWin} suffix="%" />
                </dd>
              </div>
              <div>
                <dt className="text-[0.75rem] text-muted-foreground">Chase win</dt>
                <dd className="mt-1 font-display text-[1.5rem] font-medium leading-none tabular-nums text-secondary-text">
                  <CountUp value={chaseWin} suffix="%" />
                </dd>
              </div>
              <div>
                <dt className="text-[0.75rem] text-muted-foreground">Matches logged</dt>
                <dd className="mt-1 font-display text-[1.5rem] font-medium leading-none tabular-nums text-foreground">
                  {selected.matchesPlayed != null ? (
                    <CountUp value={selected.matchesPlayed} />
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
            </dl>

            {/* Split bar */}
            <div className="mt-7 space-y-2">
              <div className="flex justify-between text-[0.8125rem] tabular-nums">
                <span className="text-primary-text">
                  Bat first {selected.batFirstWin}%
                </span>
                <span className="text-secondary-text">
                  Chase {chaseWin}%
                </span>
              </div>
              <div
                className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted"
                role="img"
                aria-label={`Bat first win ${selected.batFirstWin} percent, chasing win ${chaseWin} percent`}
              >
                <div
                  className="animate-bar-x h-full origin-left bg-primary"
                  style={{ width: `${selected.batFirstWin}%` }}
                />
                <div className="w-0.5 shrink-0 bg-background" aria-hidden="true" />
                <div
                  className="animate-bar-x h-full origin-right flex-1 bg-secondary"
                />
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="surface-panel rounded-2xl p-5">
              <h3 className="type-card-title text-foreground">Toss record</h3>
              <p className="type-card-body mt-2 text-muted-foreground">
                {biasSummary}
              </p>
            </div>
            <div className="surface-panel rounded-2xl p-5">
              <h3 className="type-card-title text-foreground">Scoring profile</h3>
              <p className="type-card-body mt-2 text-muted-foreground">
                {scoreSummary}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
