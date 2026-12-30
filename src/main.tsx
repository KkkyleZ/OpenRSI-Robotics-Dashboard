import { TransferNumeral } from './Signature'
import { asset } from './assets'
import { useState, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowDown, ArrowUp, ArrowUpRight, ChevronDown, Menu, Play, X } from 'lucide-react'
import { dashboard, opening, runs, tracks, trackKeys, type Task, type Track } from './archive'
import { Scan } from './Scan'
import { sound, tick, sweep } from './audio'
import { Explorer } from './Explorer'
import { Replay, Modal } from './Replay'
import { Other } from './Other'
import { Overview } from './Tracks'
import './style.css'
import { Gallery } from './Gallery'
import './motion.css'
import './gallery.css'
import './signature.css'
import './studio.css'
import './tracks.css'
import './demos.css'
import './trials.css'

function Brand() {
  return (
    <a
      className="brand"
      href="#real2sim"
      onClick={() => jump('top')}
      aria-label="OpenRSI Foundation · Robotics home"
    >
      <img src={asset('./brand-mark.svg')} width="40" height="40" className="mark" alt="" />
      <b>
        OpenRSI<small>Foundation</small>
      </b>
      <span>Robotics</span>
    </a>
  )
}
function Header({ track }: { track: Track }) {
  const [audio, setAudio] = useState(false),
    [menu, setMenu] = useState(false)
  return (
    <header
      onKeyDown={(e) => {
        if (e.key === 'Escape') setMenu(false)
      }}
    >
      <div className="wrap nav">
        <Brand />
        <nav className={menu ? 'open' : ''} id="nav" aria-label="Benchmark tracks">
          {trackKeys.map((k) => (
            <a
              key={k}
              aria-current={track === k ? 'page' : undefined}
              href={'#' + k}
              onClick={() => {
                setMenu(false)
                sweep()
                jump('top')
              }}
            >
              {tracks[k].title}
            </a>
          ))}
        </nav>
        <div className="end">
          <button
            className="icon sound"
            onClick={() => {
              sound(!audio)
              setAudio(!audio)
              tick(true)
            }}
            aria-label="Interface sounds"
            aria-pressed={audio}
            title={audio ? 'Mute interface sounds' : 'Enable interface sounds'}
          >
            {[5, 12, 19, 9, 15, 6].map((h, i) => (
              <i key={i} style={{ height: h, animationDelay: i * -0.15 + 's' }} />
            ))}
          </button>
          <span className="divider" />
          <a
            className="git"
            href={dashboard}
            target="_blank"
            rel="noreferrer"
            aria-label="GitHub repository"
          >
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor">
              <path d="M12 .3a12 12 0 0 0-3.8 23.38c.6.11.82-.26.82-.58l-.02-2.24c-3.34.73-4.04-1.42-4.04-1.42-.55-1.39-1.34-1.76-1.34-1.76-1.09-.75.08-.74.08-.74 1.2.09 1.84 1.24 1.84 1.24 1.07 1.83 2.81 1.3 3.5 1 .1-.78.42-1.3.76-1.6-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.12-.3-.54-1.52.12-3.17 0 0 1-.32 3.3 1.23A11.53 11.53 0 0 1 12 6.08c1.02 0 2.04.14 3 .4 2.3-1.55 3.3-1.23 3.3-1.23.66 1.65.24 2.87.12 3.17a4.64 4.64 0 0 1 1.24 3.22c0 4.61-2.81 5.63-5.49 5.93.43.38.82 1.11.82 2.24l-.01 3.29c0 .32.21.7.82.58A12 12 0 0 0 12 .3Z" />
            </svg>
            <span>GitHub</span>
            <ArrowUpRight size={14} />
          </a>
          <button
            className="icon hamburger"
            onClick={() => setMenu(!menu)}
            aria-expanded={menu}
            aria-controls="nav"
            aria-label="Tracks"
          >
            {menu ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </div>
    </header>
  )
}
function jump(id: string) {
  document.getElementById(id)?.scrollIntoView({
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
  })
}
function Hero({ track, watch }: { track: Track; watch: () => void }) {
  const t = tracks[track],
    real = track === 'real2sim'
  return (
    <section className={'hero ' + track}>
      <Scan track={track} />
      <div className="wrap">
        <div className="intro">
          <div className="eyebrow">
            <i /> Robotics benchmark <span>/</span> 0{trackKeys.indexOf(track) + 1}
          </div>
          <h1 aria-label={t.title}>
            {Array.from(t.title).map((letter, i) => (
              <span
                data-projection={real && i > 4 ? letter : undefined}
                className={real && i === 4 ? 'turn' : undefined}
                aria-hidden="true"
                key={i}
                style={{ animationDelay: 70 + i * 34 + 'ms' }}
              >
                {letter}
                {real && i === 4 && <TransferNumeral />}
              </span>
            ))}
          </h1>
          <p>{t.blurb}</p>
          <div className="actions">
            <button
              className="primary"
              onClick={() => {
                tick(true)
                if (real) watch()
                else jump('explorer')
              }}
            >
              {real && <Play size={15} fill="currentColor" />}
              {t.action}
              {!real && <ArrowDown size={16} />}
            </button>
            {real ? (
              <button
                className="secondary"
                onClick={() => {
                  tick()
                  jump('gallery')
                }}
              >
                Browse tasks <ArrowDown size={16} />
              </button>
            ) : (
              <a className="secondary" href={t.source} target="_blank" rel="noreferrer">
                Protocol <ArrowUpRight size={16} />
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
const explanations = [
  [
    'What does the agent see?',
    'In these runs, the agent receives a single Work demonstration and the task specification. It builds a MuJoCo scene and submits the model and its bindings. The judge keeps ten other recordings private for replay. There is no separate Test split.',
  ],
  [
    'How is physical replay scored?',
    'K replays measured robot states. D drives the robot with recorded commands. The judge checks the resulting interactions and negative controls where available. The criteria vary by task. Partial credit for a grasp or transfer does not establish full task success. The table task measures motion response only.',
  ],
  [
    'Why can the towel score zero?',
    'In the Ladder2 run, calibration (Cal) checks the match between the simulated robot silhouette and the recorded image. Both towel submissions failed that gate. A zero alone cannot establish whether the simulated gripper lifted the towel.',
  ],
  [
    'What does Look measure?',
    'The Dec 27 P8 archive reports visual similarity for surfaces, objects and the robot separately from the physical score. A missing Look measurement is left blank. A verifier error is excluded from the best score, even when a physical log survives.',
  ],
  [
    'How should I read the curves?',
    'Each point is one submission within a one-hour agent budget. The archives record different runs, with no formal leaderboard. Best so far retains the highest valid score reached. A result may arrive after the submission window closes.',
  ],
]
function Method() {
  return (
    <section id="method" className="section method">
      <div>
        <h2>Methodology</h2>
        <a className="link" href={tracks.real2sim.source} target="_blank" rel="noreferrer">
          Task protocol <ArrowUpRight size={15} />
        </a>
      </div>
      <div>
        {explanations.map(([q, a]) => (
          <details key={q}>
            <summary onClick={() => tick()}>
              {q}
              <ChevronDown size={18} />
            </summary>
            <p>{a}</p>
          </details>
        ))}
      </div>
    </section>
  )
}
function route() {
  const [page, archive, key] = location.hash.slice(1).split('/')
  const track = trackKeys.find((k) => k === page) ?? 'real2sim'
  const run = runs.find((r) => r.id === archive) ?? opening
  return { track, run, task: run.tasks.find((t) => t.id === key) ?? run.tasks[0] }
}
function App() {
  const [{ track, run, task }, setRoute] = useState(route)
  const [modal, setModal] = useState<{ task: Task | null; seconds?: number } | null>(null)
  const [shown, setShown] = useState<{ id: string } | null>(null)
  useEffect(() => {
    const locateGallery = () => {
      if (location.hash === '#gallery')
        requestAnimationFrame(() =>
          document.getElementById('gallery')?.scrollIntoView({ block: 'start', behavior: 'instant' }),
        )
    }
    locateGallery()
    const onChange = () => {
      locateGallery()
      setRoute(route())
      setModal(null)
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  useEffect(() => {
    document.title = tracks[track].title + ' · OpenRSI Robotics'
  }, [track])
  function pick(id: string, archive = run.id) {
    location.hash = 'real2sim/' + archive + '/' + id
  }
  return (
    <div id="top">
      <Header track={track} />
      <main>
        <Hero key={track} track={track} watch={() => setModal({ task: null })} />
        <Overview track={track} />
        <div className="wrap">
          {track === 'real2sim' ? (
            <>
              <Gallery task={task} pick={pick} watch={(task, seconds) => setModal({ task, seconds })} />
              <Explorer
                run={run}
                task={task}
                choose={pick}
                select={(r) => pick(r.tasks.find((t) => t.id === task.id)?.id ?? r.tasks[0].id, r.id)}
                watch={(task, seconds?: number) => setModal({ task, seconds })}
                replay={(task) => {
                  setShown({ id: task.id })
                  jump('replay')
                }}
              />
              <Replay show={shown} />
              <Method />
            </>
          ) : (
            <Other track={track} key={track} />
          )}
        </div>
      </main>
      <footer>
        <div className="wrap">
          <Brand />
          <div>
            <a href="https://openrsi.foundation/" target="_blank" rel="noreferrer">
              OpenRSI Foundation <ArrowUpRight size={14} />
            </a>
            <a href={dashboard} target="_blank" rel="noreferrer">
              Dashboard code <ArrowUpRight size={14} />
            </a>
            <a href={dashboard + '/blob/main/SOURCES.md'} target="_blank" rel="noreferrer">
              Sources & credits <ArrowUpRight size={14} />
            </a>
          </div>
          <button className="icon" aria-label="Back to top" onClick={() => jump('top')}>
            <ArrowUp size={18} />
          </button>
        </div>
      </footer>
      {modal && <Modal {...modal} close={() => setModal(null)} />}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
