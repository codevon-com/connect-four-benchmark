import { useState } from 'react'
import { Board, columns } from '../game/board'
import { distance, invalid } from '../solver'
import { outcome } from '../benchmark/catalog'

export function Disc({ side }: { side: number }) {
  return <span className={'disc side' + side} />
}
type Props = {
  board: Board
  scores?: number[]
  onPlay: (c: number) => void
  enabled: boolean
  animate: boolean
}
export function BoardView({ board: b, scores, onPlay, enabled, animate }: Props) {
  const [hover, setHover] = useState(-1)
  const last = Number(b.serialize().at(-1)) - 1
  return (
    <div className="field" role="group" aria-label="Four in a row">
      {columns.map((c) => {
        const cells = Array.from({ length: 6 }, (_, i) => b.at(c, 5 - i)),
          top = cells.findIndex((x) => x != null)
        const active = enabled && b.canPlay(c),
          score = scores?.[c]
        const hint =
          score == null
            ? ''
            : score === invalid
              ? 'Full'
              : outcome(score) + ' ' + (distance(score, b.ply) ?? '')
        return (
          <button
            className={'lane' + (active ? ' playable' : '')}
            aria-disabled={!active}
            key={c}
            aria-label={'Column ' + (c + 1) + ' ' + hint}
            onMouseEnter={() => setHover(c)}
            onMouseLeave={() => setHover(-1)}
            onClick={() => active && onPlay(c)}
          >
            <span
              className={'number ' + (score == null || score === invalid ? '' : outcome(score))}
              title={hint}
            >
              {c + 1}
            </span>
            {cells.map((v, i) => {
              const fresh = c === last && i === top,
                ghost = active && hover === c && i === (top < 0 ? 5 : top - 1)
              return (
                <span
                  key={i}
                  className={
                    'slot' + (b.highlighted(c, 5 - i) ? ' connected' : '') + (fresh ? ' latest' : '')
                  }
                >
                  {(v !== null || ghost) && (
                    <span
                      className={ghost ? 'ghost' : fresh && animate ? 'fall' : ''}
                      style={{ '--start': -120 * (i + 1) + '%' } as React.CSSProperties}
                    >
                      <Disc side={v ?? b.turn} />
                    </span>
                  )}
                </span>
              )
            })}
          </button>
        )
      })}
    </div>
  )
}
