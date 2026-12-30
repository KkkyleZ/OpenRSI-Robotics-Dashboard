import { useEffect, useRef, useState } from 'react'
import { Pause, Play, X } from 'lucide-react'
import { Handoff, Transfer } from './Handoff'
import type { Track } from './archive'
import { sweep, tick } from './audio'
import { covers, pictures, placement } from './cover'
import { createField } from './field'

const ease = (v: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, v)))
const mediaQuery = '(prefers-reduced-motion: reduce)'
type Mode = 'auto' | 'studio' | 'paused'
const duration = 18.6
function timeline(t: number) {
  const cycle = t % duration
  if (cycle < 0.4) return 0
  if (cycle < 2.9) return ease((cycle - 0.4) / 2.5)
  if (cycle < 14.6) return 1
  return 1 - ease((cycle - 14.6) / 3.05)
}
const inkAt = (phase: number) => ease((phase - 4.8) / 2.2) * (1 - ease((phase - 10.5) / 0.5))
const typeAt = (phase: number) => ease((phase - 8.1) / 2.3) * (1 - ease((phase - 12) / 2.15))
// Seconds on each side of a cycle boundary over which alternating pictures cross.
const crossing = 0.4
export function Scan({ track }: { track: Track }) {
  const real = track === 'real2sim'
  const sources = pictures(track)
  const img = useRef<HTMLImageElement>(null),
    print = useRef<HTMLImageElement>(null),
    frame = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null)
  const [mode, update] = useState<Mode>(() => (matchMedia(mediaQuery).matches ? 'studio' : 'auto'))
  const [film, showFilm] = useState(false)
  const [paused, freeze] = useState(false)
  const modeBeforeFilm = useRef<Mode>(mode)
  const control = useRef<(action: Mode) => void>(() => {})
  useEffect(() => {
    const container = frame.current!,
      photo = img.current!,
      layer = canvas.current!
    const section = container.closest('section')!
    const preference = matchMedia(mediaQuery)
    let reduced = preference.matches
    let current: Mode = reduced ? 'studio' : 'auto'

    let t = 0,
      part = reduced ? 1 : 0,
      clock = 0,
      last = 0,
      request = 0
    let visible = true,
      dead = false,
      ready = false
    let sheet = 0,
      lettering = 0
    let field: ReturnType<typeof createField> = null
    const pointer = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, force: 0, on: 0 }
    // Pictures of identical framing take turns, one per cycle. A single picture stays.
    const album = sources.length > 1 ? sources.map(() => new Image()) : []
    let shown = 0,
      phase = 0
    function alternate() {
      const next = (shown + 1) % album.length
      const picture = album[next]
      // Keep the current picture until the next one has decoded.
      if (!picture.complete || !picture.naturalWidth) return
      shown = next
      photo.src = print.current!.src = picture.src
      field?.picture(picture)
    }
    function paint() {
      if (real) {
        const position = part
        section.style.setProperty('--pulse', String(14 - 118 * position))
        section.style.setProperty('--drawing', String(sheet * (1 - lettering)))
      }
      const boundary = 0.047 + 1.055 * part
      const beam = ease((boundary - 0.055) * 7) * ease((1.03 - boundary) * 8)
      container.style.setProperty('--sheet', String(sheet))
      container.style.setProperty('--type', String(lettering))
      container.style.setProperty('--cut', boundary * 100 + '%')
      container.style.setProperty('--beam', String(beam))
      container.style.setProperty('--amount', String(1 - part))

      field?.draw(
        clock,
        boundary,
        pointer.x,
        pointer.y,
        pointer.force,
        (1 - ease(part * 2)) * (reduced ? 0 : 1),
        sheet,
        lettering,
      )
    }
    function kick() {
      if (
        !request &&
        visible &&
        !document.hidden &&
        ready &&
        !dead &&
        !document.querySelector('dialog[open]')
      )
        request = requestAnimationFrame(render)
    }
    function render(now: number) {
      request = 0
      if (dead || !visible || document.hidden || !ready) return
      if (last && now - last < 15) {
        kick()
        return
      }
      const dt = last ? Math.min(0.075, (now - last) * 0.001) : 0
      last = now
      const prevSheet = sheet,
        prevType = lettering
      const before = part
      const active = current === 'auto'
      if (active) {
        clock += dt
        t += dt
        part = timeline(t)
        sheet = inkAt(t % duration)
        lettering = field ? typeAt(t % duration) : 0
        const k = 1 - Math.exp(-dt * 9)
        pointer.force += (pointer.on - pointer.force) * k
        pointer.x += (pointer.tx - pointer.x) * k
        pointer.y += (pointer.ty - pointer.y) * k
        if (album.length) {
          const now = t % duration
          if (now < phase) alternate()
          phase = now
          container.style.setProperty('--fade', String(ease(Math.min(now, duration - now) / crossing)))
        }
      }
      container.parentElement?.style.setProperty('--phase', String((t % duration) / duration))
      if (
        part < 1 ||
        lettering > 0 ||
        prevType !== lettering ||
        prevSheet !== sheet ||
        before !== part ||
        dt === 0
      )
        paint()
      if (active) kick()
    }
    function change(action: Mode) {
      if (action === 'studio') {
        part = 1
        sheet = lettering = 0
        t = 3
      }
      if (action === 'auto' && current === 'studio') t = 3
      if (action === 'auto') reduced = false
      phase = t % duration
      if (action === 'studio') container.style.removeProperty('--fade')
      current = action
      update(action)
      last = 0
      kick()
    }
    control.current = change
    const resize = new ResizeObserver(([entry]) => {
      field?.resize(entry.contentRect.width)
      // Resizing a canvas clears the drawing, including a paused illustration.
      last = 0
      kick()
    })
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      last = 0
      kick()
    })
    function move(e: PointerEvent) {
      const rect = container.getBoundingClientRect()
      pointer.tx = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width))
      pointer.ty = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height))
      pointer.on = e.clientX > rect.left + rect.width * 0.1 ? 1 : 0
    }
    const leave = () => {
      pointer.on = 0
    }
    const hide = () => {
      last = 0
      kick()
    }
    const modal = new MutationObserver(hide)
    modal.observe(section.closest('#top')!, { childList: true })
    function reduce() {
      reduced = preference.matches
      showFilm(false)
      change(reduced ? 'studio' : 'auto')
    }
    function fallback() {
      field?.dispose()
      field = null
      container.classList.add('raster')
    }
    function setup() {
      if (dead || ready) return
      try {
        field = createField(layer, photo)
      } catch {
        fallback()
      }
      if (!field) fallback()
      ready = true
      field?.resize(container.getBoundingClientRect().width)
      paint()
      container.classList.add('ready')
      album.forEach((picture, i) => {
        picture.src = sources[i]
      })
      resize.observe(container)
      observer.observe(container)
      kick()
    }
    if (photo.complete && photo.naturalWidth) setup()
    else photo.addEventListener('load', setup, { once: true })
    layer.addEventListener('webglcontextlost', fallback)
    section.addEventListener('pointermove', move)
    section.addEventListener('pointerleave', leave)
    section.addEventListener('pointerup', leave)
    preference.addEventListener('change', reduce)
    document.addEventListener('visibilitychange', hide)
    return () => {
      dead = true
      cancelAnimationFrame(request)
      field?.dispose()
      observer.disconnect()
      resize.disconnect()
      modal.disconnect()
      section.removeEventListener('pointermove', move)
      section.removeEventListener('pointerleave', leave)
      section.removeEventListener('pointerup', leave)
      layer.removeEventListener('webglcontextlost', fallback)
      preference.removeEventListener('change', reduce)
      document.removeEventListener('visibilitychange', hide)
      photo.removeEventListener('load', setup)
    }
  }, [])
  const running = film ? !paused : mode === 'auto'
  const label = film
    ? running
      ? 'Pause handoff'
      : 'Play handoff'
    : running
      ? 'Pause scan'
      : 'Play scan'
  function toggle() {
    if (film) {
      tick()
      freeze(!paused)
    } else {
      tick()
      control.current(running ? 'paused' : 'auto')
    }
  }
  function toggleFilm() {
    if (film) {
      showFilm(false)
      control.current(modeBeforeFilm.current)
      tick()
      return
    }
    modeBeforeFilm.current = mode
    sweep()
    control.current('paused')
    freeze(false)
    showFilm(true)
  }
  const src = sources[0]

  return (
    <>
      <div className={film ? 'art showing' : 'art'}>
        <div className="plate" ref={frame} data-mode={mode} style={placement(track)}>
          <img className="still" ref={img} src={src} alt="" fetchPriority="high" />
          <div className="survey" />
          <img className="halftone" ref={print} src={src} alt="" />
          <canvas ref={canvas} />
          <div className="beam">
            <i />
          </div>
          {real && <Transfer />}
          {covers[track].target && (
            <div className="target" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </div>
          )}
          {real && !film && (
            <button
              className="cube-trigger"
              aria-label="Preview the dual-arm handoff"
              title="Preview the dual-arm handoff"
              onClick={toggleFilm}
            >
              <Play size={20} fill="currentColor" />
            </button>
          )}
        </div>
        {film && <Handoff paused={paused} />}
        <div className="transport">
          <button aria-label={label} title={label} onClick={toggle}>
            {!film && (
              <svg viewBox="0 0 36 36" aria-hidden="true">
                <circle cx="18" cy="18" r="16" pathLength="100" />
              </svg>
            )}
            {running ? <Pause fill="currentColor" size={12} /> : <Play fill="currentColor" size={12} />}
          </button>
          {film && (
            <button aria-label="Close handoff" onClick={toggleFilm}>
              <X size={15} />
            </button>
          )}
        </div>
      </div>
    </>
  )
}
