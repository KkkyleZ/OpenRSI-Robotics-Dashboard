import { SectionMark } from './Signature'
import { useEffect, useRef, useState } from 'react'
import {
  ChevronDown,
  Download,
  ArrowUpRight,
  Play,
  Pause,
  Film,
  Box,
  Check,
  Database,
  Info,
  ChartNoAxesCombined,
  X,
} from 'lucide-react'
import { bestOf, downloadCSV, fmt, media, present, runs, type Task, type Run } from './archive'
import { useEntrance } from './entrance'
import { tick } from './audio'

type Key = 'score' | 'peak' | 'look' | 'log'
type Series = { key: Key; name: string; points: (number | null)[]; color: string }
const percent = (v: number) => v * 100 + '%'
function chartData(task: Task): Series[] {
  const raw = task.rounds.map((r) => r.score)
  let prev: number | null = null
  const peak = raw.map((v) => {
    if (v !== null) prev = Math.max(v, prev ?? v)
    return prev
  })
  if (peak.every((p) => p === null))
    return [
      {
        key: 'log',
        name: 'Physical log only',
        points: task.rounds.map((r) => r.physical),
        color: '#7256b2',
      },
    ]
  const series: Series[] = [
    { key: 'score', name: 'Submission', points: raw, color: '#5b6b7e' },
    { key: 'peak', name: 'Best so far', points: peak, color: '#e64a08' },
  ]
  const look = task.rounds.map((r) => r.look)
  if (look.some(present)) series.push({ key: 'look', name: 'Look', points: look, color: '#008477' })
  return series
}
function Curve({ task, frame }: { task: Task; frame: number | null }) {
  const axes = useEntrance<HTMLDivElement>(0.28)
  const [hover, setHover] = useState<number | null>(null)
  const [hidden, setHidden] = useState<Key[]>([])
  const n = task.rounds.length
  const active = chartData(task).map((s) =>
    frame === null ? s : { ...s, points: s.points.map((v, i) => (i <= frame ? v : null)) },
  )
  const shown = active.filter((s) => !hidden.includes(s.key))
  const cursor = frame ?? hover
  const end = frame ?? n - 1
  const x = (i: number) => i / Math.max(1, n - 1)
  const path = (s: Series) =>
    s.points
      .map((v, i) => {
        if (v === null) return ''
        const point = x(i) * 740 + ',' + (1 - v) * 222
        return i === 0 || s.points[i - 1] === null
          ? 'M' + point
          : s.key === 'peak'
            ? 'H' + x(i) * 740 + 'V' + (1 - v) * 222
            : 'L' + point
      })
      .join(' ')
  const step = Math.max(1, Math.ceil((n - 1) / 6))
  const labels = Array.from(
    new Set([
      1,
      ...Array.from({ length: 6 }, (_, i) => step * (i + 1)).filter((t) => t > 1 && t < n - step * 0.42),
      n,
    ]),
  )
  const toggle = (key: Key) => {
    tick()
    if (hidden.includes(key)) setHidden(hidden.filter((k) => key !== k))
    else setHidden(shown.length === 1 ? [] : [...hidden, key])
  }
  return (
    <>
      <div className="legend">
        {active.map((s) => (
          <button
            className={hidden.includes(s.key) ? 'switched-off' : ''}
            aria-pressed={!hidden.includes(s.key)}
            disabled={active.length === 1}
            key={s.key}
            onClick={() => toggle(s.key)}
          >
            <i style={{ color: s.color }} />
            {s.name}
          </button>
        ))}
      </div>
      <div className="axes" ref={axes}>
        <div
          className={frame === null ? 'plot' : 'plot running'}
          tabIndex={0}
          role="slider"
          aria-label="Inspect score by submission"
          aria-valuemin={1}
          aria-valuemax={n}
          aria-valuenow={(cursor ?? n - 1) + 1}
          aria-valuetext={shown.map((s) => s.name + ' ' + fmt(s.points[cursor ?? n - 1])).join(', ')}
          onPointerMove={(e) => {
            const b = e.currentTarget.getBoundingClientRect()
            setHover(
              Math.max(0, Math.min(n - 1, Math.round(((e.clientX - b.left) / b.width) * (n - 1)))),
            )
          }}
          onPointerLeave={() => setHover(null)}
          onBlur={() => setHover(null)}
          onKeyDown={(e) => {
            if (!['ArrowLeft', 'ArrowRight', 'Escape', 'Home', 'End'].includes(e.key)) return
            e.preventDefault()
            if (e.key === 'Escape') setHover(null)
            else if (e.key === 'Home' || e.key === 'End') setHover(e.key === 'End' ? n - 1 : 0)
            else
              setHover(
                Math.min(
                  n - 1,
                  Math.max(
                    0,
                    (hover ?? (e.key === 'ArrowLeft' ? n : -1)) + (e.key === 'ArrowLeft' ? -1 : 1),
                  ),
                ),
              )
          }}
        >
          {[1, 0.75, 0.5, 0.25, 0].map((v) => (
            <div key={v} className="gridline" style={{ top: percent(1 - v) }}>
              <span>{v.toFixed(2)}</span>
            </div>
          ))}
          {labels.map((v) => (
            <span key={v} className="xtick" style={{ left: percent(x(v - 1)) }}>
              {v}
            </span>
          ))}
          <div
            className="lines"
            onAnimationEnd={(e) => {
              if (e.animationName === 'plotIn') axes.current?.classList.add('drawn')
            }}
          >
            <svg viewBox="0 0 740 222" preserveAspectRatio="none" aria-hidden="true">
              <defs>
                <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
                  <stop stopColor="#ff7431" stopOpacity=".2" />
                  <stop offset="1" stopColor="#ff7431" stopOpacity=".005" />
                </linearGradient>
              </defs>
              {shown.map((s) => (
                <g key={s.key}>
                  {s.key === 'peak' && s.points.some(present) && (
                    <path
                      d={path(s) + ' L740,222 L' + x(s.points.findIndex(present)) * 740 + ',222 Z'}
                      fill="url(#fill)"
                      className="shade"
                    />
                  )}
                  <path
                    d={path(s)}
                    pathLength="1"
                    className="trace"
                    fill="none"
                    stroke={s.color}
                    strokeWidth={s.key === 'peak' ? 2.3 : 1.6}
                    vectorEffect="non-scaling-stroke"
                    strokeLinejoin="round"
                  />
                </g>
              ))}
            </svg>
            {shown.map((s) =>
              s.points.map(
                (v, i) =>
                  v !== null &&
                  (s.key !== 'peak' || i === end) && (
                    <i
                      key={s.key + i}
                      className={'point ' + (i === end && s.key === 'peak' ? 'endpoint' : '')}
                      style={{ left: percent(x(i)), top: percent(1 - v), background: s.color }}
                    />
                  ),
              ),
            )}
          </div>
          {cursor !== null && (
            <div className="guide" style={{ left: percent(x(cursor)) }}>
              {shown.map((s) => {
                const v = s.points[cursor]
                return v !== null ? (
                  <i
                    key={s.key}
                    className="point"
                    style={{ top: percent(1 - v), background: s.color }}
                  />
                ) : null
              })}
              <div className={'tip ' + (x(cursor) > 0.5 ? 'before' : '')}>
                <strong>Submission {cursor + 1}</strong>
                {shown.map((s) => (
                  <div key={s.key}>
                    {s.name}{' '}
                    <b
                      style={{
                        color: s.key === 'peak' ? 'var(--rust)' : s.key === 'look' ? '#057267' : s.color,
                      }}
                    >
                      {fmt(s.points[cursor])}
                    </b>
                  </div>
                ))}
                {task.rounds[cursor].status !== 'completed' && <small>Verifier error</small>}
              </div>
            </div>
          )}
        </div>
        <div className="xlabel">Submission</div>
      </div>
    </>
  )
}
function Chart({ task, watch }: { task: Task; watch: () => void }) {
  const [frame, setFrame] = useState<number | null>(null)
  const [playing, setPlaying] = useState(false)
  const count = task.rounds.length
  useEffect(() => {
    if (!playing) return
    const advance = window.setInterval(
      () => {
        setFrame((v) => (v === null ? 0 : v + 1 >= count ? null : v + 1))
      },
      Math.min(1300, Math.max(200, 9300 / count)),
    )
    return () => window.clearInterval(advance)
  }, [playing, count])
  useEffect(() => {
    if (playing && frame === null) setPlaying(false)
  }, [frame, playing])
  function animate() {
    tick(true)
    if (frame === null) setFrame(0)
    setPlaying(!playing)
  }
  const values = task.rounds.slice(0, (frame ?? count - 1) + 1).map((r) => r.score)
  const best = bestOf(values)
  const first = values[0],
    peakRound = values.indexOf(best) + 1
  return (
    <article className="chart panel">
      <div className="chart-heading">
        <div>
          <h3>
            <ChartNoAxesCombined size={19} />
            Score progression
          </h3>
          <p>
            {task.name} <span>/</span> {task.rounds.length} submissions
          </p>
        </div>
        <div className="chart-keys">
          {frame !== null && (
            <button
              className="icon"
              aria-label="Show full curve"
              onClick={() => {
                setPlaying(false)
                setFrame(null)
              }}
            >
              <X size={15} />
            </button>
          )}
          <button
            className="mini"
            onClick={animate}
            aria-label={playing ? 'Pause curve' : 'Play curve'}
            aria-pressed={playing}
          >
            {playing ? <Pause size={11} fill="currentColor" /> : <Play size={11} fill="currentColor" />}
            <span>{playing ? 'Pause' : frame === null ? 'Play curve' : 'Resume'}</span>
          </button>
          <button className="mini" onClick={watch} aria-label="Work video">
            <Film size={14} />
            <span>Work video</span>
          </button>
        </div>
      </div>
      <div className="metric">
        <strong key={fmt(best)}>{fmt(best)}</strong>
        <div>
          <span>
            {best === null
              ? frame === null
                ? 'No valid score'
                : 'No score yet'
              : task.response
                ? 'Best response'
                : 'Best score'}
          </span>
          {best !== null && (
            <small>
              Round {peakRound}
              {first !== null && best > first && <em>+{fmt(best - first)}</em>}
            </small>
          )}
        </div>
      </div>
      <Curve task={task} frame={frame} />
      <p className="note">
        <Info size={15} />
        {task.note}
      </p>
    </article>
  )
}
function RunMenu({ current, select }: { current: Run; select: (run: Run) => void }) {
  const [open, set] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    function close(e: Event) {
      if (!ref.current?.contains(e.target as Node)) set(false)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('focusin', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('focusin', close)
    }
  }, [])
  return (
    <div
      className="runs"
      ref={ref}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          set(false)
          ref.current?.querySelector('button')?.focus()
        }
      }}
    >
      <button
        className="subtle"
        onClick={() => {
          tick()
          set(!open)
        }}
        aria-expanded={open}
        aria-label={'Choose archive, ' + current.label + ', ' + current.date}
      >
        <Database size={15} />
        {current.date}
        <ChevronDown size={15} />
      </button>
      {open && (
        <div className="dropdown">
          <span className="label">Run archive</span>
          {runs.map((r) => (
            <button
              key={r.id}
              onClick={() => {
                select(r)
                set(false)
                tick(true)
              }}
            >
              <span>
                {r.label}
                <small>
                  {r.date} · {r.tasks.length} tasks
                </small>
              </span>
              {current === r && <Check size={17} />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
export function Explorer({
  run,
  select,
  task,
  choose,
  watch,
}: {
  run: Run
  select: (run: Run) => void
  task: Task
  choose: (id: string) => void
  watch: (task: Task) => void
}) {
  const taskPanel = useEntrance<HTMLDivElement>(0.15)
  const [expanded, setExpanded] = useState(false)
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const parent = list.current,
      child = parent?.querySelector<HTMLElement>('[aria-pressed=true]')
    if (child && parent && parent.scrollWidth > parent.clientWidth)
      parent.scrollLeft += child.getBoundingClientRect().left - parent.getBoundingClientRect().left - 8
  }, [task])
  const n = run.tasks.reduce((a, t) => a + t.rounds.length, 0)
  return (
    <section className="section" id="explorer">
      <div className="heading">
        <h2>
          <SectionMark kind="curves" />
          Run explorer
        </h2>
        <span className="archive">Archive · {run.id === 'dec19' ? 'Ladder2' : 'P8'}</span>
        <div className="controls">
          <RunMenu current={run} select={select} />
          <button
            className="subtle square"
            onClick={() => {
              tick()
              downloadCSV(run)
            }}
            title="Download archive as CSV"
            aria-label="Download archive as CSV"
          >
            <Download size={16} />
          </button>
        </div>
      </div>
      <div className="workbench">
        <div className="panel task-panel" ref={taskPanel}>
          <div className="task-top">
            <h3>
              <Box size={19} />
              Tasks <span>{run.tasks.length}</span>
            </h3>
            <small>Best score</small>
          </div>
          <div className="task-list" ref={list}>
            {run.tasks.map((t, i) => (
              <button
                key={t.id}
                className="task"
                data-id={t.id}
                style={{ animationDelay: i * 52 + 'ms' }}
                aria-pressed={task.id === t.id}
                onClick={() => {
                  tick()
                  choose(t.id)
                }}
              >
                <img width="62" height="44" src={media(t.id)} alt="" />
                <div>
                  <b>{t.name}</b>
                  <small>
                    {t.id}
                    {t.response ? ' · Response only' : ''}
                  </small>
                </div>
                <span className="value">{fmt(bestOf(t.rounds.map((r) => r.score)))}</span>
              </button>
            ))}
          </div>
        </div>
        <Chart key={run.id + task.id} task={task} watch={() => watch(task)} />
      </div>
      <div className="under">
        <span>
          {run.id === 'dec19' ? 'Ladder2' : 'P8'} · {run.model}
        </span>
        <span>{n} submissions</span>
        <span>1 hour per task</span>
        <button
          onClick={() => {
            tick()
            setExpanded(!expanded)
          }}
          aria-expanded={expanded}
        >
          Submission log {expanded ? <X size={14} /> : <ChevronDown size={15} />}
        </button>
      </div>
      {expanded && (
        <div className="panel log">
          <div className="logTitle">
            <h3>{task.name}</h3>
            <a href={run.source} target="_blank" rel="noreferrer">
              Source <ArrowUpRight size={14} />
            </a>
          </div>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Submission</th>
                  <th>Status</th>
                  <th>{task.response ? 'Response' : 'Score'}</th>
                  {run.id === 'dec27' && (
                    <>
                      <th>Physical log</th>
                      <th>Look</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {task.rounds.map((r, i) => (
                  <tr key={i}>
                    <td>{i + 1}</td>
                    <td>{r.status === 'completed' ? 'Completed' : 'Verifier error'}</td>
                    <td>{fmt(r.score)}</td>
                    {run.id === 'dec27' && (
                      <>
                        <td>{fmt(r.physical)}</td>
                        <td>{fmt(r.look)}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  )
}
