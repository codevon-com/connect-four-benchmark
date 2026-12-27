import { describe, it, expect } from 'vitest'
import { Board } from '../src/game/board'
import { readFileSync } from 'node:fs'
import { instantiate, distance, bestColumn } from '../src/solver'
import { decide, tiny } from '../src/inference/tiny'
import { mistake, pareto, type Model, type Match } from '../src/benchmark/catalog'
import { gunzipSync } from 'node:zlib'
import fixtures from './parity.json'

const asset = (path: string) => readFileSync('public/' + path)
const binary = (path: string) => Uint8Array.from(asset(path)).buffer
const solve = await instantiate(binary('oracle.wasm'), asset('7x6.book'))
const report = JSON.parse(asset('results/tiny.json').toString())
const logits = tiny(binary('models/tiny.bin'), report.shapes, report.architecture)
describe('bitboards', () => {
  it.each(['1122334', '1212121', '5552354344', Board.from('5552354344').mirror().serialize()])(
    'marks four and stops %s',
    (s) => {
      const b = Board.from(s)
      expect(b.winner).toBe((s.length - 1) % 2)
      expect(b.line.toString(2).replaceAll('0', '')).toHaveLength(4)
      expect(b.legal()).toEqual([])
      expect(() => b.play(2)).toThrow()
      expect(b.undo().winner).toBeNull()
      expect(b.play(+s.slice(-1) - 1).done).toBe(true)
    },
  )
  it('draws only after 42 plies', () => {
    const b = Board.from('637513736644467462654714371133572112225525')
    expect(b.drawn).toBe(true)
    expect(b.undo().done).toBe(false)
  })
  it('rejects malformed input, full columns, extra moves and empty undo', () => {
    for (const s of ['0', '8', ' 1', '1111111', '12121214', '4f']) expect(() => Board.from(s)).toThrow()
    for (const c of [-1, 1.5, 7, NaN]) expect(() => new Board().play(c)).toThrow()
    expect(() => new Board().undo()).toThrow()
  })
  it('replays, reflects and undoes seeded games', () => {
    for (let seed = 1; seed <= 128; seed++) {
      const b = Board.random(seed),
        s = b.serialize()
      expect(b.done).toBe(true)
      expect(b.mirror().mirror().serialize()).toBe(s)
      expect(Board.from(s).tokens()).toEqual(b.tokens())
      expect(Board.random(seed).serialize()).toBe(s)
      while (b.ply) b.undo()
      expect(b.occupied).toBe(0n)
    }
  })
})

describe('WebAssembly oracle', () => {
  it('matches opening results, tactical scores, distances and reflection', () => {
    expect(solve(new Board())).toEqual([-2, -1, 0, 1, 0, -1, -2])
    expect(solve(Board.from('4453'))).toEqual([-5, -5, -2, -3, -4, -2, -2])
    expect(distance(1, 0)).toBe(41)
    expect(distance(-1, 0)).toBe(42)
    const b = Board.from('121212')
    expect(distance(solve(b)[0], 6)).toBe(1)
    expect(bestColumn(solve(b))).toBe(0)
    expect(solve(b.mirror())).toEqual(solve(b).reverse())
    expect(solve(Board.from('444444'))[3]).toBe(-100)
  })
  it('matches the native backend on cross-runtime fixtures', () => {
    for (const r of fixtures) expect(solve(Board.from(r.seq))).toEqual(r.scores)
  }, 30000)
})
describe('model and evaluation', () => {
  it('matches Python token order and PyTorch logits', () => {
    for (const row of fixtures) {
      expect(Board.from(row.seq).tokens()).toEqual(row.tokens)
      logits(row.tokens).forEach((v, i) => expect(Math.abs(v - row.logits[i])).toBeLessThan(0.0001))
    }
  })
  it('counts parameters and verifies the weight file', () => {
    const shapes = Object.values(report.shapes) as number[][]
    const params = shapes.reduce((a, b) => a + b.reduce((x, y) => x * y), 0)
    expect(params).toBe(report.params)
    expect(params * 4).toBe(asset('models/tiny.bin').length)
    expect(report.macs).toBe(131936)
  })
  it('reproduces every masked and raw test decision with TypeScript', () => {
    const test = JSON.parse(gunzipSync(asset('results/decisions.json.gz')).toString())
    let hits = 0,
      invalid = 0,
      eligible = 0
    for (const row of test) {
      const b = Board.from(row.seq)
      const d = decide(logits(b.tokens()), b.legal())
      expect([d.raw, d.c]).toEqual([row.raw, row.choice])
      if (!b.canPlay(d.raw)) invalid++
      expect(b.canPlay(d.c)).toBe(true)
      if (row.best >= 0) {
        eligible++
        if (row.optimal.includes(d.c)) hits++
      }
    }
    expect([hits, eligible, invalid]).toEqual([
      report.metrics.accuracy.hits,
      report.metrics.accuracy.n,
      report.metrics.invalid.hits,
    ])
  }, 30000)
  it('accepts all outcome ties and flags strict drops', () => {
    const scores = [1, 10, 0, -1, -4, -4, -100]
    expect(mistake({ scores, c: 0 })).toBe(false)
    expect(mistake({ scores, c: 2 })).toBe(true)
    expect(mistake({ scores: scores.map((x) => Math.min(-1, x)), c: 5 })).toBe(false)
  })
  it('finds nondominated points', () => {
    const model = (params: number, rate: number) =>
      ({ report: { params, metrics: { accuracy: { rate } } } }) as Model
    const a = model(1, 0.5),
      b = model(2, 0.6)
    expect(pareto([a, b, model(3, 0.6), model(2, 0.2)])).toEqual([a, b])
  })
  it('replays 120 paired games plus the exhibition and verifies first errors', () => {
    const games: Match[] = JSON.parse(asset('results/games.json').toString())
    expect(games.length).toBe(121)
    for (const [i, g] of games.entries()) {
      const b = Board.from(g.start),
        errors: Record<string, number> = {}
      if (i % 2 === 0 && i > 0) {
        expect(g.start).toBe(games[i - 1].start)
        expect(g.pair).toEqual([...games[i - 1].pair].reverse())
      }
      for (const m of g.moves) {
        const id = g.pair[b.turn]
        if (mistake(m)) errors[id] ??= b.ply + 1
        if (id === 'oracle') expect(m.c).toBe(bestColumn(m.scores!))
        if (id === 'tiny') expect(m.c).toBe(decide(logits(b.tokens()), b.legal()).c)
        b.play(m.c)
      }
      expect(b.serialize()).toBe(g.seq)
      expect(b.done).toBe(true)
      expect(b.winner == null ? null : g.pair[b.winner]).toEqual(g.winner)
      expect(errors).toEqual(g.firstError)
    }
  })
})
