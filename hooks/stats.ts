// Pure functions for the statistics: the account's weeks, by model, read from
// the transcripts the machine keeps, and what one point of the weekly limit is worth.
// No `$` here, no implicit clock: everything is passed in.

import type { Ledger, ModelTally, SessionModel, Week } from '../types'

export const DAY = 24 * 60 * 60_000
export const WEEK = 7 * DAY
/** Weeks the history keeps: half a year. */
export const KEEP_WEEKS = 26

/**
 * What one token weighs, in tokens of fresh input: the API's own ratios. The
 * weekly limit is not a raw token count, and these weights are the closest
 * public measure of what each token costs the account.
 */
export const WEIGHTS = { input: 1, output: 5, cacheRead: 0.1, cacheWrite5m: 1.25, cacheWrite1h: 2 } as const

/**
 * Dollars per million units of fresh input, by family: the fallback until a
 * session's own `/cost` ledger (`cost-state` in its transcript) teaches the real one.
 */
const FAMILY_RATES: Record<string, number> = { opus: 5, sonnet: 3, haiku: 1, fable: 5 }

/** `claude-opus-5-5[1m]` → `claude-opus-5-5`: one model, whatever its context window. */
export function modelKey(id: string): string {
  return id.replace(/\[.*\]$/, '').trim()
}

export function familyOf(model: string): string | undefined {
  return /(opus|sonnet|haiku|fable)/i.exec(model)?.[1]?.toLowerCase()
}

export function emptyTally(): ModelTally {
  return { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, requests: 0, units: 0 }
}

export type Tokens = { input: number; output: number; cacheRead: number; cacheWrite5m: number; cacheWrite1h: number }

export function unitsOf(t: Tokens): number {
  return t.input * WEIGHTS.input + t.output * WEIGHTS.output + t.cacheRead * WEIGHTS.cacheRead + t.cacheWrite5m * WEIGHTS.cacheWrite5m + t.cacheWrite1h * WEIGHTS.cacheWrite1h
}

export function addTokens(tally: ModelTally | undefined, t: Tokens): ModelTally {
  const x = tally ?? emptyTally()
  return {
    input: x.input + t.input,
    output: x.output + t.output,
    cacheRead: x.cacheRead + t.cacheRead,
    cacheWrite: x.cacheWrite + t.cacheWrite5m + t.cacheWrite1h,
    requests: x.requests + 1,
    units: x.units + unitsOf(t),
  }
}

/** Dollars per unit for a model: what a session's ledger taught, else its family's list price. */
export function rateOf(model: string, rates: Record<string, number>): number {
  const learned = rates[modelKey(model)]
  if (learned !== undefined && learned > 0) return learned
  return (FAMILY_RATES[familyOf(model) ?? ''] ?? FAMILY_RATES.sonnet!) / 1e6
}

export function usdOf(models: Record<string, ModelTally>, rates: Record<string, number>): number {
  return Object.entries(models).reduce((s, [m, t]) => s + t.units * rateOf(m, rates), 0)
}

// ── Reading a transcript ─────────────────────────────────────────────────

/** One API response, as the transcript stores it. */
export type Reply = { id: string; at: number; model: string } & Tokens

/** A session's `/cost` ledger for one model: what it was billed, at API prices. */
export type CostLine = { model: string; usd: number; units: number }

type RawUsage = {
  input_tokens?: number
  output_tokens?: number
  cache_read_input_tokens?: number
  cache_creation_input_tokens?: number
  cache_creation?: { ephemeral_5m_input_tokens?: number; ephemeral_1h_input_tokens?: number }
}

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)

/**
 * Claude Code writes its prompt cache for an hour: a write the transcript does
 * not split counts at the one-hour rate.
 */
function splitWrite(u: RawUsage): { cacheWrite5m: number; cacheWrite1h: number } {
  const all = num(u.cache_creation_input_tokens)
  const c = u.cache_creation
  if (!c) return { cacheWrite5m: 0, cacheWrite1h: all }
  const five = num(c.ephemeral_5m_input_tokens)
  const hour = num(c.ephemeral_1h_input_tokens)
  return five + hour === 0 && all > 0 ? { cacheWrite5m: 0, cacheWrite1h: all } : { cacheWrite5m: five, cacheWrite1h: hour }
}

