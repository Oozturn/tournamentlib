import { DuelPhase, DuelSettings, Match, PhaseBracket, SetId } from "../src"
import { F, L, W } from "./helpers.mutation"

const base: DuelSettings = {
  type: "duel",
  invertedScoring: false,
  enableExtendedFinals: false,
  allMatchesSameSetsNumber: true,
  nbMatchSets: [1],
  elimination: "single",
  matchWinRule: "bestOfN"
}
const D = { elimination: "double" } as const
const X = { enableExtendedFinals: true } as const

function ids(n: number): string[] {
  return Array.from({ length: n }, (_, i) => `${i + 1}`)
}

function duel(n: number, settings: Partial<DuelSettings> = {}): DuelPhase {
  const phase = new DuelPhase(F)
  phase.init(ids(n), { ...base, ...settings })
  return phase
}

function setId(bracket: PhaseBracket, round: number, match: number, set = 1): SetId {
  return { phase: F, bracket, round, match, set }
}

/** One match as `bracket.round.match opponents xSets [scores of each set] C(omplete) L(ocked)`, the bye as WO. */
function line(m: Match): string {
  const opponents = m.opponents.map((o) => (o === undefined ? "-" : o.id === "" ? "WO" : o.id)).join(" ")
  const sets = m.sets
    .map((s) =>
      Object.entries(s.scores)
        .map(([id, score]) => `${id}:${score}`)
        .join(",")
    )
    .join("|")
  return `${m.id.bracket}.${m.id.round}.${m.id.match} ${opponents} x${m.sets.length} [${sets}]${m.complete ? " C" : ""}${m.locked ? " L" : ""}`
}

function dump(phase: DuelPhase): string[] {
  return phase.getMatches({}).map(line)
}

function matchLine(phase: DuelPhase, bracket: PhaseBracket, round: number, match: number): string {
  return line(phase.getMatch({ phase: F, bracket, round, match })!)
}

/** Each result as `rank id( FF): stats`, with the ratio rounded to 4 decimals. */
function results(phase: DuelPhase): string[] {
  return phase.getResult().map(
    (r) =>
      `${r.rank} ${r.opponentId}${r.forfeit ? " FF" : ""}: ` +
      Object.values(r.stats)
        .map((v) => (Number.isInteger(v) ? v : +v.toFixed(4)))
        .join(" ")
  )
}

type Rule = "low" | "high" | "slot0" | "slot1"
const rules: Record<Rule, (a: string, b: string) => boolean> = {
  low: (a, b) => Number(a) < Number(b),
  high: (a, b) => Number(a) > Number(b),
  slot0: () => true,
  slot1: () => false
}

/** Plays up to `limit` ready matches in order, each set won 2-1 by the opponent the rule picks. */
function playAll(phase: DuelPhase, rule: Rule, limit = Infinity): void {
  for (let played = 0; played < limit; played++) {
    const next = phase
      .getMatches({})
      .find((m) => !m.complete && m.opponents.every((o) => o !== undefined && o.id !== ""))
    if (!next) return
    const [a, b] = next.opponents.map((o) => o!.id) as [string, string]
    const aWins = rules[rule](a, b)
    for (const set of next.sets) {
      if (phase.getMatch(next.id)!.complete) break
      phase.score(set.id, a, aWins ? 2 : 1)
      phase.score(set.id, b, aWins ? 1 : 2)
    }
  }
}

/** Scores a set: `scores` maps opponent ids to their score, in the order they are written. */
function score(phase: DuelPhase, id: SetId, scores: Record<string, number>): void {
  Object.entries(scores).forEach(([opponentId, value]) => phase.score(id, opponentId, value))
}

const INITS: [number, Partial<DuelSettings>, string[]][] = [
  [
    4,
    { elimination: "double", enableExtendedFinals: true, allMatchesSameSetsNumber: false, nbLBMatchSets: [3, 4] },
    [
      "1.1.1 1 4 x1 []",
      "1.1.2 2 3 x1 []",
      "1.2.1 - - x1 []",
      "2.1.1 - - x1 []",
      "2.2.1 - - x1 []",
      "2.3.1 - - x4 [|||]",
      "2.4.1 - - x4 [|||]"
    ]
  ],
  [2, {}, ["1.1.1 1 2 x1 []"]],
  [3, {}, ["1.1.1 1 WO x1 [] C", "1.1.2 2 3 x1 []", "1.2.1 1 - x1 []"]],
  [
    5,
    {},
    [
      "1.1.1 1 WO x1 [] C",
      "1.1.2 4 5 x1 []",
      "1.1.3 2 WO x1 [] C",
      "1.1.4 3 WO x1 [] C",
      "1.2.1 1 - x1 []",
      "1.2.2 2 3 x1 []",
      "1.3.1 - - x1 []"
    ]
  ],
  [4, { enableExtendedFinals: true }, ["1.1.1 1 4 x1 []", "1.1.2 2 3 x1 []", "1.2.1 - - x1 []", "2.1.1 - - x1 []"]],
  [
    6,
    { elimination: "double" },
    [
      "1.1.1 1 WO x1 [] C",
      "1.1.2 4 5 x1 []",
      "1.1.3 2 WO x1 [] C",
      "1.1.4 3 6 x1 []",
      "1.2.1 1 - x1 []",
      "1.2.2 2 - x1 []",
      "1.3.1 - - x1 []",
      "2.1.1 - WO x1 []",
      "2.1.2 - WO x1 []",
      "2.2.1 - - x1 []",
      "2.2.2 - - x1 []",
      "2.3.1 - - x1 []",
      "2.4.1 - - x1 []",
      "2.5.1 - - x1 []"
    ]
  ],
  [
    7,
    { elimination: "double", enableExtendedFinals: true },
    [
      "1.1.1 1 WO x1 [] C",
      "1.1.2 4 5 x1 []",
      "1.1.3 2 7 x1 []",
      "1.1.4 3 6 x1 []",
      "1.2.1 1 - x1 []",
      "1.2.2 - - x1 []",
      "1.3.1 - - x1 []",
      "2.1.1 - WO x1 []",
      "2.1.2 - - x1 []",
      "2.2.1 - - x1 []",
      "2.2.2 - - x1 []",
      "2.3.1 - - x1 []",
      "2.4.1 - - x1 []",
      "2.5.1 - - x1 []",
      "2.6.1 - - x1 []"
    ]
  ],
  [
    8,
    { allMatchesSameSetsNumber: false, nbMatchSets: [2, 3] },
    [
      "1.1.1 1 8 x1 []",
      "1.1.2 4 5 x1 []",
      "1.1.3 2 7 x1 []",
      "1.1.4 3 6 x1 []",
      "1.2.1 - - x2 [|]",
      "1.2.2 - - x2 [|]",
      "1.3.1 - - x3 [||]"
    ]
  ],
  [
    8,
    { nbMatchSets: [2, 3] },
    [
      "1.1.1 1 8 x2 [|]",
      "1.1.2 4 5 x2 [|]",
      "1.1.3 2 7 x2 [|]",
      "1.1.4 3 6 x2 [|]",
      "1.2.1 - - x2 [|]",
      "1.2.2 - - x2 [|]",
      "1.3.1 - - x2 [|]"
    ]
  ],
  [
    4,
    {
      elimination: "double",
      enableExtendedFinals: true,
      allMatchesSameSetsNumber: false,
      nbMatchSets: [2, 3],
      nbLBMatchSets: [2, 3, 4, 5]
    },
    [
      "1.1.1 1 4 x2 [|]",
      "1.1.2 2 3 x2 [|]",
      "1.2.1 - - x3 [||]",
      "2.1.1 - - x2 [|]",
      "2.2.1 - - x3 [||]",
      "2.3.1 - - x5 [||||]",
      "2.4.1 - - x5 [||||]"
    ]
  ],
  [
    4,
    { elimination: "double", enableExtendedFinals: true, nbMatchSets: [2, 3], nbLBMatchSets: [2, 3, 4, 5] },
    [
      "1.1.1 1 4 x2 [|]",
      "1.1.2 2 3 x2 [|]",
      "1.2.1 - - x2 [|]",
      "2.1.1 - - x2 [|]",
      "2.2.1 - - x2 [|]",
      "2.3.1 - - x5 [||||]",
      "2.4.1 - - x5 [||||]"
    ]
  ],
  [
    4,
    { elimination: "double", enableExtendedFinals: true, allMatchesSameSetsNumber: false },
    [
      "1.1.1 1 4 x1 []",
      "1.1.2 2 3 x1 []",
      "1.2.1 - - x1 []",
      "2.1.1 - - x1 []",
      "2.2.1 - - x1 []",
      "2.3.1 - - x1 []",
      "2.4.1 - - x1 []"
    ]
  ]
]

