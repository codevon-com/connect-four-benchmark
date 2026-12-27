import { it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Board } from '../src/game/board'
import { tiny, decide } from '../src/inference/tiny'
import { spatial } from '../src/inference/spatial'
import { type Duel, type Match, mistake } from '../src/benchmark/catalog'
import fixtures from './spatial-parity.json'
import small from '../public/results/spatial.json'
import large from '../public/results/tiny.json'

const weights = (id: string) => Uint8Array.from(readFileSync('public/models/' + id + '.bin')).buffer
const compact = spatial(weights('spatial'), small.shapes, small.architecture)
const original = tiny(weights('tiny'), large.shapes, large.architecture)
const series: Duel = JSON.parse(readFileSync('public/results/duel.json', 'utf8'))

it('respects the parameter budget including training and matches PyTorch', () => {
  const count = Object.values(small.shapes).reduce(
    (sum, shape) => sum + shape.reduce((a, b) => a * b, 1),
    0,
  )
  expect(count).toBe(9149)
  expect(count).toBe(small.params)
  expect(small.trainingParameters).toBeLessThanOrEqual(10000)
  expect(count * 4).toBe(weights('spatial').byteLength)
  for (const r of fixtures) {
    const raw = compact(r.tokens)
    raw.forEach((value, c) => expect(Math.abs(value - r.logits[c])).toBeLessThan(0.0001))
  }
})
it('reproduces the spatial model decisions on the same 3,200 positions', () => {
  const data = (file: string) =>
    JSON.parse(gunzipSync(readFileSync('public/results/' + file + '.json.gz')).toString())
  const rows = data('spatial-decisions'),
    previous = data('decisions')
  expect(rows.length).toBe(3200)
  for (const [i, row] of rows.entries()) {
    expect(row.seq).toBe(previous[i].seq)
    const b = Board.from(row.seq),
      d = decide(compact(b.tokens()), b.legal())
    expect([d.c, d.raw]).toEqual([row.choice, row.raw])
  }
}, 30000)
it('replays both colors from every start with frozen weights and checks first blunders', () => {
  const control: Match[] = JSON.parse(readFileSync('public/results/spatial-games.json', 'utf8'))
  expect(control.length).toBe(121)
  expect(series.games).toHaveLength(600)
  for (const [i, g] of [...series.games, ...control].entries()) {
    if (i < series.games.length && i % 2) {
      expect(g.start).toBe(series.games[i - 1].start)
      expect(g.pair).toEqual([...series.games[i - 1].pair].reverse())
    }
    const b = Board.from(g.start),
      errors: Record<string, number> = {}
    for (const m of g.moves) {
      const id = g.pair[b.turn]
      if (mistake(m)) errors[id] ??= b.ply + 1
      if (id === 'tiny' || id === 'spatial') {
        const predict = id === 'tiny' ? original : compact
        expect(decide(predict(b.tokens()), b.legal()).c).toBe(m.c)
      }
      b.play(m.c)
    }
    expect(b.serialize()).toBe(g.seq)
    expect(b.done).toBe(true)
    expect(b.winner === null ? null : g.pair[b.winner]).toBe(g.winner)
    expect(errors).toEqual(g.firstError)
  }
}, 60000)
it('fits the scores of this series and publishes each Elo in the corresponding report', () => {
  expect(series.ratings.tiny).toBe(large.elo)
  expect(series.ratings.spatial).toBe(small.elo)
  expect(large.elo + small.elo).toBe(3000)
  expect(series.draws).toBe(series.games.filter((g) => !g.winner).length)
  for (const id of series.pair) {
    const wins = series.games.filter((g) => g.winner === id).length
    expect(wins).toBe(series.wins[id])
    const observed = (wins + 0.5 * series.draws) / series.games.length
    expect(1 / (1 + 10 ** ((3000 - 2 * series.ratings[id]) / 400))).toBeCloseTo(observed, 10)
  }
})
