import { useEffect, useRef, useState } from 'react'
import { media, pairs } from './archive'

// The registration marks are part of the cover, never the recordings.
export function Transfer() {
  return (
    <div className="transfer" aria-hidden="true">
      <svg viewBox="0 0 1536 1024">
        {[
          [333, 131, 1],
          [1236, 232, 0.75],
          [899, 770, 0.55],
          [1057, 500, 0.45],
        ].map(([x, y, r], i) => (
          <g transform={`translate(${x} ${y}) scale(${r})`} key={x}>
            <path
              className="glint"
              style={{ animationDelay: -1.7 * i + 's' }}
              fill="#ed521f"
              d="M0 -44 Q2 -2 32 0 Q2 2 0 44 Q-2 2 -32 0 Q-2 -2 0 -44Z"
            />
          </g>
        ))}
        <path
          className="cube-outline"
          fill="none"
          stroke="#ffdfad"
          strokeWidth="3"
          d="M714 510L764 491L816 511L816 573L765 597L714 574ZM714 510L765 534L816 511M765 534V597"
        />
      </svg>
    </div>
  )
}

const start = 8.2,
  end = 17.2
const id = pairs[0].id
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
      counter.textContent =
        String(Math.floor(t)).padStart(2, '0') +
        '.' +
        String(Math.floor(t * 100) % 100).padStart(2, '0') +
        ' s'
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
      <div className="film">
        {['', '-sim'].map((suffix) => (
          <div key={suffix}>
            <video
              playsInline
              muted
              preload="auto"
              poster={media(id + suffix)}
              src={media(id + suffix, 'mp4')}
              onError={() => setBlocked(true)}
            />
            <span>{suffix ? 'Simulation' : 'Real world'}</span>
          </div>
        ))}
        <i />
      </div>
      <div className="film-strip">
        <span>{blocked ? 'Open Watch replay to view footage' : 'Dual-arm handoff'}</span>
        <b />
        <time aria-hidden="true">08.20 s</time>
      </div>
    </div>
  )
}
