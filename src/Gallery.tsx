import { SectionMark } from './Signature'
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from 'react'
import {
  ArrowDown,
  SlidersHorizontal,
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

// One silent preview on wide layouts. Its playback clock is independent of the turntable.
function FocusFilm({ row, visible, play }: { row: Entry; visible: boolean; play: (s: number) => void }) {
  const mediaRef = useRef<HTMLVideoElement>(null)
  const host = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const clip = mediaRef.current!
    const full = matchMedia('(min-width:761px)')
    let seen = false
    function update() {
      if (!full.matches || !seen || !visible) {
        clip.pause()
        return
      }
      if (!clip.hasAttribute('src')) clip.src = media(row.id, 'mp4')
      void clip.play().catch(() => {})
    }
    const observer = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting
      update()
    })
    observer.observe(clip)
    full.addEventListener('change', update)
    return () => {
      observer.disconnect()
      full.removeEventListener('change', update)
      clip.pause()
    }
  }, [visible, row])
  return (
    <button
      ref={host}
      className="focus-film"
      aria-label={'Open ' + row.name + ' recording'}
      onClick={() => {
        tick(true)
        play(mediaRef.current!.currentTime)
      }}
    >
      <video
        ref={mediaRef}
        muted
        playsInline
        loop
        poster={media(row.id)}
        preload="none"
        onTimeUpdate={(e) =>
          host.current?.style.setProperty(
            '--playhead',
            String(e.currentTarget.currentTime / row.duration),
          )
        }
      />
      <span>
        <Play size={11} fill="currentColor" /> {stamp(row.duration)}
      </span>
    </button>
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
  const indexRef = useRef<HTMLDivElement>(null)
  const lastPositions = useRef(new Map<string, number>())
  // Move the existing rows from their former positions as the selected preview opens.
  useLayoutEffect(() => {
    const index = indexRef.current!
    if (!index.offsetWidth) return
    const next = new Map<string, number>()
    const canMove = !matchMedia(reduced).matches
    index.querySelectorAll<HTMLElement>('.orbit-choice').forEach((row) => {
      const id = row.dataset.row!
      const top = row.offsetTop
      const old = lastPositions.current.get(id)
      next.set(id, top)
      if (old === undefined || old === top || !canMove) return
      row.getAnimations().forEach((a) => a.cancel())
      row.animate([{ transform: 'translateY(' + (old - top) + 'px)' }, { transform: 'translateY(0)' }], {
        duration: 450,
        easing: 'cubic-bezier(.2,.76,.22,1)',
      })
    })
    lastPositions.current = next
  }, [current, rows.length])
  const [turn, rotate] = useState(4)
  const front = position(turn)
  const active = rows.indexOf(current)
  const [preview, setPreview] = useState<number | null>(null)
  const [spin, setSpin] = useState(() => !matchMedia(reduced).matches)
  const [inView, setInView] = useState(false)
  const angle = useRef(4)
  const elapsed = useRef(4)
  const hold = useRef(0)
  const turnRef = useRef(4)
  const running = useRef(0)
  // The presentation clock is separate from Work video time.
  function place(n: number) {
    angle.current = n
    rotor.current!.style.transform = 'rotateY(' + -n * 36 + 'deg)'
    const next = Math.round(n)
    if (next !== turnRef.current) {
      turnRef.current = next
      rotate(next)
    }
  }
  function dock(n = turnRef.current, wait = 3700) {
    hold.current = performance.now() + wait
    rotor.current?.classList.remove('sailing')
    elapsed.current = n
    place(n)
  }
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
    origin: number
    dragged: boolean
  } | null>(null)
  const swallow = useRef(false)
  useEffect(() => {
    let seen = false
    function clearGesture() {
      if (!drag.current) return
      swallow.current = true
      drag.current = null
      stage.current?.classList.remove('held')
      // A cancelled gesture shouldn't leave the controller between two frames.
      dock(turnRef.current, 0)
    }
    function sync() {
      const visible = seen && !document.hidden && !document.querySelector('dialog[open]')
      setInView(visible)
      if (!visible) {
        setPreview(null)
        clearGesture()
      }
    }
    const observer = new IntersectionObserver(
      ([e]) => {
        seen = e.isIntersecting
        sync()
      },
      { threshold: 0 },
    )
    observer.observe(stage.current!)
    const modal = new MutationObserver(sync)
    modal.observe(document.getElementById('top')!, { childList: true })
    const media = matchMedia(reduced)
    const calm = () => {
      if (media.matches) setSpin(false)
    }
    media.addEventListener('change', calm)
    window.addEventListener('blur', clearGesture)
    document.addEventListener('visibilitychange', sync)
    return () => {
      observer.disconnect()
      modal.disconnect()
      media.removeEventListener('change', calm)
      window.removeEventListener('blur', clearGesture)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [])
  useEffect(() => {
    if (!spin || !inView || focus) return
    // A constant base with gentle acceleration midway between adjacent slots.
    // Only the cylinder transform changes every frame. Labels update at a midpoint.
    let last = 0
    const orbit = (now: number) => {
      const dt = last ? Math.min(0.08, (now - last) / 1000) : 0
      last = now
      if (!drag.current && now >= hold.current) {
        if (!rotor.current!.classList.contains('sailing')) {
          rotor.current!.classList.add('sailing')
          setPreview(null)
        }
        elapsed.current += dt / 1.72
        const t = elapsed.current
        place(t - 0.065 * Math.sin(2 * Math.PI * t))
      }
      running.current = requestAnimationFrame(orbit)
    }
    running.current = requestAnimationFrame(orbit)
    return () => {
      cancelAnimationFrame(running.current)
    }
  }, [spin, inView, focus])
  useEffect(() => {
    setPreview(null)
    setOver('')
  }, [current, turn])
  function step(d: number) {
    setPreview(null)
    tick()
    dock(turnRef.current + d)
  }
  function change(row: Entry) {
    setPreview(null)
    dock()
    if (current !== row) {
      sweep()
      select(row)
    }
  }
  function choose(row: Entry, i: number) {
    if (swallow.current) return
    setPreview(null)
    const jump = position(i - front + 5) - 5
    dock(turn + jump)
    if (row === current && jump === 0) {
      tick(true)
      play(cue(current, i))
      return
    }
    if (row !== current) {
      sweep()
      select(row)
    } else tick()
  }
  function down(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || !e.isPrimary) return
    swallow.current = false
    // Keep the original tile as the target so taps still open that moment.
    // Capture before the first move, even if it takes us outside the drum.
    if (e.target instanceof Element) e.target.setPointerCapture(e.pointerId)
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      last: e.clientX,
      t: e.timeStamp,
      v: 0,
      shift: 0,
      dragged: false,
      origin: angle.current,
    }
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const dx = e.clientX - d.x
    if (!d.dragged) {
      const dy = Math.abs(e.clientY - d.y)
      if (Math.max(Math.abs(dx), dy) < 6) return
      if (dy > Math.abs(dx)) {
        // A vertical scroll ending over another element is never a tile tap.
        swallow.current = true
        drag.current = null
        return
      }
      d.dragged = true
      setPreview(null)
      e.currentTarget.setPointerCapture(d.id)
      e.currentTarget.classList.add('held')
    }
    const pitch = e.currentTarget.clientWidth * 0.3
    d.shift = -dx / pitch
    d.v = 0.25 * d.v + (0.75 * (d.last - e.clientX)) / pitch / Math.max(8, e.timeStamp - d.t)
    d.last = e.clientX
    d.t = e.timeStamp
    rotor.current!.classList.add('sailing')
    const before = turnRef.current
    place(d.origin + d.shift)
    if (before !== turnRef.current) tick()
  }
  function release(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    if (!d.dragged) {
      if (e.type !== 'pointerup' || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 7)
        swallow.current = true
      return
    }
    swallow.current = true
    const throwBy =
      e.type === 'pointerup' && e.timeStamp - d.t < 100 && !matchMedia(reduced).matches
        ? Math.min(1.2, Math.max(-1.2, d.v * 105))
        : 0
    const target = Math.round(d.origin + d.shift + throwBy)
    e.currentTarget.classList.remove('held')
    if (target !== turnRef.current) tick()
    dock(target)
  }
  return (
    <div
      className="orbit"
      ref={region}
      role="region"
      aria-label="Task recordings"
      aria-roledescription="carousel"
      style={vars({ '--count': rows.length, '--selection': active })}
      onPointerLeave={() => setPreview(null)}
      onFocus={(e) => {
        const keyboard = e.target.matches(':focus-visible') && !e.target.closest('.orbit-spin')
        if (keyboard) dock()
        setFocus(keyboard)
      }}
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
      <div className="orbit-index" ref={indexRef}>
        {rows.map((row, i) => (
          <div
            key={row.id}
            data-row={row.id}
            className={'orbit-choice' + (row === current ? ' chosen' : '')}
          >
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
              {row !== current && (
                <i className="index-duration" aria-hidden="true">
                  {stamp(row.duration)}
                </i>
              )}
            </button>
            {row === current && (
              <div className="orbit-detail">
                <p>
                  {row.id}
                  <i /> {row.robot}
                </p>
                <div className="orbit-tags">{row.tags.join(' · ')}</div>
                <FocusFilm row={row} visible={inView && spin && !focus} play={play} />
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
            if (e.target === e.currentTarget || !drag.current?.dragged) release(e)
          }}
          onDragStart={(e) => e.preventDefault()}
        >
          <div className="orbit-guide" aria-hidden="true">
            <div className="ring-cursor">
              <span key={current.id}>{pad(active + 1)}</span>
            </div>
            <i />
            <i />
          </div>
          <div className="orbit-axis">
            <div className="orbit-rotor" ref={rotor} style={{ transform: 'rotateY(-144deg)' }}>
              <div className="orbit-dial" aria-hidden="true">
                {slots.map((i) => (
                  <i key={i} style={vars({ '--a': 36 * i + 'deg' })} />
                ))}
              </div>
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
                            if (
                              e.pointerType === 'mouse' &&
                              selected &&
                              near &&
                              !drag.current &&
                              (e.movementX || e.movementY)
                            )
                              setPreview(i)
                          }}
                          onPointerLeave={() => setPreview((v) => (v === i ? null : v))}
                          onFocus={(e) => {
                            if (selected && !drag.current && e.currentTarget.matches(':focus-visible'))
                              setPreview(i)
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
          <MoveHorizontal size={16} /> Drag to rotate
          <button
            className="orbit-spin"
            aria-label={spin ? 'Pause gallery rotation' : 'Start gallery rotation'}
            aria-pressed={spin}
            onClick={() => {
              tick()
              setSpin(!spin)
              setPreview(null)
              setFocus(false)
              if (spin) {
                rotor.current?.classList.remove('sailing')
              } else {
                hold.current = 0
              }
            }}
          >
            {spin ? <Pause size={12} fill="currentColor" /> : <Play size={12} fill="currentColor" />}
            {spin ? 'Pause' : 'Rotate'}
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
        <span className="slot-count">
          <i aria-hidden="true">
            {slots.map((i) => (
              <b className={i === front ? 'on' : ''} key={i} />
            ))}
          </i>
          {pad(front + 1)} / 10
        </span>
      </div>
    </div>
  )
}

const any = ['', '', '']
export function Gallery({ task, pick, watch }: GalleryProps) {
  const [filters, setFilters] = useState(any)
  const [open, setOpen] = useState(false)
  const [query, search] = useState('')
  const count = filters.filter(Boolean).length + Number(!!query.trim())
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
        <h2>
          <SectionMark kind="gallery" />
          Task gallery
        </h2>
        <span className="gallery-count" role="status">
          {rows.length} {rows.length === 1 ? 'task' : 'tasks'}
        </span>
        <button
          className="filter-toggle"
          aria-label="Filters"
          aria-expanded={open}
          aria-controls="facets"
          onClick={() => {
            tick()
            setOpen(!open)
          }}
        >
          <SlidersHorizontal size={15} /> Filters {count > 0 && <b>{count}</b>}
        </button>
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
      <div className="gallery-controls" id="facets" hidden={!open}>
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
