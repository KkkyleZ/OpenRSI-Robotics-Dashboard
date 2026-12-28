import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  MoveHorizontal,
  Pause,
  Play,
  Search,
  X,
} from 'lucide-react'
import { media, type Task } from './archive'
import { gallery, facets, position, cue, stamp, type Entry } from './catalog'
import { tick, sweep } from './audio'
import { useEntrance } from './entrance'

const slots = Array.from({ length: 10 }, (_, i) => i)
const slices = [0, 1, 2, 3, 4]
const reduced = '(prefers-reduced-motion: reduce)'
const pad = (i: number) => String(i).padStart(2, '0')
const vars = (values: Record<string, string | number>) => values as CSSProperties
type GalleryProps = {
  task: Task
  pick: (id: string, run?: string) => void
  watch: (t: Task, seconds: number) => void
}

// CSS variables resolve url() against the consuming stylesheet, which lives under assets/ on Pages.
const strip = (row: Entry) => 'url("' + new URL(media(row.id + '-strip'), document.baseURI).href + '")'

function Preview({ row, index }: { row: Entry; index: number }) {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const v = ref.current!
    // A single muted decoder is mounted only on a deliberate hover or keyboard focus.
    const timeout = setTimeout(() => {
      v.src = media(row.id, 'mp4')
      v.currentTime = cue(row, index)
      void v.play().catch(() => {})
    }, 180)
    return () => {
      clearTimeout(timeout)
      v.pause()
      v.removeAttribute('src')
      v.load()
    }
  }, [row, index])
  return (
    <video
      ref={ref}
      muted
      playsInline
      aria-hidden="true"
      onPlaying={(e) => e.currentTarget.classList.add('visible')}
    />
  )
}

