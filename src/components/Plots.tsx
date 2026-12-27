import { useState } from 'react'
import { num, pareto, pct, type Model, type Report } from '../benchmark/catalog'

export function Scatter({ models }: { models: Model[] }) {
  const frontier = pareto(models.filter((m) => !m.baseline)).sort(
    (a, b) => a.report.params - b.report.params,
  )
  const hi = Math.max(6, Math.ceil(Math.log10(Math.max(1, ...models.map((m) => m.report.params)))))
  const lo = Math.min(
    2,
    Math.floor(Math.log10(Math.min(100, ...models.map((m) => Math.max(1, m.report.params))))),
  )
  const x = (m: Model) => (100 * (Math.log10(Math.max(1, m.report.params)) - lo)) / (hi - lo)
  const y = (m: Model) => 100 - 100 * m.report.metrics.accuracy.rate
  const [hover, highlight] = useState<Model>()
  return (
    <section className="panel scatter">
      <h2>Accuracy vs. parameter count</h2>
      <p>Optimal moves (%) · Higher is better</p>
      <div className="graph">
        {[0, 25, 50, 75, 100].map((t) => (
          <span className="horizontal" key={t} style={{ bottom: t + '%' }}>
            <i>{t}</i>
          </span>
        ))}
        {Array.from({ length: hi - lo + 1 }, (_, i) => (
          <span className="vertical" key={i} style={{ left: (i * 100) / (hi - lo) + '%' }}>
            <i>{new Intl.NumberFormat('en', { notation: 'compact' }).format(10 ** (i + lo))}</i>
          </span>
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          <polyline
            fill="none"
            stroke="var(--mint)"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
            points={frontier.map((m) => x(m) + ',' + y(m)).join(' ')}
          />
        </svg>
        {models.map((m) => (
          <a
            key={m.id}
            onFocus={() => highlight(m)}
            onBlur={() => highlight(undefined)}
            onMouseEnter={() => highlight(m)}
            onMouseLeave={() => highlight(undefined)}
            className={'point ' + (m.baseline ? 'reference' : frontier.includes(m) ? 'front' : '')}
            href={'#model/' + m.id}
            aria-label={m.name}
            style={{ left: x(m) + '%', top: y(m) + '%' }}
          >
            {(models.length === 1 || m === hover) && (
              <span style={x(m) > 65 ? { right: 20 } : { left: 20 }}>
                {m.name}
                <small>
                  {num(m.report.params)} · {pct(m.report.metrics.accuracy.rate)}
                </small>
              </span>
            )}
          </a>
        ))}
      </div>
      <div className="axis">Parameters · log scale</div>
      <div className="legend">
        <span className="reference" />
        Baseline <span className="front" />
        Pareto frontier · ranked models only
      </div>
    </section>
  )
}
export function Curve({ report: r }: { report: Report }) {
  const [metric, set] = useState<'loss' | 'accuracy'>('loss')
  const values = r.curve.flatMap((v) => [v.train[metric], v.validation[metric]])
  const scale = metric === 'loss' ? 10 : 20
  const min = Math.floor(Math.min(...values) * scale) / scale,
    max = Math.ceil(Math.max(...values) * scale) / scale
  const x = (n: number) => ((n - 1) / Math.max(1, r.epochs - 1)) * 100
  const y = (v: number) => ((max - v) / (max - min || 1)) * 100
  const [epoch, inspect] = useState(r.checkpoint)
  const current = r.curve[epoch - 1]
  return (
    <section className="panel">
      <div className="sectionHead">
        <h2>Learning curves</h2>
        <select
          aria-label="Training metric"
          value={metric}
          onChange={(e) => set(e.target.value as typeof metric)}
        >
          <option value="loss">Loss</option>
          <option value="accuracy">Accuracy</option>
        </select>
      </div>
      <div className="legend">
        <span className="front" />
        Train {current.train[metric].toFixed(4)}
        <span className="reference" />
        Validation {current.validation[metric].toFixed(4)}
      </div>
      <div
        className="graph"
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect()
          inspect(
            1 +
              Math.round(Math.max(0, Math.min(1, (e.clientX - box.left) / box.width)) * (r.epochs - 1)),
          )
        }}
        onPointerLeave={() => inspect(r.checkpoint)}
      >
        {[0, 25, 50, 75, 100].map((t) => (
          <span key={t} className="horizontal" style={{ bottom: t + '%' }}>
            <i>{(min + (t / 100) * (max - min)).toFixed(2)}</i>
          </span>
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          {(['train', 'validation'] as const).map((k) => (
            <polyline
              key={k}
              fill="none"
              stroke={k === 'train' ? 'var(--mint)' : 'var(--yellow)'}
              strokeWidth="2.5"
              vectorEffect="non-scaling-stroke"
              points={r.curve.map((v) => x(v.epoch) + ',' + y(v[k][metric])).join(' ')}
            />
          ))}
        </svg>
        {[1, epoch, r.epochs].map((v, i) => (
          <span key={i} className={'vertical ' + (i === 1 ? 'marker' : '')} style={{ left: x(v) + '%' }}>
            <i>{i === 1 || Math.abs(x(v) - x(epoch)) > 8 ? v : ''}</i>
          </span>
        ))}
      </div>
      <div className="axis">
        Epoch · selected {r.checkpoint} by {r.selection ?? 'minimum validation loss'}
      </div>
    </section>
  )
}
