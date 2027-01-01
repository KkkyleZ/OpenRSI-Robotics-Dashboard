import { crown, foot, lengthOf, makePillar } from './pillar'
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
import { gallery, facets, position, cue, side, stamp, type Entry } from './catalog'
import { file } from './clips'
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
      v.src = row.pair
        ? file(side(row, index) === 'sim' ? row.pair.pair.sim : row.pair.pair.real)
        : media(row.id, 'mp4')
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
  const twinRef = useRef<HTMLVideoElement>(null)
  const host = useRef<HTMLButtonElement>(null)
  const twin = row.pair
  useEffect(() => {
    const clip = mediaRef.current!
    // The simulation of a paired row follows the recording's clock.
    const echo = twinRef.current
    const full = matchMedia('(min-width:761px)')
    let seen = false
    function update() {
      if (!full.matches || !seen || !visible) {
        clip.pause()
        echo?.pause()
        return
      }
      if (!clip.hasAttribute('src')) clip.src = twin ? file(twin.pair.real) : media(row.id, 'mp4')
      if (echo && twin && !echo.hasAttribute('src')) echo.src = file(twin.pair.sim)
      void clip.play().catch(() => {})
      void echo?.play().catch(() => {})
    }
    const follow = () => {
      if (echo && !echo.seeking && Math.abs(echo.currentTime - clip.currentTime) > 0.12)
        echo.currentTime = clip.currentTime
    }
    clip.addEventListener('timeupdate', follow)
    const observer = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting
      update()
    })
    observer.observe(clip)
    full.addEventListener('change', update)
    return () => {
      observer.disconnect()
      full.removeEventListener('change', update)
      clip.removeEventListener('timeupdate', follow)
      clip.pause()
      echo?.pause()
    }
  }, [visible, row])
  return (
    <button
      ref={host}
      className={'focus-film' + (twin ? ' twin' : '')}
      aria-label={'Open ' + row.name + (twin ? ' recording and simulation' : ' recording')}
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
        poster={twin?.poster ? file(twin.poster) : media(row.id)}
        preload="none"
        onTimeUpdate={(e) =>
          host.current?.style.setProperty(
            '--playhead',
            String(e.currentTarget.currentTime / row.duration),
          )
        }
      />
      {twin && (
        <video
          ref={twinRef}
          muted
          playsInline
          loop
          poster={twin.pair.simPoster && file(twin.pair.simPoster)}
          preload="none"
        />
      )}
      {twin && (
        <>
          <em>Real</em>
          <em>Sim</em>
        </>
      )}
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
  const [fronts, rotate] = useState<Record<string, number>>({})
  const front = fronts[current.id] ?? 4
  const machine = useRef<ReturnType<typeof makePillar> | null>(null)
  const ids = rows.map((r) => r.id).join(',')
  useLayoutEffect(() => {
    const engine = makePillar(stage.current!, rotor.current!, rotate)
    machine.current = engine
    return () => {
      engine.destroy()
      machine.current = null
    }
  }, [])
  useLayoutEffect(() => {
    machine.current!.layout(ids.split(','), current.id)
  }, [ids, current.id])
  const active = rows.indexOf(current)
  const [preview, setPreview] = useState<number | null>(null)
  const [spin, setSpin] = useState(() => !matchMedia(reduced).matches)
  const [inView, setInView] = useState(false)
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
    row: Entry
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
      machine.current?.dock(undefined, undefined, 0)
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
    machine.current!.playback(inView, spin && !focus)
  }, [spin, inView, focus])
  useEffect(() => {
    setPreview(null)
    setOver('')
  }, [current, front])
  function step(d: number) {
    setPreview(null)
    tick()
    const n = Math.round(machine.current!.target()) + d
    machine.current!.dock(current.id, n)
  }
  function change(row: Entry) {
    setPreview(null)
    machine.current!.dock(row.id)
    if (current !== row) {
      sweep()
      select(row)
    }
  }
  function choose(row: Entry, i: number) {
    if (swallow.current) return
    setPreview(null)
    const turn = Math.round(machine.current!.angle(row.id))
    const jump = position(i - turn + 5) - 5
    machine.current!.dock(row.id, turn + jump)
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
    const id = (e.target as Element).closest<HTMLElement>('.orbit-card')?.dataset.id
    const row = rows.find((r) => r.id === id) ?? current
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      last: e.clientX,
      t: e.timeStamp,
      v: 0,
      shift: 0,
      dragged: false,
      row,
      origin: machine.current!.angle(row.id),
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
      if (d.row !== current) select(d.row)
      setPreview(null)
      e.currentTarget.setPointerCapture(d.id)
      e.currentTarget.classList.add('held')
    }
    const pitch = e.currentTarget.clientWidth * 0.265
    d.shift = -dx / pitch
    d.v = 0.25 * d.v + (0.75 * (d.last - e.clientX)) / pitch / Math.max(8, e.timeStamp - d.t)
    d.last = e.clientX
    d.t = e.timeStamp
    const before = Math.round(machine.current!.angle(d.row.id))
    machine.current!.drag(d.row.id, d.origin + d.shift)
    if (before !== Math.round(d.origin + d.shift)) tick()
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
    if (target !== Math.round(machine.current!.angle(d.row.id))) tick()
    machine.current!.dock(d.row.id, target)
  }
  return (
    <div
      className="orbit"
      ref={region}
      role="region"
      aria-label="Task recordings"
      aria-roledescription="carousel"
      onPointerLeave={() => setPreview(null)}
      onFocus={(e) => {
        const keyboard = e.target.matches(':focus-visible') && !e.target.closest('.orbit-spin')
        if (keyboard) machine.current!.dock(undefined, Math.round(machine.current!.target()))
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
              {row.pair && row !== current && <em className="index-pair">Real + Sim</em>}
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
                <div className="orbit-tags">
                  {row.tags.join(' · ')}
                  {row.pair && ' · Real + Sim'}
                </div>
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
          style={vars({
            height: (lengthOf(rows.length) + crown + foot) / 10 + 'cqw',
            '--crown': crown / 10 + 'cqw',
          })}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={release}
          onPointerCancel={release}
          onLostPointerCapture={(e) => {
            if (e.target === e.currentTarget || !drag.current?.dragged) release(e)
          }}
          onDragStart={(e) => e.preventDefault()}
        >
          <canvas className="pillar-back" aria-hidden="true" />
          <div className="orbit-axis">
            <div className="orbit-rotor" ref={rotor} style={{ transform: 'rotateY(-144deg)' }}>
              {rows.map((row) => {
                const selected = row === current
                return (
                  <div
                    className={
                      'orbit-row' + (selected ? ' orbit-rail' : '') + (over === row.id ? ' lit' : '')
                    }
                    key={row.id}
                    style={vars({ '--strip': strip(row) })}
                  >
                    {slots.map((i) => {
                      const center = selected && i === front
                      const near = position(i - (fronts[row.id] ?? 4) + 2) <= 4
                      const time = stamp(cue(row, i))
                      const shown = side(row, i)
                      const what = shown ? (shown === 'sim' ? ' simulation' : ' recording') : ''
                      return (
                        <button
                          type="button"
                          className={'orbit-card' + (center ? ' orbit-open' : '')}
                          key={i}
                          data-id={row.id}
                          data-slot={i}
                          aria-current={center}
                          data-seconds={cue(row, i)}
                          data-side={shown}
                          aria-label={(center ? 'Play ' : 'Select ') + row.name + what + ' at ' + time}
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
                          {shown && selected && near && (
                            <em className="orbit-side">{shown === 'sim' ? 'Sim' : 'Real'}</em>
                          )}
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
          <canvas className="pillar-front" aria-hidden="true" />
        </div>
        <div className="orbit-note">
          <MoveHorizontal size={16} /> Drag a ring to rotate
          <button
            className="orbit-spin"
            aria-label={spin ? 'Pause gallery rotation' : 'Start gallery rotation'}
            aria-pressed={spin}
            onClick={() => {
              tick()
              setSpin(!spin)
              setPreview(null)
              setFocus(false)
              if (!spin) machine.current?.resume()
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
            {current.pair && ' · Real + Sim'}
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
  // A task chosen in the explorer may have no Work clip. The gallery then keeps its last row.
  const found = gallery.find((row) => row.id === task.id)
  const last = useRef(found ?? gallery[0])
  if (found) last.current = found
  const active = last.current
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
  const shown = rows.includes(active) ? active : rows[0]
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
          current={shown}
          select={select}
          play={(s) =>
            watch(
              shown.id === task.id ? task : shown.sources[0].tasks.find((t) => t.id === shown.id)!,
              s,
            )
          }
        />
      ) : (
        <div className="gallery-empty">
          No tasks match these filters. <button onClick={reset}>Show all tasks</button>
        </div>
      )}
    </section>
  )
}
