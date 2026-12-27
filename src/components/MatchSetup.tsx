import { useEffect, useRef, useState } from 'react'
import { X, Play } from 'lucide-react'
import { nameOf, type Model } from '../benchmark/catalog'
import { Disc } from './BoardView'
export type Pair = [string, string]
export function Options({ models }: { models: Model[] }) {
  return (
    <>
      {['human', ...models.map((m) => m.id), 'oracle', 'random'].map((x) => (
        <option key={x} value={x}>
          {nameOf(x, models)}
        </option>
      ))}
    </>
  )
}
export function MatchSetup({
  models,
  close,
  start,
  pair,
}: {
  models: Model[]
  close: () => void
  start: (p: Pair) => void
  pair: Pair
}) {
  const [draft, set] = useState<Pair>(pair)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  return (
    <dialog ref={dialog} onCancel={close} aria-label="New match">
      <div className="sectionHead">
        <h2>New match</h2>
        <button onClick={close} aria-label="Close">
          <X />
        </button>
      </div>
      <div className="presets">
        {(['human', 'watch'] as const).map((id, i) => (
          <button
            key={id}
            className={draft.includes('human') === !i ? 'active' : ''}
            onClick={() => set(i ? [models[1]?.id ?? 'oracle', models[0].id] : ['human', models[0].id])}
          >
            {i ? 'Watch AI vs AI' : 'Play as human'}
          </button>
        ))}
      </div>
      {draft.map((player, i) => (
        <label key={i}>
          <Disc side={i} />
          {i ? 'Yellow' : 'Red'}
          <select
            value={player}
            onChange={(e) => set(i ? [draft[0], e.target.value] : [e.target.value, draft[1]])}
          >
            <Options models={models} />
          </select>
        </label>
      ))}
      <button className="primary" onClick={() => start(draft)}>
        <Play fill="currentColor" />
        Start match
      </button>
    </dialog>
  )
}