const PLAYS: [number, Partial<DuelSettings>, Rule, string[], string[]][] = [
  [
    16,
    { elimination: "double", downmix: false },
    "high",
    [
      "1.1.1 1 16 x1 [1:1,16:2] C L",
      "1.1.2 8 9 x1 [8:1,9:2] C L",
      "1.1.3 4 13 x1 [4:1,13:2] C L",
      "1.1.4 5 12 x1 [5:1,12:2] C L",
      "1.1.5 2 15 x1 [2:1,15:2] C L",
      "1.1.6 7 10 x1 [7:1,10:2] C L",
      "1.1.7 3 14 x1 [3:1,14:2] C L",
      "1.1.8 6 11 x1 [6:1,11:2] C L",
      "1.2.1 16 9 x1 [9:1,16:2] C L",
      "1.2.2 13 12 x1 [12:1,13:2] C L",
      "1.2.3 15 10 x1 [10:1,15:2] C L",
      "1.2.4 14 11 x1 [11:1,14:2] C L",
      "1.3.1 16 13 x1 [13:1,16:2] C L",
      "1.3.2 15 14 x1 [14:1,15:2] C L",
      "1.4.1 16 15 x1 [15:1,16:2] C L",
      "2.1.1 8 1 x1 [1:1,8:2] C L",
      "2.1.2 5 4 x1 [4:1,5:2] C L",
      "2.1.3 7 2 x1 [2:1,7:2] C L",
      "2.1.4 6 3 x1 [3:1,6:2] C L",
      "2.2.1 9 8 x1 [8:1,9:2] C L",
      "2.2.2 5 12 x1 [5:1,12:2] C L",
      "2.2.3 10 7 x1 [7:1,10:2] C L",
      "2.2.4 6 11 x1 [6:1,11:2] C L",
      "2.3.1 9 12 x1 [9:1,12:2] C L",
      "2.3.2 10 11 x1 [10:1,11:2] C L",
      "2.4.1 13 12 x1 [12:1,13:2] C L",
      "2.4.2 14 11 x1 [11:1,14:2] C L",
      "2.5.1 13 14 x1 [13:1,14:2] C L",
      "2.6.1 15 14 x1 [14:1,15:2] C L",
      "2.7.1 16 15 x1 [15:1,16:2] C"
    ],
    [
      "1 16: 5 0 5 0 0 5 5 0 0 10 5 0.1667",
      "2 14: 6 0 4 2 0 6 4 2 0 10 8 0.0556",
      "2 15: 6 0 4 2 0 6 4 2 0 10 8 0.0556",
      "4 11: 5 0 3 2 0 5 3 2 0 8 7 0.0333",
      "4 12: 5 0 3 2 0 5 3 2 0 8 7 0.0333",
      "4 13: 5 0 3 2 0 5 3 2 0 8 7 0.0333",
      "7 9: 4 0 2 2 0 4 2 2 0 6 6 0",
      "7 10: 4 0 2 2 0 4 2 2 0 6 6 0",
      "9 5: 3 0 1 2 0 3 1 2 0 4 5 -0.0556",
      "9 6: 3 0 1 2 0 3 1 2 0 4 5 -0.0556",
      "9 7: 3 0 1 2 0 3 1 2 0 4 5 -0.0556",
      "9 8: 3 0 1 2 0 3 1 2 0 4 5 -0.0556",
      "13 1: 2 0 0 2 0 2 0 2 0 2 4 -0.1667",
      "13 2: 2 0 0 2 0 2 0 2 0 2 4 -0.1667",
      "13 3: 2 0 0 2 0 2 0 2 0 2 4 -0.1667",
      "13 4: 2 0 0 2 0 2 0 2 0 2 4 -0.1667"
    ]
  ],
  [
    8,
    { elimination: "double", enableExtendedFinals: true },
    "low",
    [
      "1.1.1 1 8 x1 [1:2,8:1] C L",
      "1.1.2 4 5 x1 [4:2,5:1] C L",
      "1.1.3 2 7 x1 [2:2,7:1] C L",
      "1.1.4 3 6 x1 [3:2,6:1] C L",
      "1.2.1 1 4 x1 [1:2,4:1] C L",
      "1.2.2 2 3 x1 [2:2,3:1] C L",
      "1.3.1 1 2 x1 [1:2,2:1] C L",
      "2.1.1 5 8 x1 [5:2,8:1] C L",
      "2.1.2 6 7 x1 [6:2,7:1] C L",
      "2.2.1 4 5 x1 [4:2,5:1] C L",
      "2.2.2 3 6 x1 [3:2,6:1] C L",
      "2.3.1 4 3 x1 [3:2,4:1] C L",
      "2.4.1 2 3 x1 [2:2,3:1] C L",
      "2.5.1 1 2 x1 [1:2,2:1] C",
      "2.6.1 - - x1 [] C"
    ],
    [
      "1 1: 4 0 4 0 0 4 4 0 0 8 4 0.1667",
      "2 2: 5 0 3 2 0 5 3 2 0 8 7 0.0333",
      "2 3: 5 0 3 2 0 5 3 2 0 8 7 0.0333",
      "4 4: 4 0 2 2 0 4 2 2 0 6 6 0",
      "5 5: 3 0 1 2 0 3 1 2 0 4 5 -0.0556",
      "5 6: 3 0 1 2 0 3 1 2 0 4 5 -0.0556",
      "7 7: 2 0 0 2 0 2 0 2 0 2 4 -0.1667",
      "7 8: 2 0 0 2 0 2 0 2 0 2 4 -0.1667"
    ]
  ],
  [
    8,
    { elimination: "double", enableExtendedFinals: true },
    "slot1",
    [
      "1.1.1 1 8 x1 [1:1,8:2] C L",
      "1.1.2 4 5 x1 [4:1,5:2] C L",
      "1.1.3 2 7 x1 [2:1,7:2] C L",
      "1.1.4 3 6 x1 [3:1,6:2] C L",
      "1.2.1 8 5 x1 [5:2,8:1] C L",
      "1.2.2 7 6 x1 [6:2,7:1] C L",
      "1.3.1 5 6 x1 [5:1,6:2] C L",
      "2.1.1 4 1 x1 [1:2,4:1] C L",
      "2.1.2 3 2 x1 [2:2,3:1] C L",
      "2.2.1 8 1 x1 [1:2,8:1] C L",
      "2.2.2 7 2 x1 [2:2,7:1] C L",
      "2.3.1 1 2 x1 [1:1,2:2] C L",
      "2.4.1 5 2 x1 [2:2,5:1] C L",
      "2.5.1 6 2 x1 [2:2,6:1] C L",
      "2.6.1 6 2 x1 [2:2,6:1] C"
    ],
    [
      "1 2: 7 0 6 1 0 7 6 1 0 13 8 0.119",
      "2 6: 5 0 3 2 0 5 3 2 0 8 7 0.0333",
      "3 1: 4 0 2 2 0 4 2 2 0 6 6 0",
      "3 5: 4 0 2 2 0 4 2 2 0 6 6 0",
      "5 7: 3 0 1 2 0 3 1 2 0 4 5 -0.0556",
      "5 8: 3 0 1 2 0 3 1 2 0 4 5 -0.0556",
      "7 3: 2 0 0 2 0 2 0 2 0 2 4 -0.1667",
      "7 4: 2 0 0 2 0 2 0 2 0 2 4 -0.1667"
    ]
  ],
  [
    8,
    { elimination: "double" },
    "high",
    [
      "1.1.1 1 8 x1 [1:1,8:2] C L",
      "1.1.2 4 5 x1 [4:1,5:2] C L",
      "1.1.3 2 7 x1 [2:1,7:2] C L",
      "1.1.4 3 6 x1 [3:1,6:2] C L",
      "1.2.1 8 5 x1 [5:1,8:2] C L",
      "1.2.2 7 6 x1 [6:1,7:2] C L",
      "1.3.1 8 7 x1 [7:1,8:2] C L",
      "2.1.1 4 1 x1 [1:1,4:2] C L",
      "2.1.2 3 2 x1 [2:1,3:2] C L",
      "2.2.1 5 4 x1 [4:1,5:2] C L",
      "2.2.2 6 3 x1 [3:1,6:2] C L",
      "2.3.1 5 6 x1 [5:1,6:2] C L",
      "2.4.1 7 6 x1 [6:1,7:2] C L",
      "2.5.1 8 7 x1 [7:1,8:2] C"
    ],
    [
      "1 8: 4 0 4 0 0 4 4 0 0 8 4 0.1667",
      "2 6: 5 0 3 2 0 5 3 2 0 8 7 0.0333",
      "2 7: 5 0 3 2 0 5 3 2 0 8 7 0.0333",
      "4 5: 4 0 2 2 0 4 2 2 0 6 6 0",
      "5 3: 3 0 1 2 0 3 1 2 0 4 5 -0.0556",
      "5 4: 3 0 1 2 0 3 1 2 0 4 5 -0.0556",
      "7 1: 2 0 0 2 0 2 0 2 0 2 4 -0.1667",
      "7 2: 2 0 0 2 0 2 0 2 0 2 4 -0.1667"
    ]
  ],
  [
    8,
    { elimination: "double", downmix: false },
    "high",
    [
      "1.1.1 1 8 x1 [1:1,8:2] C L",
      "1.1.2 4 5 x1 [4:1,5:2] C L",
      "1.1.3 2 7 x1 [2:1,7:2] C L",
      "1.1.4 3 6 x1 [3:1,6:2] C L",
      "1.2.1 8 5 x1 [5:1,8:2] C L",
      "1.2.2 7 6 x1 [6:1,7:2] C L",
      "1.3.1 8 7 x1 [7:1,8:2] C L",
      "2.1.1 4 1 x1 [1:1,4:2] C L",
      "2.1.2 3 2 x1 [2:1,3:2] C L",
      "2.2.1 5 4 x1 [4:1,5:2] C L",
      "2.2.2 3 6 x1 [3:1,6:2] C L",
      "2.3.1 5 6 x1 [5:1,6:2] C L",
      "2.4.1 7 6 x1 [6:1,7:2] C L",
      "2.5.1 8 7 x1 [7:1,8:2] C"
    ],
    [
      "1 8: 4 0 4 0 0 4 4 0 0 8 4 0.1667",
      "2 6: 5 0 3 2 0 5 3 2 0 8 7 0.0333",
      "2 7: 5 0 3 2 0 5 3 2 0 8 7 0.0333",
      "4 5: 4 0 2 2 0 4 2 2 0 6 6 0",
      "5 3: 3 0 1 2 0 3 1 2 0 4 5 -0.0556",
      "5 4: 3 0 1 2 0 3 1 2 0 4 5 -0.0556",
      "7 1: 2 0 0 2 0 2 0 2 0 2 4 -0.1667",
      "7 2: 2 0 0 2 0 2 0 2 0 2 4 -0.1667"
    ]
  ],
  [
    8,
    { elimination: "double", downmix: false },
    "low",
    [
      "1.1.1 1 8 x1 [1:2,8:1] C L",
      "1.1.2 4 5 x1 [4:2,5:1] C L",
      "1.1.3 2 7 x1 [2:2,7:1] C L",
      "1.1.4 3 6 x1 [3:2,6:1] C L",
      "1.2.1 1 4 x1 [1:2,4:1] C L",
      "1.2.2 2 3 x1 [2:2,3:1] C L",
      "1.3.1 1 2 x1 [1:2,2:1] C L",
      "2.1.1 5 8 x1 [5:2,8:1] C L",
      "2.1.2 6 7 x1 [6:2,7:1] C L",
      "2.2.1 4 5 x1 [4:2,5:1] C L",
      "2.2.2 6 3 x1 [3:2,6:1] C L",
      "2.3.1 4 3 x1 [3:2,4:1] C L",
      "2.4.1 2 3 x1 [2:2,3:1] C L",
      "2.5.1 1 2 x1 [1:2,2:1] C"
    ],
    [
      "1 1: 4 0 4 0 0 4 4 0 0 8 4 0.1667",
      "2 2: 5 0 3 2 0 5 3 2 0 8 7 0.0333",
      "2 3: 5 0 3 2 0 5 3 2 0 8 7 0.0333",
      "4 4: 4 0 2 2 0 4 2 2 0 6 6 0",
      "5 5: 3 0 1 2 0 3 1 2 0 4 5 -0.0556",
      "5 6: 3 0 1 2 0 3 1 2 0 4 5 -0.0556",
      "7 7: 2 0 0 2 0 2 0 2 0 2 4 -0.1667",
      "7 8: 2 0 0 2 0 2 0 2 0 2 4 -0.1667"
    ]
  ],
  [
    16,
    { elimination: "double", enableExtendedFinals: true },
    "high",
    [
      "1.1.1 1 16 x1 [1:1,16:2] C L",
      "1.1.2 8 9 x1 [8:1,9:2] C L",
      "1.1.3 4 13 x1 [4:1,13:2] C L",
      "1.1.4 5 12 x1 [5:1,12:2] C L",
      "1.1.5 2 15 x1 [2:1,15:2] C L",
      "1.1.6 7 10 x1 [7:1,10:2] C L",
      "1.1.7 3 14 x1 [3:1,14:2] C L",
      "1.1.8 6 11 x1 [6:1,11:2] C L",
      "1.2.1 16 9 x1 [9:1,16:2] C L",
      "1.2.2 13 12 x1 [12:1,13:2] C L",
      "1.2.3 15 10 x1 [10:1,15:2] C L",
      "1.2.4 14 11 x1 [11:1,14:2] C L",
      "1.3.1 16 13 x1 [13:1,16:2] C L",
      "1.3.2 15 14 x1 [14:1,15:2] C L",
      "1.4.1 16 15 x1 [15:1,16:2] C L",
      "2.1.1 8 1 x1 [1:1,8:2] C L",
      "2.1.2 5 4 x1 [4:1,5:2] C L",
      "2.1.3 7 2 x1 [2:1,7:2] C L",
      "2.1.4 6 3 x1 [3:1,6:2] C L",
      "2.2.1 12 8 x1 [8:1,12:2] C L",
      "2.2.2 9 5 x1 [5:1,9:2] C L",
      "2.2.3 11 7 x1 [7:1,11:2] C L",
      "2.2.4 10 6 x1 [6:1,10:2] C L",
      "2.3.1 12 9 x1 [9:1,12:2] C L",
      "2.3.2 11 10 x1 [10:1,11:2] C L",
      "2.4.1 14 12 x1 [12:1,14:2] C L",
      "2.4.2 13 11 x1 [11:1,13:2] C L",
      "2.5.1 14 13 x1 [13:1,14:2] C L",
      "2.6.1 15 14 x1 [14:1,15:2] C L",
      "2.7.1 16 15 x1 [15:1,16:2] C",
      "2.8.1 - - x1 [] C"
    ],
    [
      "1 16: 5 0 5 0 0 5 5 0 0 10 5 0.1667",
      "2 14: 6 0 4 2 0 6 4 2 0 10 8 0.0556",
      "2 15: 6 0 4 2 0 6 4 2 0 10 8 0.0556",
      "4 11: 5 0 3 2 0 5 3 2 0 8 7 0.0333",
      "4 12: 5 0 3 2 0 5 3 2 0 8 7 0.0333",
      "4 13: 5 0 3 2 0 5 3 2 0 8 7 0.0333",
      "7 9: 4 0 2 2 0 4 2 2 0 6 6 0",
      "7 10: 4 0 2 2 0 4 2 2 0 6 6 0",
      "9 5: 3 0 1 2 0 3 1 2 0 4 5 -0.0556",
      "9 6: 3 0 1 2 0 3 1 2 0 4 5 -0.0556",
      "9 7: 3 0 1 2 0 3 1 2 0 4 5 -0.0556",
      "9 8: 3 0 1 2 0 3 1 2 0 4 5 -0.0556",
      "13 1: 2 0 0 2 0 2 0 2 0 2 4 -0.1667",
      "13 2: 2 0 0 2 0 2 0 2 0 2 4 -0.1667",
      "13 3: 2 0 0 2 0 2 0 2 0 2 4 -0.1667",
      "13 4: 2 0 0 2 0 2 0 2 0 2 4 -0.1667"
    ]
  ],
  [
    16,
    { elimination: "double", enableExtendedFinals: true },
    "slot1",
    [
      "1.1.1 1 16 x1 [1:1,16:2] C L",
      "1.1.2 8 9 x1 [8:1,9:2] C L",
      "1.1.3 4 13 x1 [4:1,13:2] C L",
      "1.1.4 5 12 x1 [5:1,12:2] C L",
      "1.1.5 2 15 x1 [2:1,15:2] C L",
      "1.1.6 7 10 x1 [7:1,10:2] C L",
      "1.1.7 3 14 x1 [3:1,14:2] C L",
      "1.1.8 6 11 x1 [6:1,11:2] C L",
      "1.2.1 16 9 x1 [9:2,16:1] C L",
      "1.2.2 13 12 x1 [12:2,13:1] C L",
      "1.2.3 15 10 x1 [10:2,15:1] C L",
      "1.2.4 14 11 x1 [11:2,14:1] C L",
      "1.3.1 9 12 x1 [9:1,12:2] C L",
      "1.3.2 10 11 x1 [10:1,11:2] C L",
      "1.4.1 12 11 x1 [11:2,12:1] C L",
      "2.1.1 8 1 x1 [1:2,8:1] C L",
      "2.1.2 5 4 x1 [4:2,5:1] C L",
      "2.1.3 7 2 x1 [2:2,7:1] C L",
      "2.1.4 6 3 x1 [3:2,6:1] C L",
      "2.2.1 13 1 x1 [1:2,13:1] C L",
      "2.2.2 16 4 x1 [4:2,16:1] C L",
      "2.2.3 14 2 x1 [2:2,14:1] C L",
      "2.2.4 15 3 x1 [3:2,15:1] C L",
      "2.3.1 1 4 x1 [1:1,4:2] C L",
      "2.3.2 2 3 x1 [2:1,3:2] C L",
      "2.4.1 10 4 x1 [4:2,10:1] C L",
      "2.4.2 9 3 x1 [3:2,9:1] C L",
      "2.5.1 4 3 x1 [3:2,4:1] C L",
      "2.6.1 12 3 x1 [3:2,12:1] C L",
      "2.7.1 11 3 x1 [3:2,11:1] C L",
      "2.8.1 11 3 x1 [3:2,11:1] C"
    ],
    [
      "1 3: 9 0 8 1 0 9 8 1 0 17 10 0.1296",
      "2 4: 6 0 4 2 0 6 4 2 0 10 8 0.0556",
      "2 11: 6 0 4 2 0 6 4 2 0 10 8 0.0556",
      "4 12: 5 0 3 2 0 5 3 2 0 8 7 0.0333",
      "5 1: 4 0 2 2 0 4 2 2 0 6 6 0",
      "5 2: 4 0 2 2 0 4 2 2 0 6 6 0",
      "5 9: 4 0 2 2 0 4 2 2 0 6 6 0",
      "5 10: 4 0 2 2 0 4 2 2 0 6 6 0",
      "9 13: 3 0 1 2 0 3 1 2 0 4 5 -0.0556",
      "9 14: 3 0 1 2 0 3 1 2 0 4 5 -0.0556",
      "9 15: 3 0 1 2 0 3 1 2 0 4 5 -0.0556",
      "9 16: 3 0 1 2 0 3 1 2 0 4 5 -0.0556",
      "13 5: 2 0 0 2 0 2 0 2 0 2 4 -0.1667",
      "13 6: 2 0 0 2 0 2 0 2 0 2 4 -0.1667",
      "13 7: 2 0 0 2 0 2 0 2 0 2 4 -0.1667",
      "13 8: 2 0 0 2 0 2 0 2 0 2 4 -0.1667"
    ]
  ],
  [
    4,
    { elimination: "double", enableExtendedFinals: true, downmix: true },
    "slot1",
    [
      "1.1.1 1 4 x1 [1:1,4:2] C L",
      "1.1.2 2 3 x1 [2:1,3:2] C L",
      "1.2.1 4 3 x1 [3:2,4:1] C L",
      "2.1.1 2 1 x1 [1:2,2:1] C L",
      "2.2.1 4 1 x1 [1:2,4:1] C L",
      "2.3.1 3 1 x1 [1:2,3:1] C L",
      "2.4.1 3 1 x1 [1:2,3:1] C"
    ],
    [
      "1 1: 5 0 4 1 0 5 4 1 0 9 6 0.1",
      "2 3: 4 0 2 2 0 4 2 2 0 6 6 0",
      "3 4: 3 0 1 2 0 3 1 2 0 4 5 -0.0556",
      "4 2: 2 0 0 2 0 2 0 2 0 2 4 -0.1667"
    ]
  ],
  [
    6,
    { elimination: "double" },
    "low",
    [
      "1.1.1 1 WO x1 [] C L",
      "1.1.2 4 5 x1 [4:2,5:1] C L",
      "1.1.3 2 WO x1 [] C L",
      "1.1.4 3 6 x1 [3:2,6:1] C L",
      "1.2.1 1 4 x1 [1:2,4:1] C L",
      "1.2.2 2 3 x1 [2:2,3:1] C L",
      "1.3.1 1 2 x1 [1:2,2:1] C L",
      "2.1.1 5 WO x1 [] C L",
      "2.1.2 6 WO x1 [] C L",
      "2.2.1 4 5 x1 [4:2,5:1] C L",
      "2.2.2 3 6 x1 [3:2,6:1] C L",
      "2.3.1 4 3 x1 [3:2,4:1] C L",
      "2.4.1 2 3 x1 [2:2,3:1] C L",
      "2.5.1 1 2 x1 [1:2,2:1] C"
    ],
    [
      "1 1: 3 0 3 0 0 3 3 0 0 6 3 0.1667",
      "2 3: 5 0 3 2 0 5 3 2 0 8 7 0.0333",
      "3 2: 4 0 2 2 0 4 2 2 0 6 6 0",
      "3 4: 4 0 2 2 0 4 2 2 0 6 6 0",
      "5 5: 2 0 0 2 0 2 0 2 0 2 4 -0.1667",
      "5 6: 2 0 0 2 0 2 0 2 0 2 4 -0.1667"
    ]
  ],
  [
    7,
    { elimination: "double", enableExtendedFinals: true },
    "high",
    [
      "1.1.1 1 WO x1 [] C L",
      "1.1.2 4 5 x1 [4:1,5:2] C L",
      "1.1.3 2 7 x1 [2:1,7:2] C L",
      "1.1.4 3 6 x1 [3:1,6:2] C L",
      "1.2.1 1 5 x1 [1:1,5:2] C L",
      "1.2.2 7 6 x1 [6:1,7:2] C L",
      "1.3.1 5 7 x1 [5:1,7:2] C L",
      "2.1.1 4 WO x1 [] C L",
      "2.1.2 3 2 x1 [2:1,3:2] C L",
      "2.2.1 1 4 x1 [1:1,4:2] C L",
      "2.2.2 6 3 x1 [3:1,6:2] C L",
      "2.3.1 4 6 x1 [4:1,6:2] C L",
      "2.4.1 5 6 x1 [5:1,6:2] C L",
      "2.5.1 7 6 x1 [6:1,7:2] C",
      "2.6.1 - - x1 [] C"
    ],
    [
      "1 7: 4 0 4 0 0 4 4 0 0 8 4 0.1667",
      "2 6: 6 0 4 2 0 6 4 2 0 10 8 0.0556",
      "3 5: 4 0 2 2 0 4 2 2 0 6 6 0",
      "4 3: 3 0 1 2 0 3 1 2 0 4 5 -0.0556",
      "4 4: 3 0 1 2 0 3 1 2 0 4 5 -0.0556",
      "6 1: 2 0 0 2 0 2 0 2 0 2 4 -0.1667",
      "6 2: 2 0 0 2 0 2 0 2 0 2 4 -0.1667"
    ]
  ],
  [
    4,
    { enableExtendedFinals: true },
    "slot1",
    [
      "1.1.1 1 4 x1 [1:1,4:2] C L",
      "1.1.2 2 3 x1 [2:1,3:2] C L",
      "1.2.1 4 3 x1 [3:2,4:1] C",
      "2.1.1 1 2 x1 [1:1,2:2] C"
    ],
    [
      "1 3: 2 0 2 0 0 2 2 0 0 4 2 0.1667",
      "2 2: 2 0 1 1 0 2 1 1 0 3 3 0",
      "2 4: 2 0 1 1 0 2 1 1 0 3 3 0",
      "4 1: 2 0 0 2 0 2 0 2 0 2 4 -0.1667"
    ]
  ],
  [
    5,
    { enableExtendedFinals: true },
    "high",
    [
      "1.1.1 1 WO x1 [] C L",
      "1.1.2 4 5 x1 [4:1,5:2] C L",
      "1.1.3 2 WO x1 [] C L",
      "1.1.4 3 WO x1 [] C L",
      "1.2.1 1 5 x1 [1:1,5:2] C L",
      "1.2.2 2 3 x1 [2:1,3:2] C L",
      "1.3.1 5 3 x1 [3:1,5:2] C",
      "2.1.1 1 2 x1 [1:1,2:2] C"
    ],
    [
      "1 5: 3 0 3 0 0 3 3 0 0 6 3 0.1667",
      "2 2: 2 0 1 1 0 2 1 1 0 3 3 0",
      "2 3: 2 0 1 1 0 2 1 1 0 3 3 0",
      "4 1: 2 0 0 2 0 2 0 2 0 2 4 -0.1667",
      "5 4: 1 0 0 1 0 1 0 1 0 1 2 -0.1667"
    ]
  ],
  [
    3,
    {},
    "low",
    ["1.1.1 1 WO x1 [] C L", "1.1.2 2 3 x1 [2:2,3:1] C L", "1.2.1 1 2 x1 [1:2,2:1] C"],
    ["1 1: 1 0 1 0 0 1 1 0 0 2 1 0.1667", "2 2: 2 0 1 1 0 2 1 1 0 3 3 0", "3 3: 1 0 0 1 0 1 0 1 0 1 2 -0.1667"]
  ]
]