/**
 * The replies and cost ledgers in a run of transcript lines. A reply spans as
 * many lines as it has content blocks, each with the same `usage`: the caller
 * dedupes on `id`. Lines that are not JSON (a cut edge) are skipped.
 */
export function parseLines(text: string): { replies: Reply[]; costs: CostLine[] } {
  const replies: Reply[] = []
  const costs: CostLine[] = []
  for (const line of text.split('\n')) {
    const isReply = line.includes('"usage"') && line.includes('"assistant"')
    const isCost = !isReply && line.includes('"cost-state"')
    if (!isReply && !isCost) continue
    let o: Record<string, unknown>
    try {
      o = JSON.parse(line) as Record<string, unknown>
    } catch {
      continue
    }
    if (isReply && o.type === 'assistant') {
      const m = o.message as { id?: unknown; model?: unknown; usage?: RawUsage } | undefined
      const at = typeof o.timestamp === 'string' ? Date.parse(o.timestamp) : NaN
      if (!m?.usage || typeof m.id !== 'string' || typeof m.model !== 'string' || m.model.startsWith('<') || !Number.isFinite(at)) continue
      const u = m.usage
      replies.push({ id: m.id, at, model: modelKey(m.model), input: num(u.input_tokens), output: num(u.output_tokens), cacheRead: num(u.cache_read_input_tokens), ...splitWrite(u) })
    } else if (isCost && o.type === 'cost-state' && o.modelUsage && typeof o.modelUsage === 'object') {
      for (const [model, raw] of Object.entries(o.modelUsage as Record<string, Record<string, unknown>>)) {
        const five = num(raw.cacheCreationEphemeral5mInputTokens)
        const hour = num(raw.cacheCreationEphemeral1hInputTokens)
        const units = unitsOf({
          input: num(raw.inputTokens),
          output: num(raw.outputTokens),
          cacheRead: num(raw.cacheReadInputTokens),
          cacheWrite5m: five,
          // A ledger that does not split the writes counts them all at the hour's rate.
          cacheWrite1h: five + hour === 0 ? num(raw.cacheCreationInputTokens) : hour,
        })
        costs.push({ model: modelKey(model), usd: num(raw.costUSD), units })
      }
    }
  }
  return { replies, costs }
}

/** UTF-8 bytes of a string: the offset a read of the same file moves by. */
export function utf8Bytes(s: string): number {
  let n = 0
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i)
    if (c < 0x80) n += 1
    else if (c < 0x800) n += 2
    else if (c >= 0xd800 && c <= 0xdbff) {
      n += 4
      i++
    } else n += 3
  }
  return n
}

/** The part of a chunk that ends on a whole line, and its length in bytes. */
export function wholeLines(chunk: string): { text: string; bytes: number } {
  const cut = chunk.lastIndexOf('\n')
  if (cut < 0) return { text: '', bytes: 0 }
  const text = chunk.slice(0, cut + 1)
  return { text, bytes: utf8Bytes(text) }
}

// ── The account's weeks ──────────────────────────────────────────────────

/**
 * The account's week holding `at`: the window `seven_day` ends at `anchor`
 * and every seven days on either side of it.
 */
export function weekOf(at: number, anchor: number): { start: number; end: number } {
  const end = anchor + Math.floor((at - anchor) / WEEK + 1) * WEEK
  return { start: end - WEEK, end }
}

/** Off a subscription there is no weekly window: calendar weeks, from Monday midnight, local time. */
export function calendarAnchor(tzOffsetMin: number): number {
  // 2024-01-01 was a Monday.
  return Date.UTC(2024, 0, 1) - tzOffsetMin * 60_000
}

export function emptyLedger(): Ledger {
  return { v: 1, weeks: [], files: {}, rates: {} }
}

/** A ledger as an earlier version may have stored it: every field read with a fallback. */
export function readLedger(raw: unknown): Ledger {
  if (!raw || typeof raw !== 'object' || (raw as Ledger).v !== 1) return emptyLedger()
  const x = raw as Partial<Ledger>
  return { v: 1, anchor: x.anchor, weeks: Array.isArray(x.weeks) ? x.weeks : [], files: x.files ?? {}, rates: x.rates ?? {}, backfill: x.backfill === true ? true : undefined }
}

