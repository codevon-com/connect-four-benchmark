import { Activity, ChartColumn, History, TriangleAlert, ArrowUpRight } from 'lucide-react'
import { type Model, type Move, shortName, outcome, ms, mistake } from '../benchmark/catalog'
import { Board, columns } from '../game/board'
import { distance, invalid } from '../solver'
import { useEffect, useRef } from 'react'

type Props = {
  b: Board
  pair: string[]
  models: Model[]
  scores?: number[]
  unavailable: boolean
  analysis: boolean
  toggle: () => void
  policy?: number[]
  network?: Model
  moves: Move[]
  go: (n: number) => void
  saved: boolean
}
export function Insights({
  b,
  pair,
  models,
  scores,
  unavailable,
  analysis,
  toggle,
  policy,
  network,
  moves,
  go,
  saved,
}: Props) {
  const label = (i: number) => shortName(pair[i % 2], models)
  const index = moves
    .slice(0, b.ply)
    .findLastIndex((m, i) => models.some((model) => model.id === pair[i % 2]) && mistake(m))
  const error = moves[index]
  const best = scores && Math.max(...scores),
    dist = best && distance(best, b.ply)
  const peak = policy ? Math.max(...policy) : 0
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (list.current) list.current.scrollTop = 0
  }, [b.ply])
  return (
    <aside className="insights">
      <section className="panel analysis">
        <div className="sectionHead">
          <h2>
            <Activity />
            Oracle analysis
          </h2>
          <button
            role="switch"
            aria-label="Show column analysis"
            aria-checked={analysis}
            className="switch"
            onClick={toggle}
          >
            <span />
          </button>
        </div>
        <div className="forecast" aria-live="polite">
          {b.done ? (
            b.drawn ? (
              'Draw'
            ) : (
              label(b.winner!) + ' wins'
            )
          ) : best == null ? (
            unavailable ? (
              'Oracle unavailable'
            ) : (
              'Solving position…'
            )
          ) : (
            <>
              <span className={'dot side' + b.turn} />
              {label(b.turn)}
              <strong className={outcome(best)}>
                {best > 0 ? 'Forced win' : best < 0 ? 'Forced loss' : 'Draw'}
                {dist ? ' in ' + dist : ''}
              </strong>
            </>
          )}
        </div>
        {analysis && !b.done && (
          <div className="evalGrid">
            {columns.map((c) => {
              const s = scores?.[c],
                kind = s == null || s === invalid ? '' : outcome(s)
              return (
                <div key={c}>
                  <small>{c + 1}</small>
                  <span
                    className={kind}
                    title={
                      s === invalid
                        ? 'Full column'
                        : kind && s != null
                          ? kind + ' ' + (distance(s, b.ply) ?? '')
                          : 'Pending'
                    }
                  >
                    {s == null ? '…' : s === invalid ? '—' : kind}
                  </span>
                </div>
              )
            })}
          </div>
        )}
        {error?.scores && analysis && (
          <button className="errorBox" onClick={() => go(index)}>
            <TriangleAlert size={17} />
            <span>
              Move {index + 1} lost a forced {Math.max(...error.scores) > 0 ? 'win' : 'draw'}.
              <small>
                Played {error.c + 1} · Best{' '}
                {columns
                  .filter((c) => Math.sign(error.scores![c]) === Math.sign(Math.max(...error.scores!)))
                  .map((c) => c + 1)
                  .join(', ')}{' '}
                · Review
              </small>
            </span>
            <ArrowUpRight size={16} />
          </button>
        )}
      </section>
      {network && (
        <section className="panel probabilities">
          <div className="sectionHead">
            <h2>
              <ChartColumn />
              Move probabilities
            </h2>
          </div>
          <p>
            <a href={'#model/' + network.id}>{network.name}</a> ·{' '}
            {b.done ? 'Game over' : (b.turn ? 'Yellow' : 'Red') + ' to move'}
          </p>
          <div className="bars">
            {columns.map((c) => {
              const p = policy?.[c]
              return (
                <div key={c} className={p === peak ? 'highest' : ''}>
                  <span style={{ height: Math.max(2, ((p ?? 0) / (peak || 1)) * 100) + '%' }}>
                    <em>{p === undefined ? '—' : Math.round(p * 100) + '%'}</em>
                  </span>
                  <small>{c + 1}</small>
                </div>
              )
            })}
          </div>
        </section>
      )}
      <section className="panel history">
        <div className="sectionHead">
          <h2>
            <History />
            Move history
          </h2>
          <span className="counter">{b.ply} / 42</span>
        </div>
        <div ref={list} className="scroll" aria-label="Move history">
          {b.ply === 0 && <p>No moves yet</p>}
          {moves
            .slice(0, b.ply)
            .map((m, i) => (
              <button key={i} onClick={() => go(i + 1)} title={'View move ' + (i + 1)}>
                <span className="mono">{String(i + 1).padStart(2, '0')}</span>
                <span>
                  <span className={'dot side' + (i % 2)} />
                  {m.ms === undefined && saved ? 'Setup' : label(i)}
                </span>
                {mistake(m) && analysis ? <TriangleAlert className="loss" size={15} /> : <span />}
                <span className="mono">{ms(m.ms)}</span>
                <b>Col {m.c + 1}</b>
              </button>
            ))
            .reverse()}
        </div>
      </section>
    </aside>
  )
}
