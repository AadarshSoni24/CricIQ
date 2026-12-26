export const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api"

export type Team = {
  id: string
  name: string
  short: string
  city: string
  primary: string
  secondary: string
}

export type Venue = {
  id: string
  name: string
  city: string
  matchesPlayed?: number
  avgScore: number
  batFirstWin: number
  chaseWin?: number
  pitch: string
  pitchDna?: string
}

export type ShapFactor = {
  factor: string
  impact: number
  plainText: string
  impactPct?: number | null
  favorsTeam?: string | null
}

export type PredictionResponse = {
  team1: string
  team2: string
  venue: string
  predictedWinner: string
  team1WinProb: number
  team2WinProb: number
  confidence: number
  shapFactors: ShapFactor[]
  venueInfo: {
    avg_1st_innings: number
    bat_first_win_pct: number
    pitch_dna: string
    matches_played?: number
  }
  insights?: string[]
}

export type PlayerListResponse = {
  batters: string[]
  bowlers: string[]
  players: string[]
}

export type BowlingProfile = {
  totalWickets: number
  economy: number
  bowlingSR: number
  dotPct: number
  deathSpecialist: number
  bowlerType: string
}

export type BattingPhases = {
  powerplay: { sr: number; runs: number }
  middle: { sr: number; runs: number }
  death: { sr: number; runs: number }
}

export type BowlingPhases = {
  powerplay: { economy: number; wickets: number }
  middle: { economy: number; wickets: number }
  death: { economy: number; wickets: number }
}

export type ScoutResponse = {
  player: string
  resolvedName?: string
  role: "batter" | "bowler" | "allrounder"
  scoutingScore: number
  archetype: string
  seasonTrend: string
  profile: {
    totalRuns?: number
    totalInnings?: number
    overallSR?: number
    overallAvg?: number
    boundaryPct?: number
    dotPct?: number
    intentScore?: number
    consistency?: number
    srVsSpin?: number
    srVsPace?: number
    totalWickets?: number
    economy?: number
    bowlingSR?: number
    deathSpecialist?: number
    bowlerType?: string
    bowling?: BowlingProfile
  }
  phases?: BattingPhases | BowlingPhases
}

export type AuctionFiltersResponse = {
  roles: string[]
  archetypes: {
    batter: string[]
    bowler: string[]
  }
  tiers: string[]
  priceRanges: { label: string; min: number; max: number }[]
}

export type AuctionRecommendResponse = {
  player: string
  role?: string
  archetype?: string
  scoutingScore?: number
  tier?: string
  error?: string
  bidRange: {
    minLakh: number
    maxLakh: number
    recommendedLakh: number
  } | null
  factors?: {
    archetypeMultiplier: number
    trendMultiplier: number
    seasonTrend: string
    impactScore: number
  }
}

export type MatchupSummary = {
  batter: string
  bowler: string
  balls: number
  runs: number
  dismissals: number
  dots: number
  fours: number
  sixes: number
  strike_rate: number
  economy: number
  dismissal_pct: number
  dot_pct: number
  boundary_pct: number
}

export type MatchupDelivery = {
  matchId: number
  season: string
  over: number
  ball: number
  runs: number
  isWicket: boolean
  wicketKind: string | null
  isBoundary: boolean
  isDot: boolean
}

export type MatchupResponse = {
  error?: string
  batter?: string
  bowler?: string
  summary?: MatchupSummary
  history?: MatchupDelivery[]
  verdict?: string
  verdictCode?: "neutral" | "batter" | "bowler"
}

export function formatLakhs(lakhs: number): string {
  if (!Number.isFinite(lakhs)) return "—"
  if (lakhs >= 100) {
    return `₹${(lakhs / 100).toFixed(2)} Cr`
  }
  return `₹${Math.round(lakhs)} L`
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "—"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}