const PARTIALS: [number, Partial<DuelSettings>, Rule, number, string[], string[]][] = [
  [
    8,
    { elimination: "double", enableExtendedFinals: true },
    "low",
    0,
    [
      "1.1.1 1 8 x1 []",
      "1.1.2 4 5 x1 []",
      "1.1.3 2 7 x1 []",
      "1.1.4 3 6 x1 []",
      "1.2.1 - - x1 []",
      "1.2.2 - - x1 []",
      "1.3.1 - - x1 []",
      "2.1.1 - - x1 []",
      "2.1.2 - - x1 []",
      "2.2.1 - - x1 []",
      "2.2.2 - - x1 []",
      "2.3.1 - - x1 []",
      "2.4.1 - - x1 []",
      "2.5.1 - - x1 []",
      "2.6.1 - - x1 []"
    ],
    [
      "1 1: 0 5 0 0 0 0 0 0 0 0 0 0",
      "1 2: 0 5 0 0 0 0 0 0 0 0 0 0",
      "1 3: 0 5 0 0 0 0 0 0 0 0 0 0",
      "1 4: 0 5 0 0 0 0 0 0 0 0 0 0",
      "1 5: 0 5 0 0 0 0 0 0 0 0 0 0",
      "1 6: 0 5 0 0 0 0 0 0 0 0 0 0",
      "1 7: 0 5 0 0 0 0 0 0 0 0 0 0",
      "1 8: 0 5 0 0 0 0 0 0 0 0 0 0"
    ]
  ],
  [
    8,
    { elimination: "double", enableExtendedFinals: true },
    "low",
    6,
    [
      "1.1.1 1 8 x1 [1:2,8:1] C L",
      "1.1.2 4 5 x1 [4:2,5:1] C L",
      "1.1.3 2 7 x1 [2:2,7:1] C L",
      "1.1.4 3 6 x1 [3:2,6:1] C L",
      "1.2.1 1 4 x1 [1:2,4:1] C",
      "1.2.2 2 3 x1 [2:2,3:1] C",
      "1.3.1 1 2 x1 []",
      "2.1.1 5 8 x1 []",
      "2.1.2 6 7 x1 []",
      "2.2.1 4 - x1 []",
      "2.2.2 3 - x1 []",
      "2.3.1 - - x1 []",
      "2.4.1 - - x1 []",
      "2.5.1 - - x1 []",
      "2.6.1 - - x1 []"
    ],
    [
      "1 1: 2 3 2 0 0 2 2 0 0 4 2 0.1667",
      "1 2: 2 3 2 0 0 2 2 0 0 4 2 0.1667",
      "3 3: 2 5 1 1 0 2 1 1 0 3 3 0",
      "3 4: 2 5 1 1 0 2 1 1 0 3 3 0",
      "5 5: 1 6 0 1 0 1 0 1 0 1 2 -0.1667",
      "5 6: 1 6 0 1 0 1 0 1 0 1 2 -0.1667",
      "5 7: 1 6 0 1 0 1 0 1 0 1 2 -0.1667",
      "5 8: 1 6 0 1 0 1 0 1 0 1 2 -0.1667"
    ]
  ],
  [
    8,
    { elimination: "double" },
    "high",
    9,
    [
      "1.1.1 1 8 x1 [1:1,8:2] C L",
      "1.1.2 4 5 x1 [4:1,5:2] C L",
      "1.1.3 2 7 x1 [2:1,7:2] C L",
      "1.1.4 3 6 x1 [3:1,6:2] C L",
      "1.2.1 8 5 x1 [5:1,8:2] C L",
      "1.2.2 7 6 x1 [6:1,7:2] C L",
      "1.3.1 8 7 x1 [7:1,8:2] C",
      "2.1.1 4 1 x1 [1:1,4:2] C",
      "2.1.2 3 2 x1 [2:1,3:2] C",
      "2.2.1 5 4 x1 []",
      "2.2.2 6 3 x1 []",
      "2.3.1 - - x1 []",
      "2.4.1 7 - x1 []",
      "2.5.1 8 - x1 []"
    ],
    [
      "1 8: 3 1 3 0 0 3 3 0 0 6 3 0.1667",
      "2 7: 3 2 2 1 0 3 2 1 0 5 4 0.0556",
      "3 3: 2 4 1 1 0 2 1 1 0 3 3 0",
      "3 4: 2 4 1 1 0 2 1 1 0 3 3 0",
      "3 5: 2 4 1 1 0 2 1 1 0 3 3 0",
      "3 6: 2 4 1 1 0 2 1 1 0 3 3 0",
      "7 1: 2 0 0 2 0 2 0 2 0 2 4 -0.1667",
      "7 2: 2 0 0 2 0 2 0 2 0 2 4 -0.1667"
    ]
  ],
  [
    8,
    { elimination: "double" },
    "high",
    12,
    [
      "1.1.1 1 8 x1 [1:1,8:2] C L",
      "1.1.2 4 5 x1 [4:1,5:2] C L",
      "1.1.3 2 7 x1 [2:1,7:2] C L",
      "1.1.4 3 6 x1 [3:1,6:2] C L",
      "1.2.1 8 5 x1 [5:1,8:2] C L",
      "1.2.2 7 6 x1 [6:1,7:2] C L",
      "1.3.1 8 7 x1 [7:1,8:2] C",
      "2.1.1 4 1 x1 [1:1,4:2] C L",
      "2.1.2 3 2 x1 [2:1,3:2] C L",
      "2.2.1 5 4 x1 [4:1,5:2] C L",
      "2.2.2 6 3 x1 [3:1,6:2] C L",
      "2.3.1 5 6 x1 [5:1,6:2] C",
      "2.4.1 7 6 x1 []",
      "2.5.1 8 - x1 []"
    ],
    [
      "1 8: 3 1 3 0 0 3 3 0 0 6 3 0.1667",
      "2 6: 4 2 3 1 0 4 3 1 0 7 5 0.0833",
      "3 7: 3 2 2 1 0 3 2 1 0 5 4 0.0556",
      "4 5: 4 0 2 2 0 4 2 2 0 6 6 0",
      "5 3: 3 0 1 2 0 3 1 2 0 4 5 -0.0556",
      "5 4: 3 0 1 2 0 3 1 2 0 4 5 -0.0556",
      "7 1: 2 0 0 2 0 2 0 2 0 2 4 -0.1667",
      "7 2: 2 0 0 2 0 2 0 2 0 2 4 -0.1667"
    ]
  ],
  [
    8,
    { elimination: "double", enableExtendedFinals: true },
    "slot1",
    13,
    [
      "1.1.1 1 8 x1 [1:1,8:2] C L",
      "1.1.2 4 5 x1 [4:1,5:2] C L",
      "1.1.3 2 7 x1 [2:1,7:2] C L",
      "1.1.4 3 6 x1 [3:1,6:2] C L",
      "1.2.1 8 5 x1 [5:2,8:1] C L",
      "1.2.2 7 6 x1 [6:2,7:1] C L",
      "1.3.1 5 6 x1 [5:1,6:2] C L",
      "2.1.1 4 1 x1 [1:2,4:1] C L",
      "2.1.2 3 2 x1 [2:2,3:1] C L",
      "2.2.1 8 1 x1 [1:2,8:1] C L",
      "2.2.2 7 2 x1 [2:2,7:1] C L",
      "2.3.1 1 2 x1 [1:1,2:2] C L",
      "2.4.1 5 2 x1 [2:2,5:1] C",
      "2.5.1 6 2 x1 []",
      "2.6.1 - - x1 []"
    ],
    [
      "1 2: 5 2 4 1 0 5 4 1 0 9 6 0.1",
      "2 6: 3 2 3 0 0 3 3 0 0 6 3 0.1667",
      "3 1: 4 0 2 2 0 4 2 2 0 6 6 0",
      "3 5: 4 0 2 2 0 4 2 2 0 6 6 0",
      "5 7: 3 0 1 2 0 3 1 2 0 4 5 -0.0556",
      "5 8: 3 0 1 2 0 3 1 2 0 4 5 -0.0556",
      "7 3: 2 0 0 2 0 2 0 2 0 2 4 -0.1667",
      "7 4: 2 0 0 2 0 2 0 2 0 2 4 -0.1667"
    ]
  ],
  [
    8,
    {},
    "low",
    4,
    [
      "1.1.1 1 8 x1 [1:2,8:1] C",
      "1.1.2 4 5 x1 [4:2,5:1] C",
      "1.1.3 2 7 x1 [2:2,7:1] C",
      "1.1.4 3 6 x1 [3:2,6:1] C",
      "1.2.1 1 4 x1 []",
      "1.2.2 2 3 x1 []",
      "1.3.1 - - x1 []"
    ],
    [
      "1 1: 1 2 1 0 0 1 1 0 0 2 1 0.1667",
      "1 2: 1 2 1 0 0 1 1 0 0 2 1 0.1667",
      "1 3: 1 2 1 0 0 1 1 0 0 2 1 0.1667",
      "1 4: 1 2 1 0 0 1 1 0 0 2 1 0.1667",
      "5 5: 1 0 0 1 0 1 0 1 0 1 2 -0.1667",
      "5 6: 1 0 0 1 0 1 0 1 0 1 2 -0.1667",
      "5 7: 1 0 0 1 0 1 0 1 0 1 2 -0.1667",
      "5 8: 1 0 0 1 0 1 0 1 0 1 2 -0.1667"
    ]
  ],
  [
    4,
    { enableExtendedFinals: true },
    "low",
    2,
    ["1.1.1 1 4 x1 [1:2,4:1] C", "1.1.2 2 3 x1 [2:2,3:1] C", "1.2.1 1 2 x1 []", "2.1.1 4 3 x1 []"],
    [
      "1 1: 1 1 1 0 0 1 1 0 0 2 1 0.1667",
      "1 2: 1 1 1 0 0 1 1 0 0 2 1 0.1667",
      "3 3: 1 1 0 1 0 1 0 1 0 1 2 -0.1667",
      "3 4: 1 1 0 1 0 1 0 1 0 1 2 -0.1667"
    ]
  ],
  [
    5,
    {},
    "low",
    0,
    [
      "1.1.1 1 WO x1 [] C",
      "1.1.2 4 5 x1 []",
      "1.1.3 2 WO x1 [] C",
      "1.1.4 3 WO x1 [] C",
      "1.2.1 1 - x1 []",
      "1.2.2 2 3 x1 []",
      "1.3.1 - - x1 []"
    ],
    [
      "1 1: 0 2 0 0 0 0 0 0 0 0 0 0",
      "1 2: 0 2 0 0 0 0 0 0 0 0 0 0",
      "1 3: 0 2 0 0 0 0 0 0 0 0 0 0",
      "4 4: 0 3 0 0 0 0 0 0 0 0 0 0",
      "4 5: 0 3 0 0 0 0 0 0 0 0 0 0"
    ]
  ]
]

