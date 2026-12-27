import { Board, centerFirst, columns } from '../game/board'

export const invalid = -100
export function bestColumn(scores: number[]) {
  return centerFirst.find((c) => scores[c] === Math.max(...scores))!
}
export function distance(score: number, ply: number) {
  if (!score || score === invalid) return null
  // A positive score ends on the current player's turn, negative on the opponent's.
  const parity = score > 0 ? 1 - (ply % 2) : ply % 2
  return 44 - 2 * Math.abs(score) - parity - ply
}
export async function instantiate(binary: ArrayBuffer, book: Uint8Array) {
  if (book.length !== 6291513 || book[2] !== 16) throw Error('Invalid opening data')
  const { instance } = await WebAssembly.instantiate(binary)
  const api = instance.exports as {
    memory: WebAssembly.Memory
    book: () => number
    score: (p: bigint, m: bigint, n: number, c: number) => number
  }
  new Uint8Array(api.memory.buffer, api.book(), book.length).set(book)
  return (b: Board) => {
    if (b.done) throw Error('Game over')
    return columns.map((c) => api.score(b.current, b.occupied, b.ply, c))
  }
}
