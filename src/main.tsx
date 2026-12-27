import { messages } from './i18n'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowUpRight, BookOpen, Boxes, Gamepad2, Swords, Trophy } from 'lucide-react'
import { base, catalog, get, repo, type Match, type Duel, type Model } from './benchmark/catalog'
import { Arena } from './pages/Arena'
import { Duels } from './pages/Duels'
import { Research } from './pages/Research'
import '@fontsource-variable/manrope'
import '@fontsource-variable/jetbrains-mono'
import './style.css'
import './research.css'

const nav = [
  ['arena', messages.nav.arena, Gamepad2],
  ['duels', messages.nav.duels, Swords],
  ['leaderboard', messages.nav.leaderboard, Trophy],
  ['models', messages.nav.models, Boxes],
  ['methodology', messages.nav.methodology, BookOpen],
] as const
function App({ models }: { models: Model[] }) {
  const [route, setRoute] = useState(location.hash.slice(1))
  const [archive, setArchive] = useState<{ path: string; games: Match[]; duel?: Duel }>()
  const [error, fail] = useState(false)
  const [path, params] = route.split('?'),
    [page = 'arena', id] = path.split('/')
  const query = new URLSearchParams(params ?? (!page || page === 'arena' ? 'duel=92&ply=18' : ''))
  const section = page === 'model' ? 'models' : page || 'arena'
  const model = models.find((m) => m.id === (query.get('model') || id)) ?? models[0]
  useEffect(() => {
    function change() {
      setRoute(location.hash.slice(1))
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  const series = section === 'duels' || (section === 'arena' && query.has('duel'))
  const source = series ? 'results/duel.json' : model.games
  const games = archive?.path === source ? archive.games : []
  useEffect(() => {
    let alive = true
    fail(false)
    get<Duel | Match[]>(source)
      .then((data) => {
        if (alive)
          setArchive(
            Array.isArray(data)
              ? { path: source, games: data }
              : { path: source, games: data.games, duel: data },
          )
      })
      .catch(() => {
        if (alive) fail(true)
      })
    return () => {
      alive = false
    }
  }, [source])
  useEffect(() => {
    document.title =
      (page === 'model' ? model.name : (nav.find((x) => x[0] === section)?.[1] ?? 'Arena')) +
      ' · FourLab'
  }, [section, model, page])
  return (
    <>
      <header>
        <div className="top">
          <a href="#arena" className="brand">
            <img src={base + 'mark.svg'} alt="" />
            FourLab
          </a>
          <nav>
            {nav.map(([slug, label, Icon]) => (
              <a key={slug} aria-current={section === slug ? 'page' : undefined} href={'#' + slug}>
                <Icon />
                {label}
              </a>
            ))}
          </nav>
          <a className="github" href={repo} target="_blank" rel="noreferrer">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 1a11 11 0 0 0-3.48 21.44c.55.1.75-.24.75-.53v-2.04c-3.06.66-3.71-1.3-3.71-1.3-.5-1.27-1.22-1.6-1.22-1.6-1-.68.07-.67.07-.67 1.1.08 1.69 1.14 1.69 1.14.98 1.68 2.58 1.2 3.21.92.1-.71.38-1.2.7-1.47-2.45-.28-5.02-1.22-5.02-5.44 0-1.2.43-2.19 1.14-2.96-.11-.28-.49-1.4.11-2.92 0 0 .93-.3 3.03 1.13a10.4 10.4 0 0 1 5.51 0c2.1-1.43 3.03-1.13 3.03-1.13.6 1.52.22 2.64.11 2.92.71.77 1.14 1.76 1.14 2.96 0 4.23-2.58 5.16-5.03 5.43.4.35.75 1.02.75 2.06v2.97c0 .29.2.64.76.53A11 11 0 0 0 12 1Z" />
            </svg>
            GitHub
            <ArrowUpRight size={14} />
          </a>
        </div>
      </header>
      {error ? (
        <main role="alert">Results unavailable. Please reload.</main>
      ) : section === 'duels' ? (
        archive?.duel ? (
          <Duels duel={archive.duel} models={models} />
        ) : (
          <main>Loading duels…</main>
        )
      ) : section === 'arena' ? (
        games.length ? (
          <Arena key={route} models={models} games={games} query={query} />
        ) : (
          <main>Loading match…</main>
        )
      ) : (
        <Research page={page} models={models} model={model} games={games} />
      )}
      <footer>
        <span>
          FourLab <b>/</b> Connect Four AI Benchmark
        </span>
        <span>
          <a href={repo}>Source code</a> · <a href={base + 'licenses.txt'}>AGPL-3.0+</a>
        </span>
      </footer>
    </>
  )
}
document.documentElement.lang = messages.locale
const root = createRoot(document.getElementById('root')!)
catalog()
  .then((models) => root.render(<App models={models} />))
  .catch(() => root.render(<main role="alert">Unable to load models. Please reload.</main>))
