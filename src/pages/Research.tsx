import {
  ArrowRight,
  Download,
  Code2,
  Layers,
  Play,
  ArrowLeft,
  Database,
  ArrowUpRight,
} from 'lucide-react'
import { useState } from 'react'
import { base, repo, num, pct, ms, type Model, type Match, nameOf } from '../benchmark/catalog'
import { Leaderboard } from './Leaderboard'
import { Curve } from '../components/Plots'
import { Methodology } from './Methodology'

type Props = { page: string; model: Model; models: Model[]; games: Match[] }
export function Research(props: Props) {
  const { page, models, model } = props
  if (page === 'leaderboard') return <Leaderboard models={models} />
  if (page === 'methodology') return <Methodology />
  if (page === 'model') return <ModelDetail {...props} key={model.id} />
  return (
    <main className="research">
      <h1>Models</h1>
      <p className="intro">
        Explore the architectures, training runs and game records behind each submission.
      </p>
      {models.map((m) => (
        <section className="panel catalog" key={m.id}>
          <a href={'#model/' + m.id}>
            <h2>
              <Layers />
              {m.name}
              <ArrowUpRight />
            </h2>
          </a>
          <p>{m.description}</p>
          <Summary model={m} />
          <div className="actions">
            <a className="primary" href={'#model/' + m.id}>
              View experiment <ArrowRight />
            </a>
            <a className="secondary" href={'#arena?p=&red=human&yellow=' + m.id}>
              Play against model
            </a>
            {m.report.elo != null && (
              <a className="secondary" href="#duels">
                {Math.round(m.report.elo)} Elo · Replays
              </a>
            )}
          </div>
        </section>
      ))}
    </main>
  )
}
function Summary({ model: m }: { model: Model }) {
  const r = m.report
  return (
    <div className="summary">
      {[
        ['Parameters', num(r.params)],
        ['Optimal accuracy', pct(r.metrics.accuracy.rate)],
        ['Blunder rate', pct(r.metrics.blunder.rate)],
        ['Median latency', ms(r.speed.p50)],
      ].map(([k, v]) => (
        <div key={k}>
          {k}
          <strong>{v}</strong>
        </div>
      ))}
    </div>
  )
}
function Facts({ items }: { items: Record<string, string | number> }) {
  return (
    <dl>
      {Object.entries(items).map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  )
}
function Records({ games, models, model: m }: Props) {
  const [game, change] = useState(games.length === 1 ? 0 : 1)
  const current = games[game]
  if (!current) return null
  return (
    <section className="panel">
      <h2>Match archive</h2>
      <p>Wins / draws / losses from the model’s side. The empty-board exhibition is excluded.</p>
      <Facts
        items={Object.fromEntries(
          (['oracle', 'random'] as const).map((foe) => {
            const record = m.report[foe]
            return [nameOf(foe, models), [record.wins, record.draws, record.losses].join(' / ')]
          }),
        )}
      />
      <div className="actions">
        <select aria-label="Recorded match" value={game} onChange={(e) => change(+e.target.value)}>
          {games.map((g, i) => (
            <option key={i} value={i}>
              {i ? '#' + i : 'Exhibition'} · {g.pair.map((p) => nameOf(p, models)).join(' vs ')}
            </option>
          ))}
        </select>
        <a className="primary" href={'#arena?model=' + m.id + '&game=' + game}>
          <Play />
          Replay
        </a>
        <a href={base + m.games} download>
          All games ↓
        </a>
      </div>
      <p>
        Started at ply {current.start.length} ·{' '}
        {current.winner ? nameOf(current.winner, models) + ' won' : 'Draw'} · First model error{' '}
        {current.firstError[m.id] ?? 'none'}
      </p>
    </section>
  )
}
function ModelDetail(props: Props) {
  const { model: m } = props,
    r = m.report,
    s = r.speed,
    t = r.metrics,
    v = r.curve[r.checkpoint - 1]
  const counts: Record<string, number> = {}
  for (const [name, shape] of Object.entries(r.shapes)) {
    const k = name.replace(/\.(weight|bias)$/, '')
    counts[k] = (counts[k] || 0) + shape.reduce((a, b) => a * b, 1)
  }
  const entries: [string, typeof t.accuracy][] = [
    ['Win preservation', t.win],
    ['Draw preservation', t.draw],
    ['Immediate wins', t.immediate],
    ['Required blocks', t.block],
    ['Raw invalid moves', t.invalid],
    ['Fastest winning move', t.fastest],
  ]
  return (
    <main className="research detail">
      <a className="back" href="#models">
        <ArrowLeft size={15} /> Models
      </a>
      <div className="titleRow">
        <h1>{m.name}</h1>
        <span className="status">
          {m.category} {m.baseline ? '· Unranked baseline' : ''}
        </span>
      </div>
      <p>
        {m.description} Created by {r.creator} · {r.date}.
      </p>
      <Summary model={m} />
      <div className="actions">
        <a className="primary" href={'#arena?p=&red=human&yellow=' + m.id}>
          <Play />
          Play model
        </a>
        {r.elo != null && (
          <a className="secondary" href="#duels">
            {Math.round(r.elo)} Elo · Replays
          </a>
        )}
        <a className="secondary" href={repo + '/blob/main/' + m.source}>
          <Code2 />
          Source
        </a>
        <a className="secondary" download href={base + m.weights}>
          <Download />
          Weights
        </a>
        <a className="secondary" href={base + m.results}>
          <Database />
          Run metadata
        </a>
      </div>
      <section className="panel">
        <h2>
          <Layers />
          Architecture
        </h2>
        <div className="diagram">
          {m.diagram.map((label, i) => (
            <div key={i}>
              {i > 0 && <ArrowRight size={16} />}
              <b>{label}</b>
            </div>
          ))}
        </div>
        <p>{m.encoding}</p>
        <details>
          <summary>Parameters by layer</summary>
          <Facts items={counts} />
        </details>
      </section>
      {v ? (
        <div className="two">
          <section className="panel">
            <h2>Training run</h2>
            <p>{m.training}</p>
            <Facts
              items={{
                'Train / validation / test': Object.values(r.dataset)
                  .map((x) => num(x.positions))
                  .join(' / '),
                Seed: r.seed,
                'Epochs / batch': r.epochs + ' / ' + r.batch,
                Optimizer: r.optimizer,
                'LR / decay': r.lr + ' / ' + r.weightDecay,
                Loss: r.loss,
                Hardware: r.hardware,
                Runtime: r.runtime,
                'Wall time': num(r.seconds) + ' s',
                'Train / validation': pct(v.train.accuracy) + ' / ' + pct(v.validation.accuracy),
              }}
            />
          </section>
          <Curve report={r} />
        </div>
      ) : (
        <section className="panel">
          <h2>Construction</h2>
          <p>{m.training}</p>
        </section>
      )}
      <div className="two">
        <section className="panel">
          <h2>Holdout performance</h2>
          <p>
            {num(t.accuracy.hits)} optimal decisions across {num(t.accuracy.n)} recoverable positions.{' '}
            {t.lost} lost positions excluded from accuracy.
          </p>
          {entries.map(([k, v]) => (
            <div className="meter" key={k}>
              <b>{k}</b>
              <small>
                {v.hits} / {v.n}
              </small>
              <span>{pct(v.rate)}</span>
              <div style={{ width: 100 * v.rate + '%' }} />
            </div>
          ))}
          <a href={base + m.decisions} download>
            Download test decisions ↓
          </a>
        </section>
        <section className="panel">
          <h2>Optimal moves by group</h2>
          <p>
            Stage and difficulty are separate partitions. Each row counts decisions preserving the best
            available outcome.
          </p>
          {[t.stage, t.difficulty].map((group, i) => (
            <div key={i}>
              <h3>{i ? 'Difficulty' : 'Game stage'}</h3>
              {Object.entries(group).map(([k, v]) => (
                <div className="meter" key={k}>
                  <b>{k}</b>
                  <small>
                    {v.hits} / {v.n}
                  </small>
                  <span>{pct(v.rate)}</span>
                  <div style={{ width: 100 * v.rate + '%' }} />
                </div>
              ))}
            </div>
          ))}
        </section>
      </div>
      <section className="panel">
        <h2>Decision review</h2>
        <p>Open a holdout board and step forward to see the network’s move.</p>
        <div className="two">
          {[true, false].map((good) => (
            <div key={String(good)}>
              <h3>{good ? 'Correct moves' : 'Strategic errors'}</h3>
              {r.examples
                .filter((row) => row.optimal.includes(row.choice) === good)
                .map((row) => (
                  <a
                    className="example"
                    href={
                      '#arena?p=' +
                      row.seq +
                      '&red=' +
                      (row.seq.length % 2 ? 'oracle' : m.id) +
                      '&yellow=' +
                      (row.seq.length % 2 ? m.id : 'oracle')
                    }
                    key={row.seq}
                  >
                    <span>
                      Ply {row.seq.length} · {row.difficulty}
                    </span>
                    <span className={good ? 'win' : 'loss'}>
                      Chose {row.choice + 1} · Best {row.optimal.map((x) => x + 1).join(', ')}
                    </span>
                    <ArrowUpRight size={15} />
                  </a>
                ))}
            </div>
          ))}
        </div>
      </section>
      <Records {...props} />
      <section className="panel">
        <h2>Efficiency</h2>
        <p>
          {s.hardware} · {s.runtime} · batch {s.batch} · {s.warmup} warmups, {num(s.n)} timed decisions.
          Measured locally on tokenized inputs, including the legality mask.
        </p>
        <div className="two">
          <Facts
            items={{
              'Trainable / fixed': num(r.params - r.fixed) + ' / ' + r.fixed,
              Weights: num(r.bytes) + ' B · ' + r.precision,
              'Solution including runtime source': num(s.solutionBytes) + ' B',
              'Estimated MACs': num(r.macs),
            }}
          />
          <Facts
            items={{
              'Median / p95': ms(s.p50) + ' / ' + ms(s.p95),
              'Decisions per second': num(s.perSecond),
              '1M decisions (estimate)': num(s.millionSeconds) + ' s',
              'Peak process RSS': num(s.peakProcessBytes / 1048576) + ' MiB',
            }}
          />
        </div>
        <details>
          <summary>Research metadata</summary>
          <Facts
            items={{
              creator: r.creator,
              version: r.version ?? 'Unreported',
              date: r.date,
              ...Object.fromEntries(
                Object.entries(r.research).map(([k, v]) => [
                  k,
                  Array.isArray(v) ? v.join(', ') : (v ?? 'Unreported'),
                ]),
              ),
            }}
          />
        </details>
      </section>
    </main>
  )
}
