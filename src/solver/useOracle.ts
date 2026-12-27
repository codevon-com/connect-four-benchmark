import { useEffect, useRef, useState } from 'react'
export type Evaluation = { seq: string; scores: number[]; ms: number; error?: boolean }
export function useOracle(history: string, done: boolean, accept: (result: Evaluation) => void) {
  const cache = useRef(new Map<string, Evaluation>())
  const [position, update] = useState<Evaluation>()
  const worker = useRef<Worker | null>(null)
  const callback = useRef(accept)
  callback.current = accept
  useEffect(() => {
    const w = new Worker(new URL('../workers/oracle.ts', import.meta.url), { type: 'module' })
    worker.current = w
    w.onmessage = ({ data }: MessageEvent<Evaluation>) => {
      cache.current.set(data.seq, data)
      update(data)
      if (!data.error) callback.current(data)
    }
    w.onerror = () => update({ seq: '!', scores: [], ms: 0, error: true })
    return () => w.terminate()
  }, [])
  useEffect(() => {
    if (!done && !cache.current.has(history)) worker.current?.postMessage(history)
  }, [history, done])
  return done
    ? undefined
    : (cache.current.get(history) ?? (position?.seq === '!' ? position : undefined))
}
