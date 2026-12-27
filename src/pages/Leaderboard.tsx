import { ArrowDownUp, ArrowUpRight, Trophy } from 'lucide-react'
import { useState } from 'react'
import { categories, type Category, type Model, num, pct, ms } from '../benchmark/catalog'
import { Scatter } from '../components/Plots'

const fields = {
  Model: (m: Model) => m.name,
  Elo: (m: Model) => m.report.elo,
  'Created by': (m: Model) => m.report.creator,
  Category: (m: Model) => m.category,
  Parameters: (m: Model) => m.report.params,
  Weights: (m: Model) => m.report.bytes,
  Optimal: (m: Model) => m.report.metrics.accuracy.rate,
  Blunders: (m: Model) => m.report.metrics.blunder.rate,
  Median: (m: Model) => m.report.speed.p50,
  MACs: (m: Model) => m.report.macs,
  'Training cost': (m: Model) => m.report.research.trainingCostUSD,
  Date: (m: Model) => m.report.date,
}
type Field = keyof typeof fields
export function Leaderboard({ models }: { models: Model[] }) {
  const [cat, filter] = useState<Category>('Learned')
  const [sort, setSort] = useState<Field>('Optimal'),
    [asc, direction] = useState(false)
  const choose = (key: Field) => {
    direction(sort === key ? !asc : key !== 'Optimal' && key !== 'Elo')
    setSort(key)
  }
  const rows = models
    .filter((m) => m.category === cat)
    .sort((a, b) => {
      if (a.baseline !== b.baseline) return Number(a.baseline) - Number(b.baseline)
      const x = fields[sort](a),
        y = fields[sort](b)
      if (x == null || y == null) return Number(x == null) - Number(y == null)
      return (asc ? 1 : -1) * (typeof x === 'number' ? x - Number(y) : x.localeCompare(String(y)))
    })
  return (
    <main className="research">
      <h1>Leaderboard</h1>
      <p className="intro">
        Compare strategic accuracy, model size and inference speed within each category.
      </p>
      <div className="tabs">
        {categories.map((c) => (
          <button aria-pressed={cat === c} onClick={() => filter(c)} key={c}>
            {c}
          </button>
        ))}
      </div>
      {!rows.length ? (
        <section className="panel empty">
          <Trophy />
          No entries in {cat} yet.
        </section>
      ) : (
        <>
          <div className="tableWrap">
            <table>
              <thead>
                <tr>
                  <th>Rank</th>
                  {(Object.keys(fields) as Field[]).map((k) => (
                    <th key={k}>
                      <button onClick={() => choose(k)}>
                        {k}
                        {sort === k ? asc ? ' ↑' : ' ↓' : <ArrowDownUp size={11} />}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(({ id, name, category, baseline, report: r }, i) => (
                  <tr key={id}>
                    <td>{baseline ? '—' : i + 1}</td>
                    <td>
                      <a href={'#model/' + id}>
                        {name} <ArrowUpRight size={14} />
                      </a>
                    </td>
                    <td>{r.elo != null ? <a href="#duels">{Math.round(r.elo)}</a> : '—'}</td>
                    <td>{r.creator}</td>
                    <td>{category}</td>
                    <td>{num(r.params)}</td>
                    <td>{num(r.bytes)} B</td>
                    <td className="win">{pct(r.metrics.accuracy.rate)}</td>
                    <td>{pct(r.metrics.blunder.rate)}</td>
                    <td>{ms(r.speed.p50)}</td>
                    <td>{num(r.macs)}</td>
                    <td>
                      {r.research.trainingCostUSD == null ? '—' : '$' + r.research.trainingCostUSD}
                    </td>
                    <td>{r.date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            {rows.filter((m) => !m.baseline).length} ranked entries. Baselines are shown for reference
            and have no rank. <a href="#duels">Compare Elo and replay duels ↗</a> Missing costs are
            unreported.
          </p>
          <Scatter models={rows} />
        </>
      )}
    </main>
  )
}
