import { expect, test } from 'claude-code/testing'

import {
  addReading, addReplies, addSessionReply, drift, emptyLedger, fmtUsd, learnRates, modelLines, parseLines, pointValue, rateOf,
  readLedger, seenIds, sessionPoints, trimLedger, unitsOf, utf8Bytes, weekOf, wholeLines, AWAY_AFTER_MS, DAY, WEEK,
} from '../hooks/stats'
import type { Week } from '../types'

const R = Date.UTC(2026, 11, 4, 9, 0, 0) // a reset of the account's week

const reply = (id: string, at: number, model: string, out = 100, extra = '') =>
  JSON.stringify({
    type: 'assistant',
    timestamp: new Date(at).toISOString(),
    message: { id, model, role: 'assistant', usage: { input_tokens: 10, output_tokens: out, cache_read_input_tokens: 1000, cache_creation_input_tokens: 200 }, content: [{ type: 'text', text: extra }] },
  })

test('une réponse se pèse en unités d’entrée fraîche, au ratio de l’API', () => {
  expect(unitsOf({ input: 10, output: 100, cacheRead: 1000, cacheWrite5m: 0, cacheWrite1h: 200 })).toBe(10 + 500 + 100 + 400)
  // Sans tarif appris, celui de la famille ; appris, celui de la session.
  expect(rateOf('claude-opus-5-5[1m]', {})).toBe(5 / 1e6)
  expect(rateOf('claude-opus-5-5', { 'claude-opus-5-5': 7e-6 })).toBe(7e-6)
  expect(fmtUsd(4.1)).toBe('4,10 $')
  expect(fmtUsd(142.4)).toBe('142 $')
})

test('le transcript donne ses réponses, une fois chacune, et ses tarifs', () => {
  const lines = [
    reply('msg_aaaaaaaaaaaa1', R - DAY, 'claude-opus-5-5'),
    reply('msg_aaaaaaaaaaaa1', R - DAY, 'claude-opus-5-5'), // le même message, bloc suivant
    reply('msg_bbbbbbbbbbbb2', R - DAY, '<synthetic>'),
    '{"type":"user","message":{"content":"pas une réponse"}}',
    '{ coupé',
    JSON.stringify({ type: 'cost-state', modelUsage: { 'claude-sonnet-5-5': { inputTokens: 0, outputTokens: 10_000, cacheReadInputTokens: 0, cacheCreationInputTokens: 0, costUSD: 0.15 } } }),
  ].join('\n')
  const { replies, costs } = parseLines(lines)
  expect(replies.length).toBe(2)
  expect(replies[0]!.cacheWrite1h).toBe(200)
  const ledger = { ...emptyLedger(), anchor: R }
  const seen = seenIds(ledger.weeks)
  expect(addReplies(ledger, replies, seen)).toBe(1)
  expect(ledger.weeks[0]!.models['claude-opus-5-5']!.requests).toBe(1)
  // Relu (une session forkée recopie l’historique) : rien de plus.
  expect(addReplies(ledger, replies, seenIds(ledger.weeks))).toBe(0)
  learnRates(ledger, costs)
  expect(ledger.rates['claude-sonnet-5-5']).toBe(0.15 / 50_000)
})

test('les semaines sont celles du compte, de part et d’autre de son renouvellement', () => {
  expect(weekOf(R - 1, R)).toEqual({ start: R - WEEK, end: R })
  expect(weekOf(R, R)).toEqual({ start: R, end: R + WEEK })
  expect(weekOf(R - 10 * DAY, R)).toEqual({ start: R - 2 * WEEK, end: R - WEEK })
})

test('une lecture coupée s’arrête à la dernière ligne entière, comptée en octets', () => {
  expect(utf8Bytes('é€😀a')).toBe(2 + 3 + 4 + 1)
  expect(wholeLines('ligne é\nmoitié')).toEqual({ text: 'ligne é\n', bytes: 9 })
  expect(wholeLines('sans fin')).toEqual({ text: '', bytes: 0 })
})

