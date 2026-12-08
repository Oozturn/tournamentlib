import {
  compatibleIds,
  computeScoreRatio,
  deepCopyMatch,
  deepCopyOpponents,
  idToString,
  Match,
  NodeId,
  newMatch,
  newOpponents,
  Opponent,
  sameResults
} from "../src"
import { F, L, matchId, P, result, stats, STATS_KEYS, W } from "./helpers.mutation"

const fullId: NodeId = { phase: F, bracket: L, round: 2, match: 3, set: 4 }

describe("compatibleIds", () => {
  test("an empty filter matches any id", () => {
    expect(compatibleIds({}, fullId)).toBe(true)
    expect(compatibleIds({}, {})).toBe(true)
  })

  test("a filter equal to the id matches it", () => {
    expect(compatibleIds({ ...fullId }, fullId)).toBe(true)
  })

  test.each<[string, Partial<NodeId>]>([
    ["phase", { phase: P }],
    ["bracket", { bracket: W }],
    ["round", { round: 1 }],
    ["match", { match: 1 }],
    ["set", { set: 1 }]
  ])("a filter differing only on %s doesn't match", (_, change) => {
    expect(compatibleIds({ ...fullId, ...change }, fullId)).toBe(false)
  })

  test.each<[string, Partial<NodeId>]>([
    ["phase", { phase: F }],
    ["bracket", { bracket: L }],
    ["round", { round: 2 }],
    ["match", { match: 3 }],
    ["set", { set: 4 }]
  ])("a filter on %s alone matches an id with the same value", (_, filter) => {
    expect(compatibleIds(filter, fullId)).toBe(true)
  })

  test.each<[string, Partial<NodeId>]>([
    ["phase", { phase: F }],
    ["bracket", { bracket: L }],
    ["round", { round: 2 }],
    ["match", { match: 3 }],
    ["set", { set: 4 }]
  ])("a filter on %s doesn't match an id without it", (_, filter) => {
    expect(compatibleIds(filter, {})).toBe(false)
  })
})

describe("idToString", () => {
  test("leaves out the phase by default", () => {
    expect(idToString(fullId)).toBe("2.2.3.4")
  })

  test("leaves out the phase when showPhase is false", () => {
    expect(idToString(fullId, false)).toBe("2.2.3.4")
  })

  test("prefixes the phase and a dot when showPhase is true", () => {
    expect(idToString(fullId, true)).toBe("FINAL.2.2.3.4")
  })

  test.each<[Partial<NodeId>, string, string]>([
    [{ phase: F }, "", "FINAL"],
    [{ phase: F, bracket: W }, "1", "FINAL.1"],
    [{ phase: F, bracket: W, round: 5 }, "1.5", "FINAL.1.5"],
    [{ phase: F, bracket: W, round: 5, match: 6 }, "1.5.6", "FINAL.1.5.6"]
  ])("stops at the first missing level: %o", (id, hidden, shown) => {
    expect(idToString(id)).toBe(hidden)
    expect(idToString(id, true)).toBe(shown)
  })

  test.each<[Partial<NodeId>, string]>([
    [{ phase: F, round: 2, match: 3, set: 4 }, ""],
    [{ phase: F, bracket: W, match: 3, set: 4 }, "1"],
    [{ phase: F, bracket: W, round: 2, set: 4 }, "1.2"]
  ])("ignores the levels below a missing one: %o", (id, expected) => {
    expect(idToString(id)).toBe(expected)
  })

  test("writes a 0 level instead of treating it as missing", () => {
    expect(idToString({ phase: F, bracket: W, round: 0, match: 0, set: 0 })).toBe("1.0.0.0")
  })
})

describe("newMatch", () => {
  test("creates an unlocked, incomplete match with empty opponent slots and numbered sets", () => {
    const id = matchId({ bracket: L, round: 2, match: 3 })
    expect(newMatch(id, 3, 2)).toEqual({
      id,
      opponents: [undefined, undefined],
      sets: [
        { id: { ...id, set: 1 }, scores: {} },
        { id: { ...id, set: 2 }, scores: {} },
        { id: { ...id, set: 3 }, scores: {} }
      ],
      locked: false,
      complete: false
    })
  })
})

describe("newOpponents", () => {
  test("creates one opponent per id, in order, without a forfeit", () => {
    expect(newOpponents(["b", "a", "c"])).toEqual([
      { id: "b", forfeit: false },
      { id: "a", forfeit: false },
      { id: "c", forfeit: false }
    ])
  })
})

describe("computeScoreRatio", () => {
  test.each<[number, number, number]>([
    [0, 0, 0],
    [5, 5, 0],
    [3, 1, 0.25],
    [1, 3, -0.25],
    [4, 0, 0.5],
    [0, 4, -0.5],
    [5, -5, 0]
  ])("computeScoreRatio(%d, %d) is %d", (scored, conceded, expected) => {
    expect(computeScoreRatio(scored, conceded)).toBe(expected)
  })
})

describe("deepCopyOpponents", () => {
  test("copies each opponent and keeps the empty slots", () => {
    const opponents: (Opponent | undefined)[] = [{ id: "a", forfeit: true }, undefined, { id: "b", forfeit: false }]
    const copy = deepCopyOpponents(opponents)
    expect(copy).toEqual(opponents)
    expect(copy).not.toBe(opponents)
    expect(copy[0]).not.toBe(opponents[0])
    expect(copy[2]).not.toBe(opponents[2])
  })
})

describe("deepCopyMatch", () => {
  function playedMatch(): Match {
    const match = newMatch(matchId({ round: 2 }), 2, 2)
    match.opponents = [{ id: "a", forfeit: false }, undefined]
    match.sets[0]!.scores = { a: 3, b: "FF" }
    match.locked = true
    match.complete = true
    return match
  }

  test("returns an equal match", () => {
    const match = playedMatch()
    expect(deepCopyMatch(match)).toEqual(match)
  })
})

describe("sameResults", () => {
  test("is true for the same result", () => {
    const a = result()
    expect(sameResults(a, a)).toBe(true)
  })

  test("is true for the same result even when a stat isn't equal to itself", () => {
    const a = result({ stats: stats({ ratioPoints: NaN }) })
    expect(sameResults(a, a)).toBe(true)
  })

  test("is true for equal forfeit and stats, whatever the id and rank", () => {
    expect(sameResults(result(), result({ opponentId: "b", rank: 2 }))).toBe(true)
  })

  test("is false when only the forfeit differs", () => {
    expect(sameResults(result(), result({ forfeit: true }))).toBe(false)
  })

  test.each(STATS_KEYS)("is false when only %s differs", (key) => {
    expect(sameResults(result(), result({ stats: stats({ [key]: -1 }) }))).toBe(false)
  })
})
