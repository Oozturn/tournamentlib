import { Match, MatchId, newStats, OpponentId, PhaseBase, PhaseSettings, SetId, Stats } from "../src"
import { F, matchId, P } from "./helpers.mutation"

const SETTINGS: PhaseSettings = {
  type: "duel",
  invertedScoring: false,
  nbMatchSets: [1],
  allMatchesSameSetsNumber: true,
  matchWinRule: "bestOfN"
}

/** A match to build: `match` number in round 1 of the winner bracket unless `id` says otherwise. */
interface MatchSpec {
  match: number
  opponents?: (OpponentId | undefined)[]
  sets?: number
  complete?: boolean
  locked?: boolean
  id?: Partial<MatchId>
}

function build(spec: MatchSpec): Match {
  const id = matchId({ match: spec.match, ...spec.id })
  return {
    id,
    opponents: (spec.opponents ?? ["a", "b"]).map((o) => (o === undefined ? undefined : { id: o, forfeit: false })),
    sets: Array.from({ length: spec.sets ?? 2 }, (_, i) => ({ id: { ...id, set: i + 1 }, scores: {} })),
    locked: !!spec.locked,
    complete: !!spec.complete
  }
}

/**
 * The smallest format: its matches are given, `progress` records then empties the queue, and `fillStats` copies the
 * stats a test sets by id.
 */
class TestPhase extends PhaseBase {
  progressed: MatchId[][] = []
  statsById: Record<OpponentId, Partial<Stats>> = {}
  private readonly specs: MatchSpec[]

  constructor(specs: MatchSpec[] = []) {
    super("duel", F)
    this.specs = specs
  }

  public init(opponentIds: OpponentId[], settings: PhaseSettings = SETTINGS): void {
    super.init(opponentIds, settings)
    this.generateMatches()
    this.indexMatches()
  }

  /** Replaces the matches, without indexing them unless asked. */
  public replaceMatches(specs: MatchSpec[], reindex: boolean): void {
    this.matches = specs.map(build)
    if (reindex) {
      this.indexMatches()
    }
  }

  protected generateMatches(): void {
    this.matches = this.specs.map(build)
  }

  protected progress(): void {
    this.progressed.push([...this.matchesToProgress.values()])
    this.matchesToProgress.clear()
  }

  protected fillStats(stats: Map<OpponentId, Stats>): void {
    for (const [id, s] of Object.entries(this.statsById)) {
      Object.assign(stats.get(id)!, s)
    }
  }
}

function phase(ids: OpponentId[], specs: MatchSpec[] = []): TestPhase {
  const p = new TestPhase(specs)
  p.init(ids)
  return p
}

function setId(set: number, match = 1): SetId {
  return { ...matchId({ match }), set }
}

function ranking(ids: OpponentId[], statsById: Record<OpponentId, Partial<Stats>>, forfeits: OpponentId[] = []) {
  const p = new TestPhase()
  p.statsById = statsById
  p.init(ids)
  forfeits.forEach((id) => p.toggleForfeit(id))
  return p.getResult().map((r) => `${r.rank} ${r.opponentId}`)
}

describe("before init", () => {
  test("reads return empty values", () => {
    const p = new TestPhase([{ match: 1 }])
    expect(p.getResult()).toEqual([])
    expect(p.getCompletion()).toBe(0)
    expect(p.getOpponents(true)).toEqual([])
    expect(p.getMatches()).toEqual([])
  })
})

describe("init", () => {
  test("creates the opponents and copies the settings, with their defaults", () => {
    const nbMatchSets = [2, 3]
    const p = new TestPhase()
    p.init(["a", "b"], {
      ...SETTINGS,
      nbMatchSets,
      allMatchesSameSetsNumber: undefined as unknown as boolean,
      invertedScoring: undefined as unknown as boolean
    })
    nbMatchSets.push(4)
    expect(p.settings).toStrictEqual({
      type: "duel",
      invertedScoring: false,
      nbMatchSets: [2, 3],
      allMatchesSameSetsNumber: true,
      matchWinRule: "bestOfN"
    })
    expect(p.getOpponents(true)).toEqual([
      { id: "a", forfeit: false },
      { id: "b", forfeit: false }
    ])
  })

  test("keeps the given flags, turning a truthy invertedScoring into true", () => {
    const p = new TestPhase()
    p.init(["a", "b"], {
      ...SETTINGS,
      allMatchesSameSetsNumber: false,
      invertedScoring: "yes" as unknown as boolean
    })
    expect(p.settings.allMatchesSameSetsNumber).toBe(false)
    expect(p.settings.invertedScoring).toBe(true)
  })

  test("rejects a second call", () => {
    const p = phase(["a", "b"])
    expect(() => p.init(["a", "b"])).toThrow("already initialized")
  })

  test.each<[string, OpponentId[]]>([
    ["one id", ["a"]],
    ["a non-string id", ["a", 1 as unknown as string]],
    ["an empty id", ["a", ""]],
    ["duplicate ids", ["a", "b", "a"]]
  ])("rejects %s", (_, ids) => {
    expect(() => new TestPhase().init(ids)).toThrow("validateOpponentIds")
  })

  test.each<[string, Partial<PhaseSettings>]>([
    ["an unknown type", { type: "x" as PhaseSettings["type"] }],
    ["no nbMatchSets", { nbMatchSets: [] }],
    ["a non-integer nbMatchSets", { nbMatchSets: [1, 1.5] }],
    ["a nbMatchSets of 0", { nbMatchSets: [1, 0] }],
    ["an unknown matchWinRule", { matchWinRule: "x" as PhaseSettings["matchWinRule"] }]
  ])("rejects %s", (_, settings) => {
    expect(() => new TestPhase().init(["a", "b"], { ...SETTINGS, ...settings })).toThrow("validateSettings")
  })

  test("accepts the smallest valid input, and a rejected call can be retried", () => {
    const p = new TestPhase()
    expect(() => p.init(["a"])).toThrow()
    p.init(["a", "b"], { ...SETTINGS, nbMatchSets: [1] })
    expect(p.getOpponents(true)).toHaveLength(2)
  })
})

