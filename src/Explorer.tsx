import { SectionMark } from './Signature'
import { Fragment, useEffect, useRef, useState } from 'react'
import {
  ChevronDown,
  Download,
  ArrowUpRight,
  Play,
  Pause,
  Film,
  Check,
  Database,
  Info,
  X,
} from 'lucide-react'
import { bestOf, downloadCSV, fmt, media, present, runs, type Task, type Run } from './archive'
import { useEntrance } from './entrance'
import { tick } from './audio'
import { filmed } from './catalog'
import { Annotated, Term, glossary } from './Term'
import { Who } from './Tracks'

type Key = 'score' | 'peak' | 'look' | 'log'
type Series = { key: Key; name: string; points: (number | null)[]; color: string }
const percent = (v: number) => v * 100 + '%'
const capital = (word: string) => word[0].toUpperCase() + word.slice(1)
// A quiet tile in place of a thumbnail, for a task without a Work clip.
const blank =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="62" height="44"><defs><pattern id="h" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(25)"><path d="M0 0V5" stroke="#c6cdd5"/></pattern></defs><rect width="62" height="44" fill="#f4f6f8"/><rect width="62" height="44" fill="url(#h)"/></svg>',
  )
function chartData(task: Task, unit: string): Series[] {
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
    { key: 'score', name: capital(unit), points: raw, color: '#5b6b7e' },
    { key: 'peak', name: 'Best so far', points: peak, color: '#e64a08' },
  ]
  const look = task.rounds.map((r) => r.look)
  if (look.some(present)) series.push({ key: 'look', name: 'Look', points: look, color: '#008477' })
  return series
}
// Tiny submission histories use the same 0–1 scale as the plot. Gaps remain gaps.
function History({ task }: { task: Task }) {
  const points = task.rounds.map((r) => r.score)
  if (!points.some(present)) return <i className="history-gap" aria-hidden="true" />
  const x = (i: number) => (i * 74) / Math.max(1, points.length - 1)
  return (
    <svg className="micro-history" viewBox="0 0 74 26" aria-hidden="true" fill="none">
      <path
        d={points
          .map((v, i) =>
            v === null
              ? ''
              : (i === 0 || points[i - 1] === null ? 'M' : 'L') + x(i) + ',' + (24 - 22 * v),
          )
          .join(' ')}
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
      {points.map((v, i) =>
        v === null ? null : (
          <circle
            key={i}
            fill="currentColor"
            cx={x(i)}
            cy={24 - 22 * v}
            r={points.length < 10 ? 1.7 : 1}
          />
        ),
      )}
    </svg>
  )
}
function Curve({ task, frame, unit }: { task: Task; frame: number | null; unit: string }) {
  const axes = useEntrance<HTMLDivElement>(0.28)
  const [hover, setHover] = useState<number | null>(null)
  const [hidden, setHidden] = useState<Key[]>([])
  const n = task.rounds.length
  const active = chartData(task, unit).map((s) =>
    frame === null ? s : { ...s, points: s.points.map((v, i) => (i <= frame ? v : null)) },
  )
  const shown = active.filter((s) => !hidden.includes(s.key))
  const cursor = frame ?? hover
  const peaks = shown.find((s) => s.key === 'peak')?.points ?? []
  const record = bestOf(peaks)
  const recordAt = record === null ? -1 : peaks.indexOf(record)
  const abovePeak =
    record !== null &&
    record > 0.25 &&
    shown.some((series) =>
      series.points.some((v, i) => v !== null && v > record && Math.abs(i - recordAt) <= n * 0.18),
    )
  const cursorHeight = cursor === null ? null : bestOf(shown.map((s) => s.points[cursor]))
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
          <Fragment key={s.key}>
            <button
              className={hidden.includes(s.key) ? 'switched-off' : ''}
              aria-pressed={!hidden.includes(s.key)}
              disabled={active.length === 1}
              onClick={() => toggle(s.key)}
            >
              <i style={{ color: s.color }} />
              {s.name}
            </button>
            {(s.key === 'look' || s.key === 'log') && <Term k={s.key} below />}
          </Fragment>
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
                  <stop stopColor="#ff7832" stopOpacity=".16" />
                  <stop offset="1" stopColor="#ff7431" stopOpacity=".005" />
                </linearGradient>
              </defs>
              {shown.map((s) => (
                <g key={s.key}>
                  {s.key === 'peak' && s.points.some(present) && (
                    <path
                      d={
                        path(s) +
                        ' L' +
                        x(end) * 740 +
                        ',222 L' +
                        x(s.points.findIndex(present)) * 740 +
                        ',222 Z'
                      }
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
                  (s.key !== 'peak' || i === recordAt || (i === end && frame !== null)) && (
                    <i
                      key={s.key + i}
                      className={'point ' + (i === recordAt && s.key === 'peak' ? 'endpoint' : '')}
                      style={{ left: percent(x(i)), top: percent(1 - v), background: s.color }}
                    />
                  ),
              ),
            )}
          </div>
          {record !== null && recordAt >= 0 && cursor === null && record > 0 && (
            <div
              className={
                'record-mark' + (abovePeak ? ' below' : '') + (x(recordAt) > 0.76 ? ' align-right' : '')
              }
              style={{ left: percent(x(recordAt)), top: percent(1 - record) }}
              aria-hidden="true"
            >
              <span>
                #{recordAt + 1} · {fmt(record)}
              </span>
            </div>
          )}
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
              <div
                className={
                  'tip ' +
                  (x(cursor) > 0.5 ? 'before' : '') +
                  (cursorHeight !== null && cursorHeight > 0.52 ? ' low' : '')
                }
              >
                <strong>
                  {capital(unit)} {cursor + 1}
                </strong>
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
        <div className="xlabel">{capital(unit)}</div>
      </div>
    </>
  )
}
function Chart({ task, unit, watch }: { task: Task; unit: string; watch?: () => void }) {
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
          <h3>{task.name}</h3>
          <p>
            {task.id} <span>/</span>{' '}
            {frame === null
              ? task.rounds.length + ' ' + unit + 's'
              : 'Round ' + (frame + 1) + ' of ' + task.rounds.length}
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
          {watch && (
            <button className="mini" onClick={watch} aria-label="Work video" title={glossary.work}>
              <Film size={14} />
              <span>Work video</span>
            </button>
          )}
        </div>
      </div>
      <div
        className={
          frame !== null && frame > 0 && best !== null && peakRound === frame + 1
            ? 'metric improved'
            : 'metric'
        }
      >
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
      <Curve task={task} frame={frame} unit={unit} />
      <p className="note">
        <Info size={15} />
        <span>
          <Annotated text={task.note} />
        </span>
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
                <small className="about">{r.about}</small>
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
    if (!child || !parent) return
    const item = child.getBoundingClientRect(),
      box = parent.getBoundingClientRect()
    if (parent.scrollWidth > parent.clientWidth) parent.scrollLeft += item.left - box.left - 8
    // A long list scrolls inside its panel. Bring the chosen task into view without moving the page.
    if (item.top < box.top) parent.scrollTop += item.top - box.top
    else if (item.bottom > box.bottom) parent.scrollTop += item.bottom - box.bottom
  }, [task])
  // A phone scrolls the tasks sideways and a long list scrolls down. Fade the edge while more wait there.
  const [more, setMore] = useState(false)
  function edge() {
    const el = list.current
    if (el)
      setMore(
        el.scrollWidth - el.clientWidth - el.scrollLeft > 4 ||
          el.scrollHeight - el.clientHeight - el.scrollTop > 4,
      )
  }
  useEffect(() => {
    edge()
    window.addEventListener('resize', edge)
    return () => window.removeEventListener('resize', edge)
  }, [run])
  const n = run.tasks.reduce((a, t) => a + t.rounds.length, 0)
  return (
    <section className="section" id="explorer">
      <div className="heading">
        <h2>
          <SectionMark kind="curves" />
          Run explorer
        </h2>
        <Who track="real2sim" model={run.model} />
        <span className="archive">
          Archive ·{' '}
          <Term text={run.about} below>
            {run.short}
          </Term>
        </span>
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
      {run.flagged && (
        <p className="note archive-note">
          <Info size={15} />
          <span>{run.about}</span>
        </p>
      )}
      <div className="workbench">
        <div
          className="panel task-panel"
          ref={taskPanel}
          data-more={more}
          data-long={run.tasks.length > 7}
        >
          <div className="task-top">
            <h3>
              Tasks <span>{run.tasks.length}</span>
            </h3>
            <small>Best score</small>
          </div>
          <div className="task-list" ref={list} onScroll={edge}>
            {run.tasks.map((t, i) => (
              <Fragment key={t.id}>
                {t.response && !run.tasks[i - 1]?.response && (
                  <div className="task-apart">
                    Response only <span>Not a reconstruction score</span>
                  </div>
                )}
                <button
                  className={t.response ? 'task response' : 'task'}
                  data-id={t.id}
                  style={{ animationDelay: i * 52 + 'ms' }}
                  aria-pressed={task.id === t.id}
                  onClick={() => {
                    tick()
                    choose(t.id)
                  }}
                >
                  {filmed(t.id) ? (
                    <img width="62" height="44" src={media(t.id)} alt="" />
                  ) : (
                    <img width="62" height="44" src={blank} alt="" className="no-clip" />
                  )}
                  <div>
                    <b>{t.name}</b>
                    <small>
                      {t.id}
                      {t.response ? ' · Response only' : ''}
                    </small>
                  </div>
                  <History task={t} />
                  <span className="value">{fmt(bestOf(t.rounds.map((r) => r.score)))}</span>
                </button>
              </Fragment>
            ))}
          </div>
        </div>
        <Chart
          key={run.id + task.id}
          task={task}
          unit={run.unit}
          watch={filmed(task.id) ? () => watch(task) : undefined}
        />
      </div>
      <div className="under">
        <span>
          <Term text={run.about}>{run.short}</Term> · {run.model}
        </span>
        <span>
          {n} {run.unit}s
        </span>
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
          {run.look && (
            <p className="fine terms">
              {glossary.log} {glossary.look}
            </p>
          )}
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>{capital(run.unit)}</th>
                  <th>Status</th>
                  <th>{task.response ? 'Response' : 'Score'}</th>
                  {run.look && (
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
                    {run.look && (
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