test('le registre gardé : six mois, les ids seulement où une réponse peut encore venir', () => {
  const weeks: Week[] = Array.from({ length: 30 }, (_, i) => ({ start: R - (i + 1) * WEEK, end: R - i * WEEK, models: {}, ids: 'x'.repeat(10) }))
  const kept = trimLedger({ ...emptyLedger(), weeks }, R - 1)
  expect(kept.weeks.length).toBe(26)
  expect(kept.weeks[0]!.ids).toBe('x'.repeat(10))
  expect(kept.weeks[1]!.ids).toBe('x'.repeat(10))
  expect(kept.weeks[2]!.ids).toBeUndefined()
  // Une valeur d’une autre forme repart à vide.
  expect(readLedger({ v: 2 })).toEqual(emptyLedger())
  expect(readLedger({ v: 1, weeks: [] }).files).toEqual({})
})

test('un point de semaine vaut les dollars dépensés ici pendant qu’il montait', () => {
  let w: Week = { start: R - WEEK, end: R, models: {} }
  const t = R - 3 * DAY
  w = addReading(w, t, 40, 100)
  w = addReading(w, t + 60_000, 40, 101) // rien n’a bougé : la dépense attend son point
  w = addReading(w, t + 120_000, 41, 102.5)
  expect(w.pts).toBe(1)
  expect(Math.round(w.ptsUsd! * 1000) / 1000).toBe(2.5)
  // Le point monte avant que la réponse soit lue : il attend, et la dépense qui suit le réclame.
  w = addReading(w, t + 180_000, 42, 102.5)
  expect(w.pending).toEqual([t + 180_000, 1])
  w = addReading(w, t + 200_000, 42, 105)
  expect(w.pts).toBe(2)
  expect(Math.round(w.ptsUsd! * 1000) / 1000).toBe(5)
  // Un point monté sans aucune dépense ici, dix minutes durant : consommé ailleurs.
  w = addReading(w, t + 300_000, 43, 105)
  w = addReading(w, t + 300_000 + AWAY_AFTER_MS, 43, 105)
  expect(w.ptsAway).toBe(1)
  expect(w.pts).toBe(2)
  const v = pointValue(w)
  expect(Math.round(v.usdPerPt! * 1000) / 1000).toBe(2.5)
  expect(v.confidence).toBe('trop tôt')
  expect(v.away).toBe(1)
})

test('l’écart d’une semaine à l’autre ne se dit qu’avec assez de points', () => {
  const sure = (usd: number) => pointValue({ start: 0, end: 1, models: {}, pts: 12, ptsUsd: usd * 12 })
  expect(drift(sure(1.8), sure(2.4))).toBe(-25)
  expect(drift(sure(1.8), pointValue({ start: 0, end: 1, models: {}, pts: 1, ptsUsd: 3 }))).toBeUndefined()
})

test('la session se lit par modèle, sous-agents à part, et par points de semaine', () => {
  const tk = { input: 10, output: 100, cacheRead: 0, cacheWrite5m: 0, cacheWrite1h: 0 }
  let ms = addSessionReply(undefined, 'claude-opus-5-5[1m]', false, tk)
  ms = addSessionReply(ms, 'claude-opus-5-5', false, tk)
  ms = addSessionReply(ms, 'claude-haiku-5-5', true, tk)
  expect(ms.length).toBe(2)
  expect(ms[0]!.tally.requests).toBe(2)
  const lines = modelLines({ a: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, requests: 1, units: 0.5e6 }, 'claude-opus-5-5': { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, requests: 1, units: 1e6 } }, {})
  expect(lines[0]!.model).toBe('claude-opus-5-5')
  expect(Math.round(lines[0]!.share * 1000)).toBe(Math.round((5 / 6.5) * 1000))
  const at = new Date(R).toISOString()
  expect(sessionPoints({ pct: 41, resetsAt: at }, { percentUsed: 44.2, resetsAt: at })).toEqual({ from: 41, to: 44.2, pts: 3.2, renewed: false })
  expect(sessionPoints({ pct: 90, resetsAt: at }, { percentUsed: 2, resetsAt: new Date(R + WEEK).toISOString() })?.renewed).toBe(true)
})
