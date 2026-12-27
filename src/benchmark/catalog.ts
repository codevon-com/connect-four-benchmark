import { messages, numbers, percentages } from '../i18n'
import type report from '../../public/results/tiny.json'
import type { Shape } from '../inference/tiny'

export const categories = ['Learned', 'Neural Surgery', 'Hybrid'] as const
export type Category = (typeof categories)[number]
export const repo = 'https://github.com/codevon-com/connect-four-benchmark'
export const base = import.meta.env.BASE_URL
export interface Entry {
  id: string
  name: string
  category: Category
  baseline: boolean
  description: string
  runtime: string
  diagram: string[]
  encoding: string
  training: string
  source: string
  weights: string
  results: string
  games: string
  decisions: string
}
export type Report = Omit<typeof report, 'shapes' | 'research' | 'elo'> & {
  shapes: Shape
  research: Record<string, string | number | string[] | null> & { trainingCostUSD: number | null }
  elo: number | null
  selection?: string
}
export type Model = Entry & { report: Report }
export type Move = { c: number; scores?: number[]; ms?: number }
export type Match = {
  start: string
  seq: string
  pair: [string, string]
  moves: Move[]
  firstError: Record<string, number>
  winner: string | null
  seed: number
}
export async function get<T>(path: string): Promise<T> {
  const res = await fetch(base + path)
  if (!res.ok) throw Error('Cannot load ' + path)
  return res.json()
}
export async function catalog() {
  const entries = await get<Entry[]>('models/manifest.json')
  const ids = new Set(Object.keys(messages.players))
  for (const entry of entries) {
    if (!/^[a-z0-9-]+$/.test(entry.id) || ids.has(entry.id) || !categories.includes(entry.category))
      throw Error('Invalid model ID or track')
    ids.add(entry.id)
  }
  return Promise.all(entries.map(async (m) => ({ ...m, report: await get<Report>(m.results) })))
}
export const pct = (n: number) => percentages.format(n)
export const num = (n: number) => numbers.format(n)
export const ms = (n?: number) => (n == null ? '—' : n < 0.01 ? '<0.01 ms' : num(n) + ' ms')
export const nameOf = (id: string, models: Model[]) =>
  models.find((m) => m.id === id)?.name ?? (messages.players as Record<string, string>)[id]
export const outcome = (score: number) =>
  score > 0 ? messages.outcome.win : score === 0 ? messages.outcome.draw : messages.outcome.loss
export function mistake(move: Move) {
  if (!move.scores) return false
  return Math.sign(move.scores[move.c]) < Math.sign(Math.max(...move.scores))
}
export const pareto = (rows: Model[]) =>
  rows.filter(
    (a) =>
      !rows.some(
        (b) =>
          b.report.params <= a.report.params &&
          b.report.metrics.accuracy.rate >= a.report.metrics.accuracy.rate &&
          (b.report.params < a.report.params ||
            b.report.metrics.accuracy.rate > a.report.metrics.accuracy.rate),
      ),
  )

export type Duel = {
  pair: [string, string]
  ratings: Record<string, number>
  deltaCI: [number | null, number | null]
  seed: number
  starts: number
  wins: Record<string, number>
  draws: number
  games: Match[]
}
export const shortName = (id: string, models: Model[]) => nameOf(id, models).replace(' Transformer', '')
