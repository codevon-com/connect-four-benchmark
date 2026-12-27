import { spatial } from '../inference/spatial'
import { base, type Model } from '../benchmark/catalog'
import { tiny, decide } from '../inference/tiny'
import { bestColumn } from '../solver'
import type { Board } from '../game/board'

export type Decision = { c: number; ms: number; probs?: number[]; raw?: number }
type Context = { board: Board; oracle?: { scores: number[]; ms: number }; random: () => number }
export interface Player {
  id: string
  choose: (context: Context) => Decision | null
}
export const oracle: Player = {
  id: 'oracle',
  choose: ({ oracle }) => (oracle ? { c: bestColumn(oracle.scores), ms: oracle.ms } : null),
}
export const human: Player = { id: 'human', choose: () => null }
export const random: Player = {
  id: 'random',
  choose: ({ board, random }) => {
    const t = performance.now(),
      legal = board.legal(),
      c = legal[Math.floor(random() * legal.length)]
    return { c, ms: performance.now() - t }
  },
}
const runtimes: Record<string, typeof tiny> = {
  'column-transformer': tiny,
  'spatial-transformer': spatial,
}
export async function loadNetwork(m: Model): Promise<Player> {
  const res = await fetch(base + m.weights)
  if (!res.ok) throw Error('Missing weights')
  const predict = runtimes[m.runtime](await res.arrayBuffer(), m.report.shapes, m.report.architecture)
  return {
    id: m.id,
    choose: ({ board }) => {
      const tokens = board.tokens(),
        legal = board.legal(),
        t = performance.now()
      const choice = decide(predict(tokens), legal)
      return { ...choice, ms: performance.now() - t }
    },
  }
}