describe("getResult", () => {
  test("has one entry per opponent with zeroed stats", () => {
    expect(phase(["a", "b"]).getResult()).toEqual([
      { opponentId: "a", rank: 1, forfeit: false, stats: newStats() },
      { opponentId: "b", rank: 1, forfeit: false, stats: newStats() }
    ])
  })

  test("carries the stats filled by the format and the forfeit", () => {
    const p = new TestPhase()
    p.statsById = { a: { matchesWon: 1, scoredPoints: 7 } }
    p.init(["a", "b"])
    p.toggleForfeit("a")
    expect(p.getResult()).toEqual([
      { opponentId: "b", rank: 1, forfeit: false, stats: newStats() },
      { opponentId: "a", rank: 2, forfeit: true, stats: { ...newStats(), matchesWon: 1, scoredPoints: 7 } }
    ])
  })

  // Each row: `b` wins on this criterion and loses on every later one; earlier criteria are tied.
  const later = { matchesWon: 1, setsWon: 1, matchesDraw: 1, setsDraw: 1, ratioPoints: 0.25 }
  test.each<[string, Partial<Stats>, Partial<Stats>, OpponentId[]]>([
    ["forfeit", { ...later, matchesWon: 0, ratioPoints: -0.25 }, later, ["w"]],
    ["matchesWon", { matchesWon: 2, ratioPoints: -0.25 }, later, []],
    ["setsWon", { matchesWon: 1, setsWon: 2, ratioPoints: -0.25 }, later, []],
    ["matchesDraw", { matchesWon: 1, setsWon: 1, matchesDraw: 2, ratioPoints: -0.25 }, later, []],
    ["setsDraw", { ...later, setsDraw: 2, ratioPoints: -0.25 }, later, []],
    ["ratioPoints", { ...later, ratioPoints: 0.5 }, later, []]
  ])("ranks on %s before the later criteria", (_, better, worse, forfeits) => {
    const stats = { b: better, w: worse }
    expect(ranking(["w", "b"], stats, forfeits)).toEqual(["1 b", "2 w"])
    expect(ranking(["b", "w"], stats, forfeits)).toEqual(["1 b", "2 w"])
  })

  test("gives tied opponents the rank of the first of them", () => {
    expect(ranking(["a", "b", "c"], { a: { matchesWon: 1 } })).toEqual(["1 a", "2 b", "2 c"])
    expect(ranking(["a", "b", "c"], { c: { matchesWon: -1 } })).toEqual(["1 a", "1 b", "3 c"])
  })
})

describe("getCompletion", () => {
  test("is the ratio of complete matches", () => {
    const p = phase(["a", "b"], [{ match: 1, complete: true }, { match: 2 }, { match: 3 }, { match: 4 }])
    expect(p.getCompletion()).toBe(0.25)
  })
})

describe("getOpponents", () => {
  test("includes the forfeited opponents only when asked", () => {
    const p = phase(["a", "b", "c"])
    p.toggleForfeit("b")
    expect(p.getOpponents(true)).toEqual([
      { id: "a", forfeit: false },
      { id: "b", forfeit: true },
      { id: "c", forfeit: false }
    ])
    expect(p.getOpponents(false)).toEqual([
      { id: "a", forfeit: false },
      { id: "c", forfeit: false }
    ])
  })
})

