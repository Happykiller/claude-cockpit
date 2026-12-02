export type StepStatus = 'pending' | 'in_progress' | 'completed' | 'blocked' | 'skipped'

export type Step = {
  id: string
  title: string
  status: StepStatus
  estimateMin?: number
  startedAt?: number
  endedAt?: number
  /** Closed without ever being opened: its start is a guess, its time not measured. */
  untimed?: true
  /** Since when it waits for the operator, while blocked. */
  blockedAt?: number
  /** The time it spent waiting for the operator, left out of its measured time. */
  waitedMs?: number
  note?: string
  /** The notes it had before this one, oldest first: the step's sub-steps. */
  done?: string[]
}

export type PlanSource = 'cockpit' | 'todo' | 'tasks'

export type Plan = {
  title: string
  source: PlanSource
  createdAt: number
  /** When its last step closed; cleared when a step reopens. */
  finishedAt?: number
  steps: Step[]
}

export type Limit = { kind: string; percentUsed: number; resetsAt?: string }

export type Activity = {
  model?: string
  effort?: string
  mode?: string
  contextTokens?: number
  contextWindow?: number
  contextPercent?: number
  limits: Limit[]
  costUsd?: number
  startedAt?: number
  /** What the session's requests sent and received, subagents included, since `startedAt`. */
  tokens?: SessionTokens
  /** The context window's fill, one reading per measure, newest last. */
  history: number[]
  /** Output tokens of each main-loop request, newest last. */
  flow: number[]
  /** The window by category, as /context estimates it. */
  parts?: ContextParts
  /** Minutes east of UTC, as the host's `date +%z` says. */
  tzOffsetMin?: number
  /** The 5-hour window's readings `[at, percent]`, for the window `trailFor` ends. */
  trail?: [number, number][]
  trailFor?: string
  /** The latest released version, when it is newer than the one running. */
  latest?: string
  /** The session's requests by model, the main loop's apart from the subagents'. */
  models?: SessionModel[]
  /** The weekly limit at the session's first reading: what the session has seen go by is counted from it. */
  weekAtStart?: { pct: number; resetsAt?: string }
}

export type SessionTokens = {
  /** Uncached input: what neither hit nor fed the prompt cache. */
  input: number
  output: number
  cacheRead: number
  cacheWrite: number
  requests: number
}

/** A model's tokens over a session or a week, and their weight in units of fresh input. */
export type ModelTally = {
  input: number
  output: number
  cacheRead: number
  cacheWrite: number
  requests: number
  /** Every token weighed at the API's ratio to fresh input (output 5×, cache read 0.1×, …). */
  units: number
}

/** The session's use of one model, the main loop's apart from the subagents'. */
export type SessionModel = { model: string; isSub: boolean; tally: ModelTally }

/** One week of the account (the window `seven_day`), as this machine's transcripts saw it. */
export type Week = {
  start: number
  end: number
  models: Record<string, ModelTally>
  /** The tails of the reply ids counted, ten characters each: kept while a reply may still come. */
  ids?: string
  /** The latest reading of the weekly limit, in %. */
  pct?: number
  /** Points of the week matched with local spending, and the dollars spent over them. */
  pts?: number
  ptsUsd?: number
  /** Points that rose while nothing was spent here: used elsewhere (claude.ai, another machine). */
  ptsAway?: number
  /** The last reading the points are counted from: `[at, pct, dollars spent this week]`. */
  mark?: [number, number, number]
  /** Points that rose with no local spending yet: `[since, points]`. */
  pending?: [number, number]
}

/** What the statistics keep across sessions, in the store: one value, written with `ifVersion`. */
export type Ledger = {
  v: 1
  /** A known end of the account's week; every week ends seven days apart from it. */
  anchor?: number
  /** Newest first. */
  weeks: Week[]
  /** How far each transcript was read: `[bytes, size seen]`. */
  files: Record<string, [number, number]>
  /** Dollars per unit, by model, as the sessions' own `/cost` ledgers priced them. */
  rates: Record<string, number>
  /** Set while the first read of the transcripts spreads over several scans. */
  backfill?: true
}

/** What the statistics pane draws, refreshed after each read of the transcripts. */
export type Weekly = { weeks: Week[]; rates: Record<string, number>; scannedAt?: number; isCalendar?: boolean }

export type ContextParts = {
  system: number
  tools: number
  messages: number
  buffer: number
  max: number
  /** The token count at which auto-compaction runs; absent when it is off. */
  compactAt?: number
}

/** Work the session left running: a shell, a subagent, a monitor. */
export type BgTask = { id: string; kind: 'shell' | 'agent' | 'other'; label: string; startedAt: number }

/** A finished plan, as the history keeps it across sessions. */
export type PlanSummary = {
  title: string
  finishedAt: number
  steps: number
  estimateMin: number
  realMs: number
  /** The session that ran it; the panel lists only the current session's. */
  sessionId?: string
}

/** What earlier sessions taught: Claude's estimates against the clock. */
export type Memory = {
  /** Real time over estimated, over the latest measured steps; absent below five. */
  ratio?: number
  count: number
  /** The plans this session finished, newest first. */
  recent: PlanSummary[]
}

/** A board item's state: a plan step's, or failed, as work done by others can be. */
export type BoardStatus = StepStatus | 'failed'

/** One line of the session space: a piece of work the session follows, done by itself or by others. */
export type BoardItem = {
  /** The session's own key for it (`PHAR-12`, `lot-3`): an update names it again. */
  id: string
  title: string
  status: BoardStatus
  /** Who does it: an agent, a person, a service. */
  owner?: string
  note?: string
  /** 0 to 100, when the session knows it. */
  progress?: number
  /** When it first ran, and when it closed: its time on the board. */
  startedAt?: number
  endedAt?: number
}

export type BoardTone = 'ok' | 'warn' | 'hot'

/** A figure the session wants in sight: `tickets traités 12/40`. */
export type BoardMetric = { label: string; value: string; tone?: BoardTone }

/** A line of the session space's log, newest last. */
export type BoardEvent = { at: number; text: string; tone?: BoardTone }

/** The session space: what the session chose to show the operator, apart from its own plan. */
export type Board = {
  title: string
  createdAt: number
  updatedAt: number
  items: BoardItem[]
  metrics: BoardMetric[]
  log: BoardEvent[]
}

export type Tick = { n: number; now: number }

declare module 'claude-code' {
  interface PluginState {
    cockpit: {
      tick: Tick
      activity: Activity
      plan: Plan | null
      /** The session space, fed through `mcp__cockpit__board`. */
      board: Board | null
      working: boolean
      bg: BgTask[]
      memory: Memory
      /** The dock's folded sections, as the store keeps them across sessions. */
      closed: string[]
      /** The account's weeks by model, as the machine's transcripts saw them. */
      weekly: Weekly
    }
  }
}