describe("init", () => {
  test.each(INITS)("lays out %d opponents with %o", (n, settings, expected) => {
    expect(dump(duel(n, settings))).toEqual(expected)
  })

  test("copies nbLBMatchSets", () => {
    const nbLBMatchSets = [1, 3]
    const phase = duel(4, { ...D, nbLBMatchSets })
    expect(phase.settings.nbLBMatchSets).toEqual([1, 3])
    expect(phase.settings.nbLBMatchSets).not.toBe(nbLBMatchSets)
  })

  test("keeps nbLBMatchSets undefined", () => {
    expect(duel(4, D).settings.nbLBMatchSets).toBeUndefined()
  })

  test.each<[number, Partial<DuelSettings>]>([
    [2, {}],
    [3, {}],
    [4, D],
    [4, X],
    [4, { elimination: "single" }]
  ])("accepts %d opponents with %o", (n, settings) => {
    expect(() => duel(n, settings)).not.toThrow()
  })

  test.each<[number, Partial<DuelSettings>]>([
    [3, D],
    [3, X],
    [8, { elimination: "triple" as "single" }],
    [8, { nbMatchSets: [] }]
  ])("rejects %d opponents with %o", (n, settings) => {
    expect(() => duel(n, settings)).toThrow("validateSettings")
  })
})

