import { messages } from '../i18n'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Plus,
  Share2,
  ArrowLeftRight,
  ChevronDown,
  Maximize,
  Minimize,
  StepBack,
  StepForward,
  Play,
  Pause,
  RotateCcw,
  Check,
  Clock3,
} from 'lucide-react'
import { type Decision, type Player, loadNetwork, random, oracle, human } from '../players'
import { nameOf, shortName, type Model, type Match, type Move, ms, num } from '../benchmark/catalog'
import { Board, rng } from '../game/board'
import { type Evaluation, useOracle } from '../solver/useOracle'
import { Insights } from '../components/Insights'
import { BoardView, Disc } from '../components/BoardView'
import { Options, MatchSetup, type Pair } from '../components/MatchSetup'

function build(seq: string, record?: Match) {
  return [...seq].map((ch, i): Move => record?.moves[i - record.start.length] ?? { c: +ch - 1 })
}
function position(moves: Move[], ply: number) {
  return moves
    .slice(0, ply)
    .map((m) => m.c + 1)
    .join('')
}
function initial(models: Model[], games: Match[], query: URLSearchParams) {
  const p = query.get('p'),
    game = query.get('game')
  const duel = query.get('duel')
  const match =
    p == null ? games[duel != null ? Number(duel) - 1 : game == null ? 1 : Number(game)] : undefined
  const at = query.has('ply') ? Number(query.get('ply')) : null
  if (match)
    return {
      pair: match.pair,
      moves: build(match.seq, match),
      ply:
        at !== null && Number.isInteger(at)
          ? Math.max(0, Math.min(match.seq.length, at))
          : game === null && duel === null
            ? Math.min(18, match.seq.length)
            : match.start.length,
      duel: duel == null ? null : Number(duel),
      record: true,
    }
  const pair: Pair = [query.get('red') || models[0].id, query.get('yellow') || 'oracle']
  try {
    if (!pair.every((x) => nameOf(x, models))) throw Error()
    const b = Board.from(p ?? '')
    return { pair, moves: build(b.serialize()), ply: b.ply, record: false }
  } catch {
    return { pair: [models[0].id, 'oracle'] as Pair, moves: [], ply: 0, record: false, invalid: true }
  }
}
declare global {
  interface Window {
    render_game_to_text?: () => string
    advanceTime?: (ms: number) => void
  }
}
export function Arena({
  models,
  games,
  query,
}: {
  models: Model[]
  games: Match[]
  query: URLSearchParams
}) {
  const [init] = useState(() => initial(models, games, query))
  const duel = 'duel' in init ? init.duel : null
  const [pair, setPair] = useState<Pair>(init.pair)
  const [moves, setMoves] = useState<Move[]>(init.moves)
  const [ply, setPly] = useState(init.ply)
  const [record, setRecord] = useState(init.record)
  const [playing, run] = useState(false),
    [speed, setSpeed] = useState(1),
    [analysis, toggle] = useState(true)
  const [animate, fall] = useState(false),
    [setup, showSetup] = useState(false),
    [shared, share] = useState(false)
  const [failure, fail] = useState(init.invalid ? 'Invalid position link. Started a new board.' : '')
  const [single, step] = useState(false)
  const [fullscreen, expand] = useState(false)
  const [players, setPlayers] = useState<Record<string, Player>>({ random, human, oracle })
  const seq = position(moves, ply)
  const b = useMemo(() => Board.from(seq), [seq])
  const active = pair[b.turn],
    watching = ply < moves.length
  const humanTurn = !b.done && active === 'human'
  const network = models.find((m) => m.id === active) ?? models.find((m) => pair.includes(m.id))
  const rand = useRef(rng(Date.now()))
  useEffect(() => {
    let current = true
    for (const m of models.filter((m) => pair.includes(m.id) && !players[m.id])) {
      loadNetwork(m)
        .then((p) => {
          if (current) setPlayers((prev) => ({ ...prev, [p.id]: p }))
        })
        .catch(() => {
          if (current) fail('Network unavailable. Reload to retry.')
        })
    }
    return () => {
      current = false
    }
  }, [models, pair])
  const evaluation = useOracle(seq, b.done, (data: Evaluation) => {
    setMoves((history) => {
      const i = data.seq.length
      if (!history[i] || history[i].scores || position(history, i) !== data.seq) return history
      return history.map((m, j) => (j === i ? { ...m, scores: data.scores } : m))
    })
  })
  const recorded = moves[ply]?.scores
  const solved = recorded
    ? { scores: recorded, ms: moves[ply].ms ?? 0 }
    : evaluation?.error
      ? undefined
      : evaluation
  const preview = useMemo(
    () => (b.done || !network ? null : players[network.id]?.choose({ board: b, random: rand.current })),
    [players, b, network],
  )
  function pause() {
    run(false)
    step(false)
  }
  function go(n: number) {
    pause()
    fall(false)
    setPly(Math.max(0, Math.min(n, moves.length)))
  }
  function start(next: Pair, autoplay = true) {
    rand.current = rng(Date.now())
    setPair(next)
    setPly(0)
    setMoves([])
    fall(false)
    setRecord(false)
    showSetup(false)
    step(false)
    run(autoplay)
    fail('')
  }
  function put(decision: Decision) {
    if (!b.canPlay(decision.c)) return
    setMoves([...moves.slice(0, ply), { c: decision.c, ms: decision.ms, scores: solved?.scores }])
    setPly(ply + 1)
    fall(true)
    step(false)
  }
  const turnStart = useRef(performance.now())
  useEffect(() => {
    turnStart.current = performance.now()
  }, [seq, pair])
  function advance() {
    if (b.done) return
    if (watching) {
      fall(true)
      setPly(ply + 1)
      step(false)
      return
    }
    if (humanTurn) {
      step(false)
      return
    }
    const choice =
      active === network?.id
        ? preview
        : players[active]?.choose({ board: b, random: rand.current, oracle: solved })
    if (choice) put(choice)
    else if (evaluation?.error) {
      pause()
      fail('Oracle unavailable. Reload to retry.')
    }
  }
  const ready = watching || active === 'random' || (active === 'oracle' ? !!evaluation : !!preview)
  const delay = 1250 / speed
  const tick = useRef(0)
  useEffect(() => {
    if (b.done) {
      pause()
      return
    }
    if ((!playing && !single) || (!watching && humanTurn) || !ready) return
    tick.current = performance.now()
    const id = setTimeout(advance, single ? 0 : delay)
    return () => clearTimeout(id)
  }, [ply, b, ready, playing, single, delay, humanTurn, watching, active])
  function play() {
    if (playing) {
      pause()
      return
    }
    if (b.done) {
      setPly(duel && record ? games[duel - 1].start.length : 0)
      fall(false)
    }
    run(true)
  }
  const full = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else if (document.fullscreenEnabled) void document.documentElement.requestFullscreen()
    else expand((v) => !v)
  }, [])
  useEffect(() => {
    function resize() {
      expand(!!document.fullscreenElement)
    }
    document.addEventListener('fullscreenchange', resize)
    return () => document.removeEventListener('fullscreenchange', resize)
  }, [])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        setup ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLInputElement ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey
      )
        return
      if (e.key === 'f') full()
      if (e.key === 'Escape') expand(false)
      if (e.key === 'ArrowLeft') go(ply - 1)
      if (e.key === 'ArrowRight' && !b.done) {
        run(false)
        step(true)
      }
      if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        play()
      }
      if (humanTurn && /^[1-7]$/.test(e.key)) humanMove(+e.key - 1)
    }
    window.addEventListener('keydown', key)
    window.render_game_to_text = () =>
      JSON.stringify({
        columns: '1–7 left to right, rows from bottom',
        seq,
        ply,
        turn: b.turn,
        pair,
        legal: b.legal().map((x) => x + 1),
        winner: b.winner,
        draw: b.drawn,
        playing,
        speed,
        scores: solved?.scores,
        probabilities: preview?.probs,
      })
    window.advanceTime = (dt) => {
      if (playing && ready && (tick.current -= dt) <= performance.now() - delay) advance()
    }
    return () => {
      window.removeEventListener('keydown', key)
      delete window.render_game_to_text
      delete window.advanceTime
    }
  })
  function humanMove(c: number) {
    if (!humanTurn || !b.canPlay(c)) return
    put({ c, ms: performance.now() - turnStart.current })
    run(true)
  }
  async function copy() {
    const url =
      location.href.split('#')[0] +
      '#arena?' +
      new URLSearchParams({ p: seq, red: pair[0], yellow: pair[1] })
    try {
      await navigator.clipboard.writeText(url)
      share(true)
      setTimeout(() => share(false), 2000)
    } catch {
      window.prompt('Copy this position link', url)
    }
  }
  const status = b.done
    ? b.drawn
      ? 'Draw'
      : (b.winner ? 'Yellow' : 'Red') + ' wins'
    : humanTurn && !watching
      ? 'Your move'
      : playing
        ? watching
          ? 'Replay'
          : 'Playing'
        : 'Paused'
  return (
    <main className={'arena' + (fullscreen ? ' expanded' : '')}>
      <div className="titleRow">
        <div className="flex items-center gap-4">
          <h1>Arena</h1>
          <span role="status" className={'status' + (playing || b.done ? ' live' : '')}>
            <i />
            {status}
          </span>
        </div>
        <div className="flex gap-3">
          <button className="secondary" onClick={copy} aria-label="Share position">
            {shared ? <Check /> : <Share2 />}
            <span>{shared ? messages.controls.copied : messages.controls.share}</span>
          </button>
          <button
            className="primary"
            onClick={() => {
              pause()
              showSetup(true)
            }}
          >
            <Plus />
            {messages.controls.start}
          </button>
        </div>
      </div>
      {failure && <p role="alert">{failure}</p>}
      <div className="matchLayout">
        <section className="playArea">
          <div className="players">
            {pair
              .map((id, i) => {
                const model = models.find((m) => m.id === id),
                  last = moves.slice(0, ply).findLast((_, j) => j % 2 === i)
                return (
                  <label key={i} className={'player' + (b.turn === i && !b.done ? ' active' : '')}>
                    <Disc side={i} />
                    <div>
                      <strong>
                        {shortName(id, models)}
                        <ChevronDown size={16} />
                      </strong>
                      <small>
                        {model
                          ? model.report.elo == null
                            ? num(model.report.params) + ' params'
                            : Math.round(model.report.elo) + ' Elo'
                          : id === 'oracle'
                            ? 'Exact search'
                            : id === 'human'
                              ? 'Manual'
                              : 'Uniform'}{' '}
                        <span>
                          <Clock3 />
                          {ms(last?.ms)}
                        </span>
                      </small>
                    </div>
                    <select
                      aria-label={i ? 'Yellow player' : 'Red player'}
                      value={id}
                      onChange={(e) =>
                        start(i ? [pair[0], e.target.value] : [e.target.value, pair[1]], false)
                      }
                    >
                      <Options models={models} />
                    </select>
                  </label>
                )
              })
              .flatMap((x, i) =>
                i
                  ? [
                      <button
                        className="swap"
                        key="swap"
                        aria-label="Swap players"
                        title="Swap players and reset"
                        onClick={() => start([pair[1], pair[0]], false)}
                      >
                        <ArrowLeftRight />
                      </button>,
                      x,
                    ]
                  : [x],
              )}
          </div>
          <BoardView
            board={b}
            scores={analysis ? solved?.scores : undefined}
            onPlay={humanMove}
            enabled={humanTurn}
            animate={animate}
          />
          <div className="controls">
            <button
              aria-label="Restart"
              title="Restart with empty board"
              onClick={() => start(pair, false)}
            >
              <RotateCcw />
            </button>
            <div>
              <button aria-label="Step back" disabled={!ply} onClick={() => go(ply - 1)}>
                <StepBack />
              </button>
              <button
                id="play"
                className="primary"
                onClick={play}
                disabled={single || (!watching && humanTurn && !playing)}
              >
                {playing ? <Pause /> : <Play />}
                {b.done
                  ? messages.controls.replay
                  : playing
                    ? messages.controls.pause
                    : single
                      ? 'Wait'
                      : humanTurn && !watching
                        ? 'Your turn'
                        : messages.controls.play}
              </button>
              <button
                aria-label="Step forward"
                disabled={b.done || (!watching && humanTurn) || single}
                onClick={() => {
                  run(false)
                  step(true)
                }}
              >
                <StepForward />
              </button>
            </div>
            <div className="tools">
              <label>
                {speed}×<ChevronDown />
                <select
                  aria-label="Playback speed"
                  value={speed}
                  onChange={(e) => setSpeed(+e.target.value)}
                >
                  {[0.5, 1, 1.5, 2, 4].map((s) => (
                    <option key={s} value={s}>
                      {s}×
                    </option>
                  ))}
                </select>
              </label>
              <button aria-label="Fullscreen" onClick={full}>
                {fullscreen ? <Minimize /> : <Maximize />}
              </button>
            </div>
          </div>
          {record && duel && (
            <label className="scrub">
              Move {ply} / {moves.length}
              <input
                type="range"
                aria-label="Replay position"
                min="0"
                max={moves.length}
                value={ply}
                onChange={(e) => go(+e.target.value)}
              />
            </label>
          )}
          {duel && record && (
            <div className="duelNav">
              <a href="#duels">← All duels</a>
              <span>
                Game #{duel} / {games.length}
              </span>
              <a href={'#arena?duel=' + (duel % 2 ? duel + 1 : duel - 1)}>Reverse colors</a>
              <a href={'#arena?duel=' + ((duel % games.length) + 1)}>Next →</a>
            </div>
          )}
        </section>
        <Insights
          b={b}
          pair={pair}
          models={models}
          scores={solved?.scores}
          unavailable={!!evaluation?.error}
          analysis={analysis}
          toggle={() => toggle(!analysis)}
          policy={preview?.probs}
          network={network}
          moves={moves}
          go={go}
          saved={record}
        />
      </div>
      {setup && <MatchSetup pair={pair} models={models} start={start} close={() => showSetup(false)} />}
    </main>
  )
}
