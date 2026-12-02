// The statistics' collection: the machine's transcripts read where the last
// read stopped, and the weekly limit's readings, into one ledger in the store.
// Every session of the machine shares it: a write lands only on the version it
// read (`ifVersion`), so two sessions never count the same lines twice.

import type { EngineInterface } from 'claude-code'

import type { Ledger, Weekly } from '../types'
import { addReading, addReplies, learnRates, parseLines, readLedger, seenIds, trimLedger, usdOf, weekOf, wholeLines, WEEK } from './stats'

export const LEDGER = 'ledger'
/** One read: the engine's ceiling. */
const CHUNK = 4 * 1024 * 1024
/** Bytes one scan reads at most: a first read of a month of transcripts spreads over a few scans. */
const BUDGET = 24 * 1024 * 1024
/** A week end that moved less than this is the same one, read again. */
const SAME_END_MS = 5 * 60_000

export type ScanInput = {
  now: number
  /** The end of the account's week: `seven_day`'s `resetsAt`, or a calendar Monday off a subscription. */
  anchor: number
  isCalendar: boolean
  /** The weekly limit as last read, matched with what this machine spent. */
  reading?: { pct: number; resetsAt?: string }
}

/** `/a/b/c.jsonl` → `/a/b`. */
const dirOf = (p: string) => p.slice(0, Math.max(0, p.lastIndexOf('/')))

/** The transcripts under the projects folder: each session's file, and its subagents' when it moved. */
async function transcripts($: EngineInterface, root: string, files: Ledger['files']) {
  const found: { path: string; size: number }[] = []
  for (const project of await $.fs.list(root)) {
    if (project.kind !== 'dir') continue
    const dir = `${root}/${project.name}`
    const entries = await $.fs.list(dir).catch(() => [])
    const sizes = new Map(entries.filter(e => e.kind === 'file' && e.name.endsWith('.jsonl')).map(e => [e.name.slice(0, -'.jsonl'.length), e.size]))
    for (const [id, size] of sizes) found.push({ path: `${dir}/${id}.jsonl`, size })
    for (const e of entries) {
      if (e.kind !== 'dir') continue
      // A subagent writes while its session does: a session file that did not move has no new subagent lines.
      const own = files[`${dir}/${e.name}.jsonl`]
      if (own && own[1] === sizes.get(e.name)) continue
      const sub = `${dir}/${e.name}/subagents`
      const subs = await $.fs.list(sub).catch(() => [])
      for (const s of subs) if (s.kind === 'file' && s.name.endsWith('.jsonl')) found.push({ path: `${sub}/${s.name}`, size: s.size })
    }
  }
  return found
}

/**
 * Reads what the transcripts gained since the last scan, adds the weekly
 * limit's reading, and writes the ledger back. Resolves the panel's view, or
 * `undefined` when another session wrote first (the next scan starts from its ledger).
 */
export async function scan($: EngineInterface, input: ScanInput): Promise<Weekly | undefined> {
  const { transcriptPath } = await $.session.info()
  if (!transcriptPath) return undefined
  const root = dirOf(dirOf(transcriptPath))
  const held = await $.store.get(LEDGER, { isVersioned: true })
  const ledger: Ledger = JSON.parse(JSON.stringify(readLedger(held.value))) as Ledger
  // A ledger without its week counted nothing it read: read again from the start.
  if (ledger.anchor === undefined) {
    ledger.anchor = input.anchor
    ledger.files = {}
  }
  const isFirst = Object.keys(ledger.files).length === 0 || ledger.backfill === true

  // The account's week moved (a lapsed window starts again elsewhere): the new weeks follow it.
  const shift = Math.abs((input.anchor - ledger.anchor) % WEEK)
  if (shift > SAME_END_MS && WEEK - shift > SAME_END_MS) ledger.anchor = input.anchor
  const anchor = ledger.anchor

  const seen = seenIds(ledger.weeks)
  // Past the weeks whose ids are kept, a reply read again (a forked session's copy) could not be told apart: left out.
  const horizon = weekOf(input.now, anchor).start - WEEK
  let budget = BUDGET
  for (const f of await transcripts($, root, ledger.files)) {
    const was = ledger.files[f.path]
    let offset = was && was[0] <= f.size ? was[0] : 0
    while (offset < f.size && budget > 0) {
      const chunk = await $.fs.read(f.path, { offset, length: Math.min(CHUNK, f.size - offset) }).catch(() => undefined)
      if (chunk === undefined) break
      const { text, bytes } = wholeLines(chunk)
      // A single line past the ceiling (a huge tool result) is no reply: stepped over.
      const step = bytes > 0 ? bytes : chunk.length >= CHUNK ? CHUNK : 0
      if (step === 0) break
      const { replies, costs } = parseLines(text)
      addReplies(ledger, isFirst ? replies : replies.filter(r => r.at >= horizon), seen)
      learnRates(ledger, costs)
      offset += step
      budget -= step
    }
    ledger.files[f.path] = [offset, f.size]
    if (budget <= 0) break
  }
  // Out of budget, the first read goes on at the next scan, still as a first read.
  ledger.backfill = isFirst && budget <= 0 ? true : undefined

  if (input.reading && !input.isCalendar) {
    const { start, end } = weekOf(input.now, anchor)
    const ends = input.reading.resetsAt === undefined ? end : Date.parse(input.reading.resetsAt)
    if (Math.abs(ends - end) < SAME_END_MS) {
      const i = ledger.weeks.findIndex(w => w.start === start)
      const found = i >= 0 ? ledger.weeks[i]! : { start, end, models: {} }
      // What a first read brought in was spent before any reading: the next reading starts the count afresh.
      const week = isFirst ? { ...found, mark: undefined, pending: undefined } : found
      const next = addReading(week, input.now, input.reading.pct, usdOf(week.models, ledger.rates))
      if (i >= 0) ledger.weeks[i] = next
      else ledger.weeks.push(next)
    }
  }

  const kept = trimLedger(ledger, input.now)
  const wrote = await $.store.set(LEDGER, kept, { ifVersion: held.version })
  if (!wrote.isSet) return undefined
  return viewOf(kept, input.now, input.isCalendar)
}

/** What the panel draws: the weeks without their ids. */
export function viewOf(ledger: Ledger, now: number, isCalendar: boolean): Weekly {
  return { weeks: ledger.weeks.map(({ ids: _ids, ...w }) => w), rates: ledger.rates, scannedAt: now, isCalendar }
}

/** The ledger as the store holds it now, for a session that has not scanned yet. */
export async function loadWeekly($: EngineInterface, now: number): Promise<Weekly> {
  return viewOf(readLedger(await $.store.get(LEDGER)), now, false)
}