describe("full plays", () => {
  test.each(PLAYS)("%d opponents with %o, %s wins", (n, settings, rule, expectedMatches, expectedResults) => {
    const phase = duel(n, settings)
    playAll(phase, rule)
    expect(dump(phase)).toEqual(expectedMatches)
    expect(results(phase)).toEqual(expectedResults)
  })

  test.each(PARTIALS)(
    "%d opponents with %o, %s wins %d matches",
    (n, settings, rule, limit, expectedMatches, expectedResults) => {
      const phase = duel(n, settings)
      playAll(phase, rule, limit)
      expect(dump(phase)).toEqual(expectedMatches)
      expect(results(phase)).toEqual(expectedResults)
    }
  )
})

describe("match completion and draws", () => {
  test("bestOfN over 3 sets completes once an opponent wins 2 sets", () => {
    const phase = duel(2, { nbMatchSets: [3] })
    score(phase, setId(W, 1, 1, 1), { "1": 2, "2": 1 })
    expect(matchLine(phase, W, 1, 1)).toBe("1.1.1 1 2 x3 [1:2,2:1||]")
    score(phase, setId(W, 1, 1, 2), { "1": 2, "2": 1 })
    expect(matchLine(phase, W, 1, 1)).toBe("1.1.1 1 2 x3 [1:2,2:1|1:2,2:1|] C")
  })

  test("bestOfN over 2 sets isn't complete after 1 won set", () => {
    const phase = duel(2, { nbMatchSets: [2] })
    score(phase, setId(W, 1, 1, 1), { "1": 2, "2": 1 })
    expect(matchLine(phase, W, 1, 1)).toBe("1.1.1 1 2 x2 [1:2,2:1|]")
  })

  test("bestOfN ignores a drawn set, and rejects a score that draws the match", () => {
    const phase = duel(2, { nbMatchSets: [3] })
    score(phase, setId(W, 1, 1, 1), { "1": 1, "2": 1 })
    score(phase, setId(W, 1, 1, 2), { "1": 2, "2": 1 })
    expect(matchLine(phase, W, 1, 1)).toBe("1.1.1 1 2 x3 [1:1,2:1|1:2,2:1|]")
    score(phase, setId(W, 1, 1, 3), { "1": 1 })
    expect(() => phase.score(setId(W, 1, 1, 3), "2", 2)).toThrow("draw")
    phase.score(setId(W, 1, 1, 3), "2", 0)
    expect(matchLine(phase, W, 1, 1)).toBe("1.1.1 1 2 x3 [1:1,2:1|1:2,2:1|1:1,2:0] C")
  })

  test("rejects a drawn single set", () => {
    const phase = duel(2)
    phase.score(setId(W, 1, 1), "1", 1)
    expect(() => phase.score(setId(W, 1, 1), "2", 1)).toThrow("draw")
  })

  test("sumOfSets sums the points, a drawn set included", () => {
    const phase = duel(4, { nbMatchSets: [2], matchWinRule: "sumOfSets" })
    score(phase, setId(W, 1, 1, 1), { "1": 3, "4": 1 })
    phase.score(setId(W, 1, 1, 2), "1", 0)
    expect(() => phase.score(setId(W, 1, 1, 2), "4", 2)).toThrow("draw")
    phase.score(setId(W, 1, 1, 2), "4", 3)
    expect(matchLine(phase, W, 2, 1)).toBe("1.2.1 4 - x2 [|]")
    score(phase, setId(W, 1, 2, 1), { "2": 2, "3": 2 })
    score(phase, setId(W, 1, 2, 2), { "2": 1, "3": 0 })
    expect(matchLine(phase, W, 2, 1)).toBe("1.2.1 4 2 x2 [|]")
  })

  test("sumOfSets doesn't complete early", () => {
    const phase = duel(2, { nbMatchSets: [3], matchWinRule: "sumOfSets" })
    score(phase, setId(W, 1, 1, 1), { "1": 9, "2": 0 })
    score(phase, setId(W, 1, 1, 2), { "1": 9, "2": 0 })
    expect(matchLine(phase, W, 1, 1)).toBe("1.1.1 1 2 x3 [1:9,2:0|1:9,2:0|]")
  })

  test("invertedScoring makes the lower score win, and swaps the points in the stats", () => {
    const phase = duel(4, { invertedScoring: true })
    score(phase, setId(W, 1, 1), { "1": 1, "4": 3 })
    expect(matchLine(phase, W, 2, 1)).toBe("1.2.1 1 - x1 []")
    expect(results(phase)).toEqual([
      "1 1: 1 1 1 0 0 1 1 0 0 3 1 0.25",
      "2 2: 0 2 0 0 0 0 0 0 0 0 0 0",
      "2 3: 0 2 0 0 0 0 0 0 0 0 0 0",
      "4 4: 1 0 0 1 0 1 0 1 0 1 3 -0.25"
    ])
  })

  test("invertedScoring with sumOfSets makes the lower total win", () => {
    const phase = duel(4, { invertedScoring: true, matchWinRule: "sumOfSets", nbMatchSets: [2] })
    score(phase, setId(W, 1, 1, 1), { "1": 5, "4": 1 })
    score(phase, setId(W, 1, 1, 2), { "1": 0, "4": 2 })
    expect(matchLine(phase, W, 2, 1)).toBe("1.2.1 4 - x2 [|]")
  })
})

