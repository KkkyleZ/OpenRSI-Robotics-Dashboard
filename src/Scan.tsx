import { useEffect, useRef, useState } from 'react'
import { Pause, Play, RotateCcw, Film } from 'lucide-react'
import { Handoff, Transfer } from './Handoff'
import { asset } from './assets'
import { sweep, tick } from './audio'
import { createField } from './field'

const ease = (v: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, v)))
const mediaQuery = '(prefers-reduced-motion: reduce)'
type Mode = 'auto' | 'points' | 'blueprint' | 'studio' | 'paused'
function timeline(t: number) {
  const cycle = t % 14.7
  if (cycle < 0.4) return 0
  if (cycle < 2.9) return ease((cycle - 0.4) / 2.5)
  if (cycle < 10.9) return 1
  return 1 - ease((cycle - 10.9) / 3.05)
}
const inkAt = (t: number) => ease(((t % 14.7) - 4.8) / 2.2) * (1 - ease(((t % 14.7) - 8.35) / 2.25))
export function Scan({ art }: { art: string }) {
  const img = useRef<HTMLImageElement>(null),
    frame = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null)
  const [mode, update] = useState<Mode>(() => (matchMedia(mediaQuery).matches ? 'studio' : 'auto'))
  const [film, showFilm] = useState(false)
  const [paused, freeze] = useState(false)
  const control = useRef<(action: Mode | 'restart') => void>(() => {})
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
      fromSheet = 0,
      toSheet = 0
    let start = part,
      elapsed = 10,
      target = part
    let field: ReturnType<typeof createField> = null
    const pointer = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, force: 0, on: 0 }
    function paint() {
      const boundary = 0.047 + 1.055 * part
      const beam = ease((boundary - 0.055) * 7) * ease((1.03 - boundary) * 8)
      container.style.setProperty('--sheet', String(sheet))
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
      const prevSheet = sheet
      const before = part
      const active = current !== 'paused' && !reduced
      if (active) {
        clock += dt
        if (current === 'auto') {
          t += dt
          part = timeline(t)
          sheet = inkAt(t)
        } else {
          elapsed += dt
          part = start + (target - start) * ease(elapsed / 1.25)
          sheet = fromSheet + (toSheet - fromSheet) * ease(elapsed / 1.25)
        }
        const k = 1 - Math.exp(-dt * 9)
        pointer.force += (pointer.on - pointer.force) * k
        pointer.x += (pointer.tx - pointer.x) * k
        pointer.y += (pointer.ty - pointer.y) * k
      }
      if (part < 1 || prevSheet !== sheet || before !== part || dt === 0) paint()
      if (active && (current === 'points' || current === 'auto' || elapsed < 1.25)) kick()
    }
    function change(action: Mode | 'restart') {
      if (action === 'restart') {
        t = 0
        part = 0
        sheet = 0
        action = 'auto'
      } else if (action === 'auto' && current !== 'paused') {
        t = current === 'blueprint' ? 7.4 : 0.4 + (2.5 * Math.acos(1 - 2 * part)) / Math.PI
      } else if (action === 'studio' || action === 'blueprint' || action === 'points') {
        fromSheet = sheet
        toSheet = action === 'blueprint' ? 1 : 0
        start = part
        target = action === 'points' ? 0 : 1
        elapsed = 0
        if (reduced) {
          part = target
          sheet = toSheet
        }
      }
      if (action === 'auto') reduced = false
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
  function change(action: Mode | 'restart') {
    showFilm(false)
    if (action === 'paused') tick()
    else sweep()
    control.current(action)
  }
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
    } else change(running ? 'paused' : 'auto')
  }
  function toggleFilm() {
    if (film) return change(matchMedia(mediaQuery).matches ? 'studio' : 'auto')
    sweep()
    control.current('paused')
    freeze(false)
    showFilm(true)
  }
  const src = asset('./' + art + '.webp') + (window.openRSIAsset ? '' : '?daylight')

  return (
    <>
      <div className={film ? 'art showing' : 'art'}>
        <div className="plate" ref={frame} data-mode={mode}>
          <img className="still" ref={img} src={src} alt="" fetchPriority="high" />
          <div className="survey" />
          <img className="halftone" src={src} alt="" />
          <canvas ref={canvas} />
          <div className="beam">
            <i />
          </div>
          {art === 'hero' && <Transfer />}
          <div className="target" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </div>
          {art === 'hero' && !film && (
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
      </div>
      <div className="modes" role="group" aria-label="Cover illustration effects">
        <button aria-label={label} title={label} onClick={toggle}>
          {running ? <Pause fill="currentColor" size={12} /> : <Play fill="currentColor" size={12} />}
        </button>
        <button aria-pressed={mode === 'studio'} onClick={() => change('studio')}>
          Studio
        </button>
        <button aria-pressed={mode === 'blueprint'} onClick={() => change('blueprint')}>
          Blueprint
        </button>
        <button aria-pressed={mode === 'points'} onClick={() => change('points')}>
          Particles
        </button>
        {art === 'hero' && (
          <button
            className="film-button"
            aria-pressed={film}
            title="Compare the recorded and simulated handoff"
            onClick={toggleFilm}
          >
            <Film size={13} />
            Handoff
          </button>
        )}
        <button aria-label="Replay scan" title="Replay scan" onClick={() => change('restart')}>
          <RotateCcw size={14} />
        </button>
      </div>
    </>
  )
}