/** The ids a week remembers, to count a reply once: the tail of each id, ten characters. */
const ID_TAIL = 10
export const idTail = (id: string) => id.slice(-ID_TAIL).padStart(ID_TAIL, '_')

function weekAt(weeks: Week[], at: number, anchor: number): Week {
  const { start, end } = weekOf(at, anchor)
  let w = weeks.find(x => x.start === start)
  if (!w) {
    w = { start, end, models: {} }
    weeks.push(w)
  }
  return w
}

/**
 * The replies added to their weeks, each once: a reply already counted (the
 * same response copied into a forked session) is left out. Returns how many counted.
 * Mutates `ledger`, which the caller owns for the scan.
 */
export function addReplies(ledger: Ledger, replies: readonly Reply[], seen: Set<string>): number {
  if (ledger.anchor === undefined) return 0
  let added = 0
  for (const r of replies) {
    const tail = idTail(r.id)
    if (seen.has(tail)) continue
    seen.add(tail)
    const w = weekAt(ledger.weeks, r.at, ledger.anchor)
    w.models[r.model] = addTokens(w.models[r.model], r)
    w.ids = (w.ids ?? '') + tail
    added++
  }
  return added
}

/** What the weeks have already counted: the ids their strings hold, ten characters each. */
export function seenIds(weeks: readonly Week[]): Set<string> {
  const s = new Set<string>()
  for (const w of weeks) {
    const ids = w.ids ?? ''
    for (let i = 0; i + ID_TAIL <= ids.length; i += ID_TAIL) s.add(ids.slice(i, i + ID_TAIL))
  }
  return s
}

/** Learns each model's price from a session's ledger: the last one big enough to trust wins. */
export function learnRates(ledger: Ledger, costs: readonly CostLine[]) {
  for (const c of costs) if (c.units >= 50_000 && c.usd > 0) ledger.rates[c.model] = c.usd / c.units
}

/**
 * The history trimmed for the store: half a year of weeks, newest first, and
 * the ids only where a reply may still come (this week and the last).
 */
export function trimLedger(ledger: Ledger, now: number): Ledger {
  const weeks = [...ledger.weeks].sort((a, b) => b.start - a.start).slice(0, KEEP_WEEKS)
  return { ...ledger, weeks: weeks.map(w => (w.end < now - WEEK ? { ...w, ids: undefined } : w)) }
}

/** The week holding `at`, if the ledger has it. */
export function weekHolding(weeks: readonly Week[], at: number): Week | undefined {
  return weeks.find(w => w.start <= at && at < w.end)
}

// ── What one point of the week is worth ──────────────────────────────────

/** A point that rose with no local spend waits this long for one before it counts as spent elsewhere. */
export const AWAY_AFTER_MS = 10 * 60_000
/** Below a cent, nothing was spent here. */
const EPS_USD = 0.01

/**
 * One reading of the weekly limit, with what this machine had spent so far
 * this week: the points that rose are matched with the dollars spent meanwhile.
 *
 * A point that rose while nothing was spent here waits: the reply that moved it
 * may not be read yet. Spending that follows claims it; ten minutes on, it was
 * spent elsewhere (claude.ai, another machine) and is kept apart.
 */
export function addReading(w: Week, at: number, pct: number, usd: number): Week {
  const mark = w.mark
  const next: Week = { ...w, pct }
  if (!mark || pct < mark[1]) return { ...next, mark: [at, pct, usd], pending: undefined }
  const dp = +(pct - mark[1]).toFixed(1)
  const du = usd - mark[2]
  const pend = w.pending
  if (du > EPS_USD && (dp > 0 || pend)) {
    return { ...next, pts: +((w.pts ?? 0) + dp + (pend?.[1] ?? 0)).toFixed(1), ptsUsd: (w.ptsUsd ?? 0) + du, mark: [at, pct, usd], pending: undefined }
  }
  if (dp > 0) {
    return { ...next, mark: [at, pct, mark[2]], pending: [pend?.[0] ?? at, +((pend?.[1] ?? 0) + dp).toFixed(1)] }
  }
  if (pend && at - pend[0] >= AWAY_AFTER_MS) {
    return { ...next, ptsAway: +((w.ptsAway ?? 0) + pend[1]).toFixed(1), mark: [at, pct, usd], pending: undefined }
  }
  return next
}

