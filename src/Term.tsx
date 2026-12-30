import { useId, useRef, useState, type ReactNode } from 'react'
import { Info } from 'lucide-react'

// Plain-language hints, shown where a term is used. The Methodology section has the detail.
export const glossary = {
  kd: 'K replay plays back the measured robot states. D replay drives the robot with the recorded commands.',
  controls:
    'Negative controls are cases that must not succeed. They guard against a scene that would pass anything.',
  cal: 'Cal is a calibration check. The outline of the simulated robot must match the recorded image.',
  look: 'Look is how closely the simulation resembles the recording: surfaces, objects and robot. It is measured separately from the physical score.',
  log: 'A physical log is the physical replay result on its own. When a submission fails verification the log is kept, and it never counts as a score.',
  work: 'Work is the one demonstration the agent is given. The recordings used for scoring stay private.',
}
type Key = keyof typeof glossary
const phrases: Record<string, Key> = {
  'K and D replay': 'kd',
  'negative controls': 'controls',
  'Cal gate': 'cal',
  'Physical logs': 'log',
}
const pattern = new RegExp('(' + Object.keys(phrases).join('|') + ')')

// A term with its hint. The hint opens on hover, focus or tap and stays inside its panel.
export function Term({
  k,
  text,
  below,
  children,
}: {
  k?: Key
  // A hint that is not in the glossary, such as an archive description.
  text?: string
  // Open under the term. Use it near the top of a clipped panel.
  below?: boolean
  // Without children the term is a small info mark.
  children?: ReactNode
}) {
  const id = useId()
  const anchor = useRef<HTMLSpanElement>(null)
  const [place, setPlace] = useState<{ left: number; width: number }>()
  function open() {
    const el = anchor.current!
    const box = el.getBoundingClientRect()
    const bounds = (el.closest('.panel, .wrap') ?? document.documentElement).getBoundingClientRect()
    const width = Math.min(280, bounds.width - 16)
    const left = Math.max(
      bounds.left + 8,
      Math.min(bounds.right - 8 - width, box.left + box.width / 2 - width / 2),
    )
    setPlace({ left: left - box.left, width })
  }
  return (
    <span
      ref={anchor}
      className={'term' + (children ? '' : ' mark') + (below ? ' below' : '')}
      tabIndex={0}
      aria-describedby={id}
      onPointerEnter={open}
      onFocus={open}
    >
      {children ?? <Info size={13} aria-label="What is this?" />}
      <span className="hint" role="tooltip" id={id} style={place}>
        {text ?? glossary[k!]}
      </span>
    </span>
  )
}

// Wrap the known terms in a sentence from the data.
export function Annotated({ text }: { text: string }) {
  return text.split(pattern).map((part, i) =>
    phrases[part] ? (
      <Term key={i} k={phrases[part]}>
        {part}
      </Term>
    ) : (
      part
    ),
  )
}