describe("stats", () => {
  test("count a set once both opponents scored it, and a match once it is complete", () => {
    const phase = duel(2, { nbMatchSets: [3] })
    score(phase, setId(W, 1, 1, 1), { "1": 4, "2": 4 })
    phase.score(setId(W, 1, 1, 2), "1", 7)
    expect(results(phase)).toEqual(["1 1: 0 1 0 0 0 1 0 0 1 4 4 0", "1 2: 0 1 0 0 0 1 0 0 1 4 4 0"])
    phase.score(setId(W, 1, 1, 2), "2", 1)
    score(phase, setId(W, 1, 1, 3), { "1": 3, "2": 0 })
    expect(results(phase)).toEqual(["1 1: 1 0 1 0 0 3 2 0 1 14 5 0.2368", "2 2: 1 0 0 1 0 3 0 2 1 5 14 -0.2368"])
  })
})

describe("score corrections", () => {
  test("removing a score reopens the match and clears its children", () => {
    const phase = duel(4, D)
    score(phase, setId(W, 1, 1), { "1": 2, "4": 1 })
    phase.score(setId(W, 1, 1), "4", undefined)
    expect(dump(phase).slice(0, 4)).toEqual([
      "1.1.1 1 4 x1 [1:2]",
      "1.1.2 2 3 x1 []",
      "1.2.1 - - x1 []",
      "2.1.1 - - x1 []"
    ])
  })

  test("correcting a played match sends the new winner and loser", () => {
    const phase = duel(4, D)
    score(phase, setId(W, 1, 1), { "1": 2, "4": 1 })
    phase.score(setId(W, 1, 1), "4", 3)
    expect(dump(phase).slice(0, 4)).toEqual([
      "1.1.1 1 4 x1 [1:2,4:3] C",
      "1.1.2 2 3 x1 []",
      "1.2.1 4 - x1 []",
      "2.1.1 - 1 x1 []"
    ])
  })
})

