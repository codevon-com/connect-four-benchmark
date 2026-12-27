import { readFileSync, writeFileSync, statSync } from 'node:fs'
import { cpus } from 'node:os'
import { tiny, decide } from '../src/inference/tiny.ts'
import { spatial } from '../src/inference/spatial.ts'
const id = process.argv[2] ?? 'tiny'
const predict = { tiny, spatial }[id]
if (!predict) throw Error('Unknown model')
const path = 'public/results/' + id + '.json'
const report = JSON.parse(readFileSync(path))
const data = JSON.parse(readFileSync(id === 'tiny' ? 'tests/parity.json' : 'tests/spatial-parity.json'))
const runtime = predict(
  Uint8Array.from(readFileSync('public/models/' + id + '.bin')).buffer,
  report.shapes,
  report.architecture,
)
const inputs = data.map((row) => [row.tokens, row.scores.flatMap((s, c) => (s === -100 ? [] : [c]))])
function infer(i) {
  const [tokens, legal] = inputs[i % inputs.length]
  return decide(runtime(tokens), legal).c
}
const warmup = 500,
  n = 5000
for (let i = 0; i < warmup; i++) infer(i)
const times = []
const start = performance.now()
for (let i = 0; i < n; i++) {
  const now = performance.now()
  infer(i)
  times.push(performance.now() - now)
}
const perSecond = (1000 * n) / (performance.now() - start)
times.sort((a, b) => a - b)
const runtimeBytes =
  statSync('src/inference/tiny.ts').size +
  (id === 'spatial' ? statSync('src/inference/spatial.ts').size : 0)
const configBytes = Buffer.byteLength(
  JSON.stringify({ shapes: report.shapes, architecture: report.architecture }),
)
report.speed = {
  p50: times[n / 2],
  p95: times[Math.ceil(n * 0.95) - 1],
  perSecond,
  millionSeconds: 1000000 / perSecond,
  warmup,
  n,
  batch: 1,
  hardware: cpus()[0].model,
  runtime: 'Node ' + process.version + ' · V8 ' + process.versions.v8,
  peakProcessBytes: process.resourceUsage().maxRSS * 1024,
  runtimeBytes,
  configBytes,
  solutionBytes: runtimeBytes + configBytes + report.bytes,
}
console.log(report.speed)
writeFileSync(path, JSON.stringify(report, null, 2) + '\n')