export type Confidence = 'sûr' | 'indicatif' | 'trop tôt'

export type PointValue = { usdPerPt?: number; pts: number; away: number; confidence: Confidence }

/** Dollars of local use per point of the week, and how far to trust it. */
export function pointValue(w: Week | undefined): PointValue {
  const pts = w?.pts ?? 0
  const away = +((w?.ptsAway ?? 0) + (w?.pending?.[1] ?? 0)).toFixed(1)
  const confidence: Confidence = pts >= 10 ? 'sûr' : pts >= 3 ? 'indicatif' : 'trop tôt'
  return { usdPerPt: pts > 0 && w?.ptsUsd ? w.ptsUsd / pts : undefined, pts, away, confidence }
}

/** How much the point's worth moved, in %: negative when a point buys less than before. */
export function drift(now: PointValue, before: PointValue): number | undefined {
  if (now.usdPerPt === undefined || before.usdPerPt === undefined || now.confidence === 'trop tôt' || before.confidence === 'trop tôt') return undefined
  return Math.round((now.usdPerPt / before.usdPerPt - 1) * 100)
}

// ── What the panel draws ─────────────────────────────────────────────────

export type ModelLine = { model: string; usd: number; tally: ModelTally; share: number }

/** A week's models, the costliest first, each with its share of the week's dollars. */
export function modelLines(models: Record<string, ModelTally>, rates: Record<string, number>): ModelLine[] {
  const lines = Object.entries(models).map(([model, tally]) => ({ model, tally, usd: tally.units * rateOf(model, rates), share: 0 }))
  const total = lines.reduce((s, l) => s + l.usd, 0)
  return lines.map(l => ({ ...l, share: total > 0 ? l.usd / total : 0 })).sort((a, b) => b.usd - a.usd)
}

/** The session's models, the main loop's and the subagents', costliest first. */
export function sessionLines(models: readonly SessionModel[], rates: Record<string, number>) {
  const lines = models.map(m => ({ ...m, usd: m.tally.units * rateOf(m.model, rates) }))
  const total = lines.reduce((s, l) => s + l.usd, 0)
  return lines.map(l => ({ ...l, share: total > 0 ? l.usd / total : 0 })).sort((a, b) => b.usd - a.usd)
}

/** The session's tally by model with one more reply: the main loop and the subagents apart. */
export function addSessionReply(models: readonly SessionModel[] | undefined, model: string, isSub: boolean, t: Tokens): SessionModel[] {
  const key = modelKey(model)
  const xs = [...(models ?? [])]
  const i = xs.findIndex(m => m.model === key && m.isSub === isSub)
  const tally = addTokens(i >= 0 ? xs[i]!.tally : undefined, t)
  if (i >= 0) xs[i] = { ...xs[i]!, tally }
  else xs.push({ model: key, isSub, tally })
  return xs
}

/** The points of the week this session has seen go by; since the renewal when the week renewed meanwhile. */
export function sessionPoints(atStart: { pct: number; resetsAt?: string } | undefined, now: { percentUsed: number; resetsAt?: string } | undefined) {
  if (!atStart || !now) return undefined
  const same = atStart.resetsAt === undefined || now.resetsAt === undefined || Math.abs(Date.parse(atStart.resetsAt) - Date.parse(now.resetsAt)) < 5 * 60_000
  return same
    ? { from: atStart.pct, to: now.percentUsed, pts: +(now.percentUsed - atStart.pct).toFixed(1), renewed: false }
    : { from: 0, to: now.percentUsed, pts: now.percentUsed, renewed: true }
}

/** Dollars in the panel's French spelling: `4,10 $`; past a hundred, no cents. */
export function fmtUsd(usd: number | undefined): string {
  if (usd === undefined) return '—'
  return usd >= 100 ? `${Math.round(usd)} $` : `${usd.toFixed(2).replace('.', ',')} $`
}

/** Points of the week, one decimal, French: `3,2`. */
export function fmtPts(p: number): string {
  return (Math.round(p * 10) / 10).toString().replace('.', ',')
}
