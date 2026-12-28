// Successive contours make the turn from the outside of the bowl to the foot.
// The moving highlight shares the cover's clock, including pause and reduced motion.
export function TransferNumeral() {
  return (
    <svg className="numeral" aria-hidden="true" viewBox="0 0 80 100" fill="none">
      {Array.from({ length: 5 }, (_, i) => {
        const t = i / 4
        const d = `M${6 + 16 * t} ${31 + t} C${7 + 16 * t} ${13 + 12 * t} ${21 + 5 * t} ${2 + 15 * t} 41 ${2 + 15 * t} C${61 - 10 * t} ${2 + 15 * t} ${74 - 17 * t} ${13 + 8 * t} ${74 - 17 * t} ${30 - t} C${74 - 17 * t} ${58 - 16 * t} ${31 - 14 * t} ${61 - 9 * t} ${25 - 19 * t} ${81 + 15 * t} H76`
        return (
          <g key={i}>
            <path strokeWidth="2.85" stroke="currentColor" d={d} />
            <path className="pulse" strokeWidth="3.05" stroke="white" pathLength="100" d={d} />
          </g>
        )
      })}
    </svg>
  )
}

type Section = 'gallery' | 'curves' | 'replay'
// The gallery fans out, the score curves rise, and the two replay views meet.
export function SectionMark({ kind }: { kind: Section }) {
  return (
    <svg
      className={'section-mark ' + kind + '-mark'}
      viewBox="0 0 38 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.45"
      aria-hidden="true"
    >
      {Array.from({ length: 6 }, (_, i) => {
        const x = 3 + i * 4
        if (kind === 'gallery') return <path key={i} d={`M${x + 9} 4 L${x} 28`} />
        if (kind === 'curves')
          return (
            <path key={i} d={`M2 ${29 - 2 * i} C20 ${29 - 2 * i} 14 ${14 - 2 * i} 36 ${14 - 2 * i}`} />
          )
        return <path key={i} d={`M${3 + i * 2.5} 4 L${16 + i * 3.6} 16 L${3 + i * 2.5} 28`} />
      })}
    </svg>
  )
}
