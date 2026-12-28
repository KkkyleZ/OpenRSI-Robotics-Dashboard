import { useEffect, useState } from 'react'
import { tick } from './audio'

const sections = [
  ['top', 'Introduction'],
  ['gallery', 'Task gallery'],
  ['explorer', 'Run explorer'],
  ['replay', 'Replay studio'],
  ['method', 'Methodology'],
] as const

export function IndexRail({ jump }: { jump: (id: string) => void }) {
  const [section, set] = useState(0)
  useEffect(() => {
    const nodes = sections.map(([id]) => document.getElementById(id)!)
    let frame = 0
    const update = () => {
      frame = 0
      const line = window.innerHeight * 0.34
      const end = document.documentElement.scrollHeight - window.innerHeight - scrollY < 3
      set(
        end
          ? sections.length - 1
          : nodes.reduce((k, node, i) => (node.getBoundingClientRect().top <= line ? i : k), 0),
      )
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    const watch = new ResizeObserver(schedule)
    watch.observe(nodes[0])
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    update()
    return () => {
      cancelAnimationFrame(frame)
      watch.disconnect()
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [])
  return (
    <aside className="index-rail" aria-label="Page sections">
      {sections.map(([id, name], i) => (
        <button
          key={id}
          aria-current={section === i ? 'location' : undefined}
          onClick={() => {
            tick()
            jump(id)
          }}
          aria-label={'Go to ' + name}
        >
          <span>{name}</span>
        </button>
      ))}
      <i style={{ transform: 'translateY(' + section * 34 + 'px)' }} />
    </aside>
  )
}

// A pair of drafting samples in the margin of the illustration.
export function Proof() {
  return (
    <div className="proof" aria-hidden="true">
      <svg viewBox="0 0 144 48" fill="none" preserveAspectRatio="none">
        <defs>
          <pattern id="trace" width="6" height="6" patternUnits="userSpaceOnUse">
            <path d="M6 0H0V6" stroke="#537797" strokeWidth=".6" />
          </pattern>
          <clipPath id="window">
            <path d="M0 0h96v48H0z" />
          </clipPath>
        </defs>
        <rect x="96" width="48" height="48" fill="url(#trace)" />
        <g clipPath="url(#window)">
          <rect width="96" height="48" fill="#e9f2f8" />
          <path fill="#ffdcc7" d="M18 55q10-39 48-35t50-22v60H18" />
          <g stroke="#346384" strokeWidth=".45">
            {Array.from({ length: 32 }, (_, i) => (
              <path
                key={i}
                d={
                  'M-28 ' +
                  (10 + i * 2.9) +
                  ' C 5 ' +
                  (-24 + i * 2.9) +
                  ' 27 ' +
                  (-3 + i * 1.45) +
                  ' 54 ' +
                  (-10 + i * 1.93) +
                  ' S 100 ' +
                  (7 + i * 2.4) +
                  ' 120 ' +
                  (-38 + i * 2.5)
                }
              />
            ))}
          </g>
        </g>
        <path d="M96 0v48" stroke="#7591a8" strokeWidth=".5" />
      </svg>
      <b />
      <b />
      <b />
    </div>
  )
}
