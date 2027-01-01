import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { cubeEdges, leaders, transfer } from './cover'
import { file, pairs, shape } from './clips'

// The leader lines describe the cover artwork. They never overlay the recordings.
// Their positions come from the cover constants, in picture units.
export function Transfer() {
  const cube = cubeEdges()
  return (
    <div className="transfer" aria-hidden="true">
      <svg viewBox="0 0 1500 1000" fill="none">
        <path className="leaders" d={leaders()} />
        <g className="pins">
          {transfer.pins.map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="6" />
          ))}
        </g>
        <g className="segments">
          <path d={cube.visible} />
          <path strokeDasharray="4 7" d={cube.hidden} />
        </g>
      </svg>
      <div className="relay">
        <span>Real</span>
        <b />
        <span>Sim</span>
      </div>
    </div>
  )
}

const { from: start, to: end } = transfer.film
const counted = (t: number) =>
  String(Math.floor(t)).padStart(2, '0') + '.' + String(Math.floor(t * 100) % 100).padStart(2, '0') + ' s'
// The footage behind the cube is one of the Replay studio pairs.
export const coverPair = pairs.find((p) => p.id === transfer.film.pair) ?? pairs[0]
export function Handoff({ paused }: { paused: boolean }) {
  const reel = useRef<HTMLDivElement>(null)
  const [blocked, setBlocked] = useState(false)
  useEffect(() => {
    const el = reel.current!
    const [a, b] = Array.from(el.querySelectorAll('video'))
    const counter = el.querySelector('time')!
    let raf = 0,
      dead = false,
      visible = false,
      active = false
    function cue(t: number) {
      a.currentTime = b.currentTime = t
    }
    function paint() {
      if (!active || dead) return
      let t = a.currentTime
      if (t >= end || t < start - 0.05) {
        cue(start)
        t = start
      }
      if (!a.seeking && !b.seeking && Math.abs(t - b.currentTime) > 0.034) b.currentTime = t
      counter.textContent = counted(t)
      el.style.setProperty('--elapsed', String(Math.max(0, Math.min(1, (t - start) / (end - start)))))
      raf = requestAnimationFrame(paint)
    }
    function stop() {
      active = false
      cancelAnimationFrame(raf)
      a.pause()
      b.pause()
    }
    function refresh() {
      if (dead) return
      if (!visible || paused || document.hidden || document.querySelector('dialog[open]')) return stop()
      if (active || !a.readyState || !b.readyState) return
      active = true
      if (a.currentTime < start || a.currentTime >= end) cue(start)
      b.currentTime = a.currentTime
      Promise.all([a.play(), b.play()])
        .then(() => {
          if (!dead && active) setBlocked(false)
        })
        .catch((error: Error) => {
          if (dead || !active || error.name === 'AbortError') return
          stop()
          setBlocked(true)
        })
      paint()
    }
    const inView = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      refresh()
    })
    const modal = new MutationObserver(refresh)
    modal.observe(el.closest('#top')!, { childList: true })
    inView.observe(el)
    document.addEventListener('visibilitychange', refresh)
    a.addEventListener('loadedmetadata', refresh)
    b.addEventListener('loadedmetadata', refresh)
    return () => {
      dead = true
      stop()
      inView.disconnect()
      modal.disconnect()
      document.removeEventListener('visibilitychange', refresh)
      a.removeEventListener('loadedmetadata', refresh)
      b.removeEventListener('loadedmetadata', refresh)
    }
  }, [paused])
  return (
    <div ref={reel} className="reel">
      <div className="film" style={{ '--shape': shape(coverPair) } as CSSProperties}>
        {[false, true].map((sim) => {
          const poster = sim ? coverPair.pair.simPoster : coverPair.poster
          return (
            <div key={String(sim)}>
              <video
                playsInline
                muted
                preload="auto"
                poster={poster && file(poster)}
                src={file(sim ? coverPair.pair.sim : coverPair.pair.real)}
                onError={() => setBlocked(true)}
              />
              <span>{sim ? 'Simulation' : 'Real world'}</span>
            </div>
          )
        })}
        <i />
      </div>
      <div className="film-strip">
        <span>{blocked ? 'Open Watch replay to view footage' : coverPair.title}</span>
        <b />
        <time aria-hidden="true">{counted(start)}</time>
      </div>
    </div>
  )
}
