/** Learned 3x3 kernels use PyTorch OIHW layout. Tensor coordinates are
 * (column, height, channel), with zero padding outside the board. */
import { tiny, type Shape } from './tiny.ts'

function stem(cells: Float32Array, w: Record<string, Float32Array>) {
  let x = cells
  for (let layer = 0; layer < 3; layer++) {
    const kernel = w['stem.' + layer + '.weight'],
      bias = w['stem.' + layer + '.bias']
    const input = x.length / 42,
      output = bias.length,
      next = new Float32Array(42 * output)
    for (let col = 0; col < 7; col++)
      for (let row = 0; row < 6; row++) {
        const dst = (col * 6 + row) * output
        for (let out = 0; out < output; out++) {
          let sum = bias[out]
          for (let c = Math.max(0, col - 1); c <= Math.min(6, col + 1); c++) {
            for (let r = Math.max(0, row - 1); r <= Math.min(5, row + 1); r++) {
              const src = (c * 6 + r) * input,
                base = out * input * 9 + (c - col + 1) * 3 + (r - row + 1)
              for (let i = 0; i < input; i++) sum += kernel[base + 9 * i] * x[src + i]
            }
          }
          next[dst + out] = Math.max(sum, 0)
        }
      }
    x = next
  }
  return x
}
export function spatial(blob: ArrayBuffer, shapes: Shape, config: Parameters<typeof tiny>[2]) {
  return tiny(blob, shapes, config, stem)
}