function Wheel({
  rows,
  current,
  select,
  play,
}: {
  rows: Entry[]
  current: Entry
  select: (t: Entry) => void
  play: (s: number) => void
}) {
  const region = useEntrance<HTMLDivElement>(0.16)
  const stage = useRef<HTMLDivElement>(null)
  const rotor = useRef<HTMLDivElement>(null)
  const [turn, rotate] = useState(4)
  const front = position(turn)
  const active = rows.indexOf(current)
  const [preview, setPreview] = useState<number | null>(null)
  const [spin, setSpin] = useState(() => !matchMedia(reduced).matches)
  const [inView, setInView] = useState(false)
  const [browsing, setBrowsing] = useState(false)
  const [focus, setFocus] = useState(false)
  const [over, setOver] = useState('')
  const drag = useRef<{
    id: number
    x: number
    y: number
    last: number
    t: number
    v: number
    shift: number
    dragged: boolean
  } | null>(null)
  const swallow = useRef(false)
  useEffect(() => {
    let seen = false
    function sync() {
      const visible = seen && !document.hidden && !document.querySelector('dialog[open]')
      setInView(visible)
      if (!visible) setPreview(null)
    }
    const observer = new IntersectionObserver(
      ([e]) => {
        seen = e.intersectionRatio > 0.12
        sync()
      },
      { threshold: [0, 0.12] },
    )
    observer.observe(stage.current!)
    const modal = new MutationObserver(sync)
    modal.observe(document.getElementById('top')!, { childList: true })
    const media = matchMedia(reduced)
    const calm = () => {
      if (media.matches) setSpin(false)
    }
    media.addEventListener('change', calm)
    document.addEventListener('visibilitychange', sync)
    return () => {
      observer.disconnect()
      modal.disconnect()
      media.removeEventListener('change', calm)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [])
  useEffect(() => {
    if (!spin || !inView || browsing || focus) return
    const timer = setInterval(() => rotate((t) => t + 1), 4400)
    return () => clearInterval(timer)
  }, [spin, inView, browsing, focus])
  useEffect(() => {
    setPreview(null)
    setOver('')
  }, [current, turn])
  function stop() {
    setPreview(null)
    setSpin(false)
  }
  function step(d: number) {
    stop()
    tick()
    rotate((t) => t + d)
  }
  function change(row: Entry) {
    stop()
    if (current !== row) {
      sweep()
      select(row)
    }
  }
  function choose(row: Entry, i: number) {
    if (swallow.current) return
    stop()
    const jump = position(i - front + 5) - 5
    if (row === current && jump === 0) {
      tick(true)
      play(cue(current, i))
      return
    }
    if (row !== current) change(row)
    else tick()
    rotate((t) => t + jump)
  }
  function down(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || !e.isPrimary) return
    swallow.current = false
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      last: e.clientX,
      t: e.timeStamp,
      v: 0,
      shift: 0,
      dragged: false,
    }
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const dx = e.clientX - d.x
    if (!d.dragged) {
      if (Math.abs(dx) < 6) return
      if (Math.abs(e.clientY - d.y) > Math.abs(dx)) {
        drag.current = null
        return
      }
      d.dragged = true
      stop()
      e.currentTarget.setPointerCapture(d.id)
      e.currentTarget.classList.add('held')
    }
    const pitch = e.currentTarget.clientWidth * 0.3
    d.shift = -dx / pitch
    d.v = 0.25 * d.v + (0.75 * (d.last - e.clientX)) / pitch / Math.max(8, e.timeStamp - d.t)
    d.last = e.clientX
    d.t = e.timeStamp
    rotor.current!.style.transform = 'rotateY(' + -36 * (turn + d.shift) + 'deg)'
  }
  function release(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    if (!d.dragged) return
    swallow.current = true
    setTimeout(() => {
      swallow.current = false
    }, 0)
    const throwBy =
      e.type === 'pointerup' && e.timeStamp - d.t < 100 && !matchMedia(reduced).matches
        ? Math.min(1.2, Math.max(-1.2, d.v * 105))
        : 0
    const target = turn + Math.round(d.shift + throwBy)
    e.currentTarget.classList.remove('held')
    rotor.current!.style.transform = 'rotateY(' + -36 * target + 'deg)'
    if (target !== turn) tick()
    rotate(target)
  }
  const nav = (
    <div className="orbit-nav">
      <button className="orbit-prev" aria-label="Previous moment" onClick={() => step(-1)}>
        <ArrowLeft size={16} />
      </button>
      <span>
        {pad(front + 1)} <i>/</i> 10
      </span>
      <button className="orbit-next" aria-label="Next moment" onClick={() => step(1)}>
        <ArrowRight size={16} />
      </button>
    </div>
  )
  return (
    <div
      className="orbit"
      ref={region}
      role="region"
      aria-label="Task recordings"
      aria-roledescription="carousel"
      style={vars({ '--count': rows.length })}
      onPointerMove={(e) => {
        if (e.pointerType === 'mouse' && !(e.target as HTMLElement).closest('.orbit-spin'))
          setBrowsing(true)
      }}
      onPointerLeave={() => {
        setBrowsing(false)
        setPreview(null)
      }}
      onFocus={(e) => setFocus(e.target.matches(':focus-visible'))}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocus(false)
      }}
      onKeyDown={(e) => {
        if (e.target instanceof HTMLSelectElement) return
        if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return
        e.preventDefault()
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') step(e.key === 'ArrowRight' ? 1 : -1)
        else {
          const index = (active + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length
          change(rows[index])
          if ((e.target as HTMLElement).closest('.orbit-layer'))
            region.current
              ?.querySelectorAll<HTMLButtonElement>('.orbit-layer')
              [index]?.focus({ preventScroll: true })
        }
        if ((e.target as HTMLElement).closest('.orbit-card'))
          requestAnimationFrame(() =>
            region.current
              ?.querySelector<HTMLButtonElement>('.orbit-open')
              ?.focus({ preventScroll: true }),
          )
      }}
    >
      <div className="orbit-index">
        {rows.map((row, i) => (
          <div key={row.id} className={'orbit-choice' + (row === current ? ' chosen' : '')}>
            <button
              type="button"
              className="orbit-layer"
              aria-pressed={row === current}
              data-id={row.id}
              onPointerEnter={() => setOver(row.id)}
              onPointerLeave={() => setOver('')}
              onClick={() => change(row)}
            >
              <span>{pad(i + 1)}</span>
              <b>{row.name}</b>
            </button>
            {row === current && (
              <div className="orbit-detail">
                <p>
                  {row.id}
                  <i /> {row.robot}
                </p>
                <div className="orbit-tags">{row.tags.join(' · ')}</div>
                {nav}
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="orbit-drum">
        <div
          className="orbit-stage"
          ref={stage}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={release}
          onPointerCancel={release}
          onLostPointerCapture={(e) => {
            if (e.target === e.currentTarget) release(e)
          }}
          onDragStart={(e) => e.preventDefault()}
        >
          <div className="orbit-axis">
            <div
              className="orbit-rotor"
              ref={rotor}
              style={{ transform: 'rotateY(' + -36 * turn + 'deg)' }}
            >
              <div
                className="orbit-inside"
                aria-hidden="true"
                style={vars({ '--strip': strip(rows[0]) })}
              >
                {slots.map((i) => (
                  <div key={i} style={vars({ '--a': 36 * i + 'deg' })}>
                    {slices.map((s) => (
                      <i
                        key={s}
                        style={vars({
                          '--phi': (s - 2) * 7.2 + 'deg',
                          '--pos': ((i * 5 + s) / 49) * 100 + '%',
                        })}
                      />
                    ))}
                  </div>
                ))}
              </div>
              {rows.map((row, r) => {
                const selected = row === current
                return (
                  <div
                    className={
                      'orbit-row' + (selected ? ' orbit-rail' : '') + (over === row.id ? ' lit' : '')
                    }
                    key={row.id}
                    style={vars({
                      '--index': r,
                      '--after': Number(r > active),
                      '--strip': strip(row),
                    })}
                  >
                    {slots.map((i) => {
                      const center = selected && i === front
                      const near = position(i - front + 2) <= 4
                      const time = stamp(cue(row, i))
                      return (
                        <button
                          type="button"
                          className={'orbit-card' + (center ? ' orbit-open' : '')}
                          key={i}
                          data-id={row.id}
                          data-slot={i}
                          aria-current={center}
                          data-seconds={cue(row, i)}
                          aria-label={(center ? 'Play ' : 'Select ') + row.name + ' at ' + time}
                          aria-hidden={!near}
                          tabIndex={center ? 0 : -1}
                          style={vars({ '--a': i * 36 + 'deg' })}
                          onClick={(e) => {
                            if (e.detail === 0) swallow.current = false
                            choose(row, i)
                          }}
                          onPointerMove={(e) => {
                            if (e.pointerType === 'mouse' && selected && near && !drag.current)
                              setPreview(i)
                          }}
                          onPointerLeave={() => setPreview((v) => (v === i ? null : v))}
                          onFocus={(e) => {
                            if (selected && !drag.current) setPreview(i)
                          }}
                          onBlur={() => setPreview(null)}
                        >
                          {slices.map((s) => (
                            <i
                              key={s}
                              style={vars({
                                '--phi': (s - 2) * 7.2 + 'deg',
                                '--pos': ((i * 5 + s) / 49) * 100 + '%',
                              })}
                            />
                          ))}
                          {selected && preview === i && inView && <Preview row={row} index={i} />}
                          {center && (
                            <span className="orbit-badge">
                              <b>
                                <Play fill="currentColor" size={14} />
                              </b>
                              <time>{time}</time>
                            </span>
                          )}
                        </button>
                      )
                    })}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
        <div className="orbit-note">
          <MoveHorizontal size={16} /> Drag to rotate <span>·</span> 10 moments per clip
          <button
            className="orbit-spin"
            aria-label={spin ? 'Pause gallery rotation' : 'Start gallery rotation'}
            aria-pressed={spin}
            onClick={() => {
              tick()
              setSpin(!spin)
              setPreview(null)
              setFocus(false)
              setBrowsing(false)
            }}
          >
            {spin ? <Pause size={12} fill="currentColor" /> : <Play size={12} fill="currentColor" />}
            {spin ? 'Pause' : 'Auto'}
          </button>
        </div>
      </div>
      <div className="orbit-mobile">
        <div>
          <label>
            <select
              aria-label="Select gallery task"
              value={current.id}
              onChange={(e) => change(rows.find((t) => t.id === e.target.value)!)}
            >
              {rows.map((row) => (
                <option value={row.id} key={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
            <ChevronDown size={16} />
          </label>
          <small>
            {current.id} · {current.tags.join(' · ')}
          </small>
        </div>
        {nav}
      </div>
    </div>
  )
}

const any = ['', '', '']
export function Gallery({ task, pick, watch }: GalleryProps) {
  const [filters, setFilters] = useState(any)
  const [query, search] = useState('')
  const active = gallery.find((row) => row.id === task.id)!
  function matching(f: string[], q: string) {
    return gallery.filter(
      (row) =>
        f.every((tag, i) => !tag || tag === row.tags[i]) &&
        q
          .trim()
          .toLowerCase()
          .split(/\s+/)
          .every((word) => row.text.includes(word)),
    )
  }
  const rows = matching(filters, query)
  function reset() {
    setFilters(any)
    search('')
  }
  useEffect(() => {
    // An external selection from the archive or browser history takes precedence.
    if (!rows.includes(active)) reset()
  }, [task])
  function select(row: Entry) {
    if (row.id !== task.id)
      pick(row.id, (row.sources.find((r) => r.tasks.includes(task)) ?? row.sources[0]).id)
  }
  function filter(f: string[], q: string) {
    setFilters(f)
    search(q)
    const list = matching(f, q)
    if (list.length && !list.includes(active)) select(list[0])
  }
  return (
    <section className="section gallery" id="gallery">
      <div className="gallery-title">
        <h2>Task gallery</h2>
        <span className="gallery-count" role="status">
          {rows.length} {rows.length === 1 ? 'task' : 'tasks'}
        </span>
        <button
          className="gallery-scores"
          onClick={() => {
            tick()
            document
              .getElementById('explorer')
              ?.scrollIntoView({ behavior: matchMedia(reduced).matches ? 'instant' : 'smooth' })
          }}
        >
          View scores <ArrowDown size={14} />
        </button>
      </div>
      <div className="gallery-controls">
        {facets.map(([group, a, b], index) => (
          <div key={group} role="group" aria-label={group}>
            <span>{group}</span>
            {[a, b].map((label) => (
              <button
                key={label}
                aria-label={label}
                aria-pressed={label === filters[index]}
                onClick={() => {
                  tick()
                  filter(
                    filters.map((value, i) => (index === i ? (value === label ? '' : label) : value)),
                    query,
                  )
                }}
              >
                {label}
                <small>
                  {
                    matching(
                      filters.map((v, i) => (index === i ? label : v)),
                      query,
                    ).length
                  }
                </small>
              </button>
            ))}
          </div>
        ))}
        <label className="gallery-search">
          <Search size={15} />
          <input
            type="search"
            aria-label="Search gallery tasks"
            placeholder="Search tasks"
            value={query}
            onChange={(e) => filter(filters, e.target.value)}
          />
        </label>
        {(filters.some(Boolean) || query) && (
          <button
            className="filter-reset"
            onClick={reset}
            aria-label="Clear all filters"
            title="Clear all filters"
          >
            <X size={16} />
          </button>
        )}
      </div>
      {rows.length ? (
        <Wheel
          rows={rows}
          current={rows.includes(active) ? active : rows[0]}
          select={select}
          play={(s) => watch(task, s)}
        />
      ) : (
        <div className="gallery-empty">
          No tasks match these filters. <button onClick={reset}>Show all tasks</button>
        </div>
      )}
    </section>
  )
}
