import { ArrowLeft, ArrowRight, Download, Play, Shuffle, Swords } from 'lucide-react'
import { useState } from 'react'
import { base, type Duel, type Model, shortName, nameOf, pct } from '../benchmark/catalog'

const stage = (n: number) => (n <= 8 ? 'Opening' : n <= 27 ? 'Middle' : 'Late')
const pageSize = 10

export function Duels({ models, duel }: { models: Model[]; duel: Duel }) {
  const [phase, setPhase] = useState('All'),
    [winner, setWinner] = useState('All'),
    [page, setPage] = useState(0)
  const { pair, ratings, starts, games, wins, draws, deltaCI } = duel
  const [a, b] = pair,
    total = games.length
  const view = games
    .map((g, i) => ({ g, id: i + 1 }))
    .filter(
      ({ g }) =>
        (phase === 'All' || stage(g.start.length) === phase) &&
        (winner === 'All' || (g.winner ?? 'draw') === winner),
    )
  const pages = Math.ceil(view.length / pageSize)
  function randomReplay() {
    location.hash = 'arena?duel=' + view[Math.floor(Math.random() * view.length)].id
  }
  return (
    <main className="research duels">
      <div className="titleRow">
        <h1>Head-to-head</h1>
        <a className="primary" href={'#arena?p=&red=' + a + '&yellow=' + b}>
          <Swords />
          New duel
        </a>
      </div>
      <p className="intro">
        {total} games from {starts} fresh positions. Each model plays both colors on every board.
      </p>
      <section className="panel scores">
        <div className="versus">
          {pair.map((id, i) => (
            <div className={'team team' + i} key={id}>
              <a href={'#model/' + id}>{nameOf(id, models)}</a>
              <strong>
                {Math.round(ratings[id])} <small>Elo</small>
              </strong>
              <span>
                {wins[id]} wins · {pct((wins[id] + draws / 2) / total)} score
              </span>
            </div>
          ))}
          <span className="versusText">VS</span>
        </div>
        <div className="scorebar" aria-label="Results distribution">
          <span style={{ width: (wins[a] * 100) / total + '%' }} />
          <span style={{ width: (draws * 100) / total + '%' }} />
          <span style={{ width: (wins[b] * 100) / total + '%' }} />
        </div>
        <div className="barLabels">
          <b>{wins[a]} wins</b>
          <span>{draws} draws</span>
          <b>{wins[b]} wins</b>
        </div>
        <details>
          <summary>How the ratings work</summary>
          <p>
            One point for a win, half for a draw. We fit the Elo difference to the total score and center
            this pair at 1,500. These relative ratings apply only to this series. The estimate for{' '}
            {shortName(a, models)} minus {shortName(b, models)} is {Math.round(ratings[a] - ratings[b])}{' '}
            points, with a 95% paired bootstrap interval of{' '}
            {deltaCI.map((x) => (x == null ? 'unbounded' : Math.round(x))).join(' to ')}.{' '}
            <a href="#methodology">Methodology ↗</a>
          </p>
        </details>
      </section>
      <div className="archiveTitle">
        <h2>
          Game replays <span className="counter">{view.length}</span>
        </h2>
        <a href={base + 'results/duel.json'} download>
          <Download size={15} />
          Game logs
        </a>
      </div>
      <div className="filters">
        <select
          aria-label="Starting stage"
          value={phase}
          onChange={(e) => {
            setPhase(e.target.value)
            setPage(0)
          }}
        >
          <option value="All">All stages</option>
          {['Opening', 'Middle', 'Late'].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <select
          aria-label="Winner"
          value={winner}
          onChange={(e) => {
            setWinner(e.target.value)
            setPage(0)
          }}
        >
          <option value="All">All results</option>
          {pair.map((id) => (
            <option value={id} key={id}>
              {shortName(id, models)} wins
            </option>
          ))}
          <option value="draw">Draws</option>
        </select>
        <button className="secondary" disabled={!view.length} onClick={randomReplay}>
          <Shuffle />
          Random replay
        </button>
      </div>
      <div className="replayRows">
        <div className="rowLabels">
          <span>Game</span>
          <span>Start</span>
          <span>Red</span>
          <span>Yellow</span>
          <span>Result</span>
          <span>First error</span>
          <span />
        </div>
        {view.slice(page * pageSize, (page + 1) * pageSize).map(({ g, id }) => {
          const error = Math.min(...Object.values(g.firstError)),
            url = '#arena?duel=' + id
          return (
            <div key={id} className="gameRow">
              <b>#{String(id).padStart(3, '0')}</b>
              <span>
                {stage(g.start.length)} <small>· {g.start.length}</small>
              </span>
              {g.pair.map((p, i) => (
                <span key={p} className="participant">
                  <i className={'dot side' + i} />
                  {shortName(p, models)}
                </span>
              ))}
              <span className="winner">
                {g.winner ? (
                  <>
                    <i className={'dot side' + g.pair.indexOf(g.winner)} />
                    {shortName(g.winner, models)} won
                  </>
                ) : (
                  'Draw'
                )}
              </span>
              <span className="firstMistake">
                {Number.isFinite(error) ? (
                  <a
                    href={url + '&ply=' + (error - 1)}
                    title="Review the position before the first error"
                  >
                    Move {error}
                  </a>
                ) : (
                  '—'
                )}
              </span>
              <a className="secondary" aria-label={'Replay game ' + id} href={url}>
                <Play />
                Replay
              </a>
            </div>
          )
        })}
        {!view.length && <p className="empty">No games match these filters.</p>}
      </div>
      {pages > 1 && (
        <div className="pagination">
          <button
            className="secondary"
            disabled={!page}
            onClick={() => setPage(page - 1)}
            aria-label="Previous page"
          >
            <ArrowLeft />
          </button>
          <select aria-label="Replay page" value={page} onChange={(e) => setPage(+e.target.value)}>
            {Array.from({ length: pages }, (_, i) => (
              <option key={i} value={i}>
                Page {i + 1} / {pages}
              </option>
            ))}
          </select>
          <button
            className="secondary"
            disabled={page >= pages - 1}
            onClick={() => setPage(page + 1)}
            aria-label="Next page"
          >
            <ArrowRight />
          </button>
        </div>
      )}
    </main>
  )
}
