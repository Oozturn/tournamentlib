import { MatchId, PhaseBracket, Result, Stats, TournamentPhase } from "../src"

/**
 * Builders shared by the `*.mutation.spec.ts` files. Each returns a fresh object, so a test can change it freely.
 */

export const W = PhaseBracket.winner
export const L = PhaseBracket.loser
export const F = TournamentPhase.Final
export const P = TournamentPhase.Pool

export function matchId(overrides: Partial<MatchId> = {}): MatchId {
  return { phase: F, bracket: W, round: 1, match: 1, ...overrides }
}

/**
 * Stats with a distinct non-zero value per key, so a test can tell the keys apart.
 */
export function stats(overrides: Partial<Stats> = {}): Stats {
  return {
    matchesPlayed: 1,
    matchesRemaining: 2,
    matchesWon: 3,
    matchesLost: 4,
    matchesDraw: 5,
    setsPlayed: 6,
    setsWon: 7,
    setsLost: 8,
    setsDraw: 9,
    scoredPoints: 10,
    concededPoints: 11,
    ratioPoints: 0.12,
    ...overrides
  }
}

export function result(overrides: Partial<Result> = {}): Result {
  return { opponentId: "a", rank: 1, forfeit: false, stats: stats(), ...overrides }
}

export const STATS_KEYS = Object.keys(stats()) as (keyof Stats)[]