describe("toggleForfeit", () => {
  test("toggles the forfeit and queues the first incomplete match of the opponent", () => {
    const p = phase(
      ["a", "b", "c"],
      [
        { match: 1, opponents: ["a", "b"], complete: true },
        { match: 2, opponents: [undefined, "b"] },
        { match: 3, opponents: ["a", "c"] },
        { match: 4, opponents: ["c", "a"] }
      ]
    )
    p.toggleForfeit("a")
    expect(p.progressed).toEqual([[matchId({ match: 3 })]])
    expect(p.getOpponents(false)).toEqual([
      { id: "b", forfeit: false },
      { id: "c", forfeit: false }
    ])
    p.toggleForfeit("a")
    expect(p.getOpponents(false)).toHaveLength(3)
  })

  test("progresses even without an incomplete match to queue", () => {
    const p = phase(["a", "b"], [{ match: 1, complete: true }])
    p.toggleForfeit("a")
    expect(p.progressed).toEqual([[]])
  })

  test("rejects an unknown opponent", () => {
    expect(() => phase(["a", "b"]).toggleForfeit("c")).toThrow("not found")
  })
})

describe("getMatch and getMatches", () => {
  const specs: MatchSpec[] = [{ match: 1 }, { match: 2 }, { match: 1, id: { round: 2 } }]

  test("getMatches filters by a partial id, or returns every match", () => {
    const p = phase(["a", "b"], specs)
    expect(p.getMatches().map((m) => m.id)).toEqual(specs.map((s) => build(s).id))
    expect(p.getMatches({ round: 1 }).map((m) => m.id)).toEqual([matchId({ match: 1 }), matchId({ match: 2 })])
  })

  test("getMatch finds a match, ignoring the set", () => {
    const p = phase(["a", "b"], specs)
    expect(p.getMatch({ ...matchId({ round: 2 }), set: 2 } as MatchId)).toEqual(build(specs[2]!))
    expect(p.getMatch(matchId({ match: 3 }))).toBeUndefined()
  })

  test("getMatch reads the index first, then falls back on the matches", () => {
    const p = phase(["a", "b"], [{ match: 1 }])
    p.replaceMatches([{ match: 1, complete: true }, { match: 2 }], false)
    expect(p.getMatch(matchId({ match: 1 }))!.complete).toBe(false)
    expect(p.getMatch(matchId({ match: 2 }))).toEqual(build({ match: 2 }))
  })

  test("indexing again drops the matches indexed before", () => {
    const p = phase(["a", "b"], [{ match: 1 }])
    p.replaceMatches([{ match: 2 }], true)
    expect(p.getMatch(matchId({ match: 1 }))).toBeUndefined()
  })

  test("the index ignores the phase of the match", () => {
    const p = phase(["a", "b"], [{ match: 1, id: { phase: P } }])
    expect(p.getMatch(matchId({ match: 1 }))!.id.phase).toBe(P)
  })
})

describe("score", () => {
  const ab: MatchSpec[] = [{ match: 1 }]

  test("writes the score in the set, then queues the match and progresses", () => {
    const p = phase(["a", "b"], ab)
    p.score(setId(2), "a", 3)
    const match = p.getMatch(matchId())!
    expect(match.sets.map((s) => s.scores)).toEqual([{}, { a: 3 }])
    expect(match.complete).toBe(false)
    expect(p.progressed).toEqual([[matchId()]])
  })

  test("completes the match once every opponent scored every set", () => {
    const p = phase(["a", "b"], ab)
    p.score(setId(1), "a", 1)
    p.score(setId(1), "b", 2)
    expect(p.getMatch(matchId())!.complete).toBe(false)
    p.score(setId(2), "a", 3)
    p.score(setId(2), "b", 4)
    expect(p.getMatch(matchId())!.complete).toBe(true)
  })

  test("removes a score when given undefined, reopening the match", () => {
    const p = phase(["a", "b"], [{ match: 1, sets: 1 }])
    p.score(setId(1), "a", 1)
    p.score(setId(1), "b", 2)
    p.score(setId(1), "b", undefined)
    const match = p.getMatch(matchId())!
    expect(match.sets[0]!.scores).toStrictEqual({ a: 1 })
    expect(match.complete).toBe(false)
  })

  test.each<[string, MatchSpec, SetId, OpponentId, number, string]>([
    ["an unknown match", { match: 1 }, setId(1, 2), "a", 1, "Match not found"],
    ["set 0", { match: 1 }, setId(0), "a", 1, "Set 0 not found"],
    ["a set past the last", { match: 1 }, setId(3), "a", 1, "Set 3 not found"],
    ["an opponent not in the match", { match: 1, opponents: [undefined, "b"] }, setId(1), "c", 1, "not found"],
    ["a match missing an opponent", { match: 1, opponents: [undefined, "b"] }, setId(1), "b", 1, "not ready"],
    ["a locked match", { match: 1, locked: true }, setId(1), "a", 1, "locked"],
    ["NaN", { match: 1 }, setId(1), "a", NaN, "finite"],
    ["Infinity", { match: 1 }, setId(1), "a", Infinity, "finite"],
    ["FF", { match: 1 }, setId(1), "a", "FF" as unknown as number, "finite"]
  ])("rejects %s", (_, spec, id, opponentId, score, reason) => {
    const p = phase(["a", "b", "c"], [spec])
    expect(() => p.score(id, opponentId, score)).toThrow(reason)
    expect(p.progressed).toEqual([])
  })
})
