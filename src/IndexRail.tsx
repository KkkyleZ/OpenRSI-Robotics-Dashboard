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