describe("locks", () => {
  test("a started child locks its parents, and clearing it unlocks them", () => {
    const phase = duel(4)
    playAll(phase, "low", 2)
    phase.score(setId(W, 2, 1), "1", 1)
    expect(dump(phase)).toEqual(["1.1.1 1 4 x1 [1:2,4:1] C L", "1.1.2 2 3 x1 [2:2,3:1] C L", "1.2.1 1 2 x1 [1:1]"])
    expect(() => phase.score(setId(W, 1, 1), "1", 5)).toThrow("locked")
    phase.score(setId(W, 2, 1), "1", undefined)
    expect(dump(phase)).toEqual(["1.1.1 1 4 x1 [1:2,4:1] C", "1.1.2 2 3 x1 [2:2,3:1] C", "1.2.1 1 2 x1 []"])
  })

  test("a parent stays locked while its other child is complete, not while it is only started", () => {
    const phase = duel(8, D)
    playAll(phase, "low", 4)
    score(phase, setId(L, 1, 1), { "5": 2, "8": 1 })
    phase.score(setId(L, 1, 2), "6", 2)
    phase.score(setId(W, 2, 1), "1", 1)
    phase.score(setId(W, 2, 2), "2", 1)
    phase.score(setId(W, 2, 1), "1", undefined)
    phase.score(setId(W, 2, 2), "2", undefined)
    expect(dump(phase).slice(0, 4)).toEqual([
      "1.1.1 1 8 x1 [1:2,8:1] C L",
      "1.1.2 4 5 x1 [4:2,5:1] C L",
      "1.1.3 2 7 x1 [2:2,7:1] C",
      "1.1.4 3 6 x1 [3:2,6:1] C"
    ])
  })

  test("a walkover match locks and unlocks its parents with the matches it feeds", () => {
    const phase = duel(12, D)
    score(phase, setId(W, 1, 2), { "8": 2, "9": 1 })
    score(phase, setId(W, 1, 4), { "5": 2, "12": 1 })
    score(phase, setId(W, 2, 2), { "4": 2, "5": 1 })
    expect(matchLine(phase, L, 2, 1)).toBe("2.2.1 5 9 x1 []")
    const watched = () => [matchLine(phase, W, 1, 1), matchLine(phase, W, 1, 2), matchLine(phase, L, 1, 1)]
    expect(watched()).toEqual(["1.1.1 1 WO x1 [] C", "1.1.2 8 9 x1 [8:2,9:1] C", "2.1.1 9 WO x1 [] C"])
    phase.score(setId(L, 2, 1), "5", 1)
    expect(watched()).toEqual(["1.1.1 1 WO x1 [] C L", "1.1.2 8 9 x1 [8:2,9:1] C L", "2.1.1 9 WO x1 [] C L"])
    phase.score(setId(L, 2, 1), "5", undefined)
    expect(watched()).toEqual(["1.1.1 1 WO x1 [] C", "1.1.2 8 9 x1 [8:2,9:1] C", "2.1.1 9 WO x1 [] C"])
  })
})

