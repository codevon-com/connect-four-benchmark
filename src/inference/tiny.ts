/** Independent, single-board runtime for the exported column transformer.
 * No game code or access to the Oracle. Rows are seven contiguous vectors.
 */
type Vec = Float32Array
export type Shape = Record<string, number[]>
export function decode(blob: ArrayBuffer, shapes: Shape) {
  const w: Record<string, Vec> = {}
  let offset = 0
  for (const [name, shape] of Object.entries(shapes)) {
    const n = shape.reduce((a, b) => a * b, 1)
    w[name] = new Float32Array(blob, offset, n)
    offset += n * 4
  }
  if (offset !== blob.byteLength) throw Error('Unexpected weight length')
  return w
}
export function tiny(
  blob: ArrayBuffer,
  shapes: Shape,
  config: { dim: number; depth: number; heads: number; embedding: number },
  stem?: (cells: Vec, w: Record<string, Vec>) => Vec,
) {
  const w = decode(blob, shapes)
  const { dim: d, depth, heads, embedding: e } = config
  const width = d / heads
  function dense(x: Vec, name: string, relu = false) {
    const weight = w[name + '.weight'],
      bias = w[name + '.bias']
    const n = x.length / 7,
      m = bias.length,
      out = new Float32Array(7 * m)
    for (let r = 0; r < 7; r++)
      for (let j = 0; j < m; j++) {
        let sum = bias[j]
        for (let k = 0; k < n; k++) sum += x[r * n + k] * weight[j * n + k]
        out[r * m + j] = relu ? Math.max(0, sum) : sum
      }
    return out
  }
  function norm(x: Vec, delta: Vec, name: string) {
    const weight = w[name + '.weight'],
      bias = w[name + '.bias']
    for (let a = 0; a < x.length; a += d) {
      let sum = 0,
        variance = 0
      for (let i = a; i < a + d; i++) sum += x[i] += delta[i]
      const mean = sum / d
      for (let i = a; i < a + d; i++) variance += (x[i] - mean) ** 2
      const scale = 1 / Math.sqrt(variance / d + 1e-5)
      for (let j = 0; j < d; j++) x[a + j] = (x[a + j] - mean) * scale * weight[j] + bias[j]
    }
  }
  function attend(qkv: Vec) {
    const out = new Float32Array(7 * d),
      dots = new Float64Array(7)
    for (let h = 0; h < d; h += width)
      for (let row = 0; row < 7; row++) {
        for (let col = 0; col < 7; col++) {
          let sum = 0
          for (let k = h; k < h + width; k++) sum += qkv[row * 3 * d + k] * qkv[col * 3 * d + d + k]
          dots[col] = sum / Math.sqrt(width)
        }
        const max = Math.max(...dots)
        let denom = 0
        for (let j = 0; j < 7; j++) denom += dots[j] = Math.exp(dots[j] - max)
        for (let k = h; k < h + width; k++) {
          let sum = 0
          for (let col = 0; col < 7; col++) sum += dots[col] * qkv[col * 3 * d + 2 * d + k]
          out[row * d + k] = sum / denom
        }
      }
    return out
  }
  return (tokens: number[]) => {
    const cells = new Float32Array(42 * e)
    for (let i = 0; i < 42; i++)
      for (let j = 0; j < e; j++) cells[i * e + j] = w['cell.weight'][tokens[i] * e + j]
    const x = dense(stem ? stem(cells, w) : cells, 'column')
    for (let i = 0; i < x.length; i++) x[i] += w['position.weight'][i]
    for (let i = 0; i < depth; i++) {
      const p = 'blocks.' + i + '.'
      norm(x, dense(attend(dense(x, p + 'qkv')), p + 'proj'), p + 'norm1')
      norm(x, dense(dense(x, p + 'expand', true), p + 'reduce'), p + 'norm2')
    }
    return Array.from(dense(x, 'policy'))
  }
}

export function decide(logits: number[], legal: number[]) {
  const raw = logits.indexOf(Math.max(...logits))
  const max = Math.max(...legal.map((c) => logits[c]))
  const values = logits.map((s, i) => (legal.includes(i) ? Math.exp(s - max) : 0))
  const sum = values.reduce((x, y) => x + y)
  return { raw, c: values.indexOf(1), probs: values.map((x) => x / sum) }
}
