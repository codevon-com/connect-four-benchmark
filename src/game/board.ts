export type Side = 0 | 1
export const columns = [0, 1, 2, 3, 4, 5, 6]
export const centerFirst = [3, 2, 4, 1, 5, 0, 6]
const bit = (col: number, row: number) => 1n << BigInt(col * 7 + row)
const bottom = columns.reduce((a, c) => a | bit(c, 0), 0n)
const four = (board: bigint) => {
  for (const step of [1n, 7n, 6n, 8n]) {
    const pair = board & (board >> step)
    const starts = pair & (pair >> (step * 2n))
    if (starts) {
      const first = starts & -starts
      return first | (first << step) | (first << (step * 2n)) | (first << (step * 3n))
    }
  }
  return 0n
}

/** Bottom-up columns separated by a zero sentinel. Columns are zero based in memory. */
export class Board {
  private stones: [bigint, bigint] = [0n, 0n]
  private moves: number[] = []
  line = 0n
  get turn() {
    return (this.moves.length % 2) as Side
  }
  get ply() {
    return this.moves.length
  }
  get winner() {
    return this.line ? ((1 - this.turn) as Side) : null
  }
  get drawn() {
    return !this.line && this.ply === 42
  }
  get done() {
    return !!this.line || this.drawn
  }
  get occupied() {
    return this.stones[0] | this.stones[1]
  }
  get current() {
    return this.stones[this.turn]
  }
  at(c: number, r: number) {
    const b = bit(c, r)
    return this.stones[0] & b ? 0 : this.stones[1] & b ? 1 : null
  }
  highlighted(c: number, r: number) {
    return !!(bit(c, r) & this.line)
  }
  legal() {
    return columns.filter((c) => this.canPlay(c))
  }
  canPlay(c: number) {
    return Number.isInteger(c) && c >= 0 && c < 7 && !this.done && !(this.occupied & bit(c, 5))
  }
  play(c: number) {
    if (!this.canPlay(c)) throw new Error('Illegal move')
    this.stones[this.turn] |= (this.occupied + bottom) & (63n << BigInt(7 * c))
    this.line = four(this.current)
    this.moves.push(c)
    return this
  }
  undo() {
    const c = this.moves.pop()
    if (c === undefined) throw new Error('No moves')
    for (let r = 5; r >= 0; r--)
      if (this.occupied & bit(c, r)) {
        this.stones[this.turn] ^= bit(c, r)
        break
      }
    this.line = 0n
    return this
  }
  serialize() {
    return this.moves.map((c) => c + 1).join('')
  }
  static from(history: string) {
    if (!/^[1-7]{0,42}$/.test(history)) throw new Error('Invalid history')
    return [...history].reduce<Board>((b, m) => b.play(Number(m) - 1), new Board())
  }
  mirror() {
    return this.moves.reduce<Board>((b, m) => b.play(6 - m), new Board())
  }
  tokens() {
    return Array.from({ length: 42 }, (_, i) => {
      const v = this.at(Math.floor(i / 6), i % 6)
      return v === null ? 0 : v === this.turn ? 1 : 2
    })
  }
  static random(seed: number, limit = 42) {
    const b = new Board(),
      rand = rng(seed)
    while (!b.done && b.ply < limit) {
      const options = b.legal()
      b.play(options[Math.floor(rand() * options.length)])
    }
    return b
  }
}
export function rng(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}