describe("forfeits", () => {
  test("a forfeit before the match resolves it and sends the other opponent on", () => {
    const phase = duel(4, D)
    phase.toggleForfeit("4")
    expect(dump(phase).slice(0, 4)).toEqual([
      "1.1.1 1 4 x1 [4:FF] C",
      "1.1.2 2 3 x1 []",
      "1.2.1 1 - x1 []",
      "2.1.1 - 4 x1 []"
    ])
    expect(results(phase)).toEqual([
      "1 1: 0 2 0 0 0 0 0 0 0 0 0 0",
      "2 2: 0 3 0 0 0 0 0 0 0 0 0 0",
      "2 3: 0 3 0 0 0 0 0 0 0 0 0 0",
      "4 4 FF: 0 3 0 0 0 0 0 0 0 0 0 0"
    ])
  })

  test("a forfeit erases the scores of an unfinished match, and freezes it", () => {
    const phase = duel(2, { nbMatchSets: [3] })
    score(phase, setId(W, 1, 1, 1), { "1": 2, "2": 1 })
    phase.score(setId(W, 1, 1, 2), "2", 4)
    phase.toggleForfeit("1")
    expect(dump(phase)).toEqual(["1.1.1 1 2 x3 [1:FF|1:FF|1:FF] C"])
    expect(() => phase.score(setId(W, 1, 1, 2), "2", 1)).toThrow("forfeit")
    expect(() => phase.score(setId(W, 1, 1, 2), "1", undefined)).toThrow("forfeit")
    phase.toggleForfeit("1")
    expect(dump(phase)).toEqual(["1.1.1 1 2 x3 [1:FF|1:FF|1:FF] C"])
    expect(results(phase)).toEqual(["1 1: 0 0 0 0 0 0 0 0 0 0 0 0", "1 2: 0 0 0 0 0 0 0 0 0 0 0 0"])
  })

  test("a forfeit keeps a played match and resolves the next one", () => {
    const phase = duel(4)
    playAll(phase, "low", 1)
    phase.toggleForfeit("1")
    expect(dump(phase)).toEqual(["1.1.1 1 4 x1 [1:2,4:1] C", "1.1.2 2 3 x1 []", "1.2.1 1 - x1 []"])
    playAll(phase, "low")
    expect(dump(phase)).toEqual(["1.1.1 1 4 x1 [1:2,4:1] C L", "1.1.2 2 3 x1 [2:2,3:1] C L", "1.2.1 1 2 x1 [1:FF] C"])
  })

  test("when both opponents forfeited, the one in slot 1 advances", () => {
    const phase = duel(8, D)
    phase.toggleForfeit("8")
    phase.toggleForfeit("5")
    expect(dump(phase).slice(0, 2)).toEqual(["1.1.1 1 8 x1 [8:FF] C L", "1.1.2 4 5 x1 [5:FF] C L"])
    expect(dump(phase).filter((l) => l.startsWith("2."))).toEqual([
      "2.1.1 5 8 x1 [5:FF,8:FF] C",
      "2.1.2 - - x1 []",
      "2.2.1 - 8 x1 []",
      "2.2.2 - - x1 []",
      "2.3.1 - - x1 []",
      "2.4.1 - - x1 []",
      "2.5.1 - - x1 []"
    ])
  })

  test.each<[string, boolean, string[]]>([
    ["2", true, ["2.3.1 1 2 x1 [2:FF] C", "2.4.1 - - x1 [] C"]],
    ["1", true, ["2.3.1 1 2 x1 [1:FF] C L", "2.4.1 1 2 x1 [1:FF] C"]],
    ["1", false, ["2.3.1 1 2 x1 [1:FF] C"]]
  ])("a forfeit of %s in grand final 1, extended %s", (forfeiter, extended, expected) => {
    const phase = duel(4, { ...D, enableExtendedFinals: extended })
    playAll(phase, "low", 5)
    phase.toggleForfeit(forfeiter)
    expect(dump(phase).slice(5)).toEqual(expected)
  })
})

describe("more behaviours", () => {
  test("bestOfN doesn't count a half-scored set", () => {
    const phase = duel(2, { nbMatchSets: [3] })
    score(phase, setId(W, 1, 1, 1), { "1": 2, "2": 1 })
    phase.score(setId(W, 1, 1, 2), "1", 2)
    expect(matchLine(phase, W, 1, 1)).toBe("1.1.1 1 2 x3 [1:2,2:1|1:2|]")
  })

  test("a child with only some sets played locks its parents", () => {
    const phase = duel(4, { allMatchesSameSetsNumber: false, nbMatchSets: [1, 3] })
    playAll(phase, "low", 2)
    score(phase, setId(W, 2, 1), { "1": 2, "2": 1 })
    expect(dump(phase)).toEqual([
      "1.1.1 1 4 x1 [1:2,4:1] C L",
      "1.1.2 2 3 x1 [2:2,3:1] C L",
      "1.2.1 1 2 x3 [1:2,2:1||]"
    ])
  })

  test("clearing a down child unlocks a parent whose right child is only started, and editing it clears its scores there", () => {
    const phase = duel(8, { ...D, allMatchesSameSetsNumber: false, nbMatchSets: [1, 3, 1] })
    playAll(phase, "low", 4)
    score(phase, setId(W, 2, 1), { "1": 2, "4": 1 })
    phase.score(setId(L, 1, 1), "5", 1)
    phase.score(setId(L, 1, 1), "5", undefined)
    expect(dump(phase).slice(0, 5)).toEqual([
      "1.1.1 1 8 x1 [1:2,8:1] C",
      "1.1.2 4 5 x1 [4:2,5:1] C",
      "1.1.3 2 7 x1 [2:2,7:1] C",
      "1.1.4 3 6 x1 [3:2,6:1] C",
      "1.2.1 1 4 x3 [1:2,4:1||]"
    ])
    phase.score(setId(W, 1, 1), "8", undefined)
    expect(dump(phase).slice(0, 5)).toEqual([
      "1.1.1 1 8 x1 [1:2]",
      "1.1.2 4 5 x1 [4:2,5:1] C",
      "1.1.3 2 7 x1 [2:2,7:1] C",
      "1.1.4 3 6 x1 [3:2,6:1] C",
      "1.2.1 - 4 x3 [4:1||]"
    ])
  })

  test("correcting a parent replaces the opponent a walkover match sent on", () => {
    const phase = duel(6, D)
    score(phase, setId(W, 1, 2), { "4": 2, "5": 1 })
    phase.score(setId(W, 1, 2), "5", 3)
    expect([matchLine(phase, W, 2, 1), matchLine(phase, L, 1, 1), matchLine(phase, L, 2, 1)]).toEqual([
      "1.2.1 1 5 x1 []",
      "2.1.1 4 WO x1 [] C",
      "2.2.1 - 4 x1 []"
    ])
  })

  test("an opponent who forfeited still beats the walkover, without a forfeit score", () => {
    const phase = duel(6, D)
    phase.toggleForfeit("5")
    expect([matchLine(phase, W, 1, 2), matchLine(phase, L, 1, 1), matchLine(phase, L, 2, 1)]).toEqual([
      "1.1.2 4 5 x1 [5:FF] C",
      "2.1.1 5 WO x1 [] C",
      "2.2.1 - 5 x1 []"
    ])
  })

  test("an opponent sent on by a forfeit resolves its next match against an opponent who forfeited", () => {
    const phase = duel(4)
    playAll(phase, "low", 1)
    phase.toggleForfeit("1")
    phase.toggleForfeit("3")
    expect(dump(phase)).toEqual(["1.1.1 1 4 x1 [1:2,4:1] C L", "1.1.2 2 3 x1 [3:FF] C L", "1.2.1 1 2 x1 [1:FF] C"])
  })

  test("grand final 2 marked complete after a correction of grand final 1 counts in nobody's stats", () => {
    const phase = duel(4, { ...D, ...X })
    playAll(phase, "low", 5)
    score(phase, setId(L, 3, 1), { "1": 1, "2": 2 })
    expect(dump(phase).slice(5)).toEqual(["2.3.1 1 2 x1 [1:1,2:2] C", "2.4.1 1 2 x1 []"])
    phase.score(setId(L, 3, 1), "1", 3)
    expect(dump(phase).slice(5)).toEqual(["2.3.1 1 2 x1 [1:3,2:2] C", "2.4.1 1 2 x1 [] C"])
    expect(results(phase)).toEqual([
      "1 1: 3 0 3 0 0 3 3 0 0 7 4 0.1364",
      "2 2: 4 0 2 2 0 4 2 2 0 7 7 0",
      "3 3: 3 0 1 2 0 3 1 2 0 4 5 -0.0556",
      "4 4: 2 0 0 2 0 2 0 2 0 2 4 -0.1667"
    ])
  })
})
