import { Board } from '../game/board'
import { instantiate } from '../solver'
async function asset(name: string) {
  const r = await fetch(import.meta.env.BASE_URL + name)
  if (!r.ok) throw Error(name)
  return r.arrayBuffer()
}
const solver = Promise.all([asset('oracle.wasm'), asset('7x6.book')]).then(async ([wasm, buf]) => {
  const bytes = new Uint8Array(buf)
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (x) =>
    x.toString(16).padStart(2, '0'),
  ).join('')
  if (hash !== '38f9834317c37d9516e45a21da598569a5d1556595686593d14c2e63f59c1f38')
    throw Error('Book mismatch')
  return instantiate(wasm, bytes)
})
self.onmessage = async ({ data: seq }) => {
  try {
    const analyze = await solver
    const board = Board.from(seq),
      start = performance.now()
    const scores = analyze(board)
    self.postMessage({ seq, scores, ms: performance.now() - start })
  } catch {
    self.postMessage({ seq, error: true })
  }
}
