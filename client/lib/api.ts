import {
  API_BASE,
  type AuctionFiltersResponse,
  type AuctionRecommendResponse,
  type MatchupResponse,
  type PlayerListResponse,
  type PredictionResponse,
  type ScoutResponse,
  type Team,
  type Venue,
} from "./cric-data"

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }))
    throw new Error(err.error || err.detail || `Request failed (${res.status})`)
  }
  return res.json()
}

export const fetchTeams = () => apiFetch<Team[]>("/teams")

export const fetchVenues = () => apiFetch<Venue[]>("/venues")

export const predictMatch = (data: {
  team1: string
  team2: string
  venue: string
  tossWinner: string
  tossDecision: string
}) =>
  apiFetch<PredictionResponse>("/predict", {
    method: "POST",
    body: JSON.stringify(data),
  })

export const getPlayerList = () => apiFetch<PlayerListResponse>("/players/list")

export const getPlayer = (name: string) =>
  apiFetch<ScoutResponse>(`/players/${encodeURIComponent(name)}`)

export const getAuctionFilters = () => apiFetch<AuctionFiltersResponse>("/auction/filters")

export const getAuctionRecommendation = (data: {
  player: string
  role?: string
  basePriceLakh?: number
}) =>
  apiFetch<AuctionRecommendResponse>("/auction/recommend", {
    method: "POST",
    body: JSON.stringify(data),
  })

export const getMatchup = (batter: string, bowler: string) =>
  apiFetch<MatchupResponse>("/matchup", {
    method: "POST",
    body: JSON.stringify({ batter, bowler }),
  })

export { API_BASE }
