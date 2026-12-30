import { Fragment, useState } from 'react'
import { bestOf, present } from './archive'
import { useEntrance } from './entrance'
import { tick } from './audio'
import { Term, type glossary } from './Term'

// One line of a plot on the 0 to 1 scale. A null point is a gap.
export interface Series {
  key: string
  name: string
  points: (number | null)[]
  color: string
  // The best-so-far trace: drawn as steps over a shaded area, with its record labelled.
  step?: boolean
  // Colour of the value in the tooltip, where the line colour is too light for text.
  ink?: string
  // Index of one point to emphasise, such as the round that counts.
  mark?: number
  // Glossary entry explained next to the legend entry.
  hint?: keyof typeof glossary
}
// A level drawn across the plot, such as a pass line.
export interface Level {
  value: number
  name: string
  color: string
  // Put the label under the line.
  below?: boolean
  // Put the label at the right end, where it is clear of the curves.
  end?: boolean
}
const percent = (v: number) => v * 100 + '%'

// Scores by entry: lines, legend, keyboard and pointer inspection. The values are never interpolated.
export function Plot({
  series,
  frame = null,
  unit,
  label,
  levels = [],
  digits = 3,
  flag,
}: {
  series: Series[]
  // Index of the last entry drawn while a curve plays. Null draws all of them.
  frame?: number | null
  // What one step along the x-axis is: Submission, Round.
  unit: string
  label: string
  levels?: Level[]
  // Decimals in the tooltip. Scores are shown as precisely as they were recorded.
  digits?: number
  // A remark on one entry, shown in the tooltip.
  flag?: (index: number) => string | undefined
}) {
  const axes = useEntrance<HTMLDivElement>(0.28)
  const [hover, setHover] = useState<number | null>(null)
  const [hidden, setHidden] = useState<string[]>([])
  const n = Math.max(...series.map((s) => s.points.length))
  const show = (v: number | null | undefined) => (present(v ?? null) ? v!.toFixed(digits) : '—')
  // Series may differ in length. Each one is padded to the longest.
  const active = series.map((s) => ({
    ...s,
    points: Array.from({ length: n }, (_, i) =>
      frame === null || i <= frame ? (s.points[i] ?? null) : null,
    ),
  }))
  const shown = active.filter((s) => !hidden.includes(s.key))
  const cursor = frame ?? hover
  const peaks = shown.find((s) => s.step)?.points ?? []
  const record = bestOf(peaks)
  const recordAt = record === null ? -1 : peaks.indexOf(record)
  const abovePeak =
    record !== null &&
    record > 0.25 &&
    shown.some((series) =>
      series.points.some((v, i) => v !== null && v > record && Math.abs(i - recordAt) <= n * 0.18),
    )
  const cursorHeight = cursor === null ? null : bestOf(shown.map((s) => s.points[cursor]))
  const end = frame ?? n - 1
  const x = (i: number) => i / Math.max(1, n - 1)
  const path = (s: Series) =>
    s.points
      .map((v, i) => {
        if (v === null) return ''
        const point = x(i) * 740 + ',' + (1 - v) * 222
        return i === 0 || s.points[i - 1] === null
          ? 'M' + point
          : s.step
            ? 'H' + x(i) * 740 + 'V' + (1 - v) * 222
            : 'L' + point
      })
      .join(' ')
  const step = Math.max(1, Math.ceil((n - 1) / 6))
  const labels = Array.from(
    new Set([
      1,
      ...Array.from({ length: 6 }, (_, i) => step * (i + 1)).filter((t) => t > 1 && t < n - step * 0.42),
      n,
    ]),
  )
  const toggle = (key: string) => {
    tick()
    if (hidden.includes(key)) setHidden(hidden.filter((k) => key !== k))
    else setHidden(shown.length === 1 ? [] : [...hidden, key])
  }
  return (
    <>
      <div className="legend">
        {active.map((s) => (
          <Fragment key={s.key}>
            <button
              className={hidden.includes(s.key) ? 'switched-off' : ''}
              aria-pressed={!hidden.includes(s.key)}
              disabled={active.length === 1}
              onClick={() => toggle(s.key)}
            >
              <i style={{ color: s.color }} />
              {s.name}
            </button>
            {s.hint && <Term k={s.hint} below />}
          </Fragment>
        ))}
      </div>
      <div className="axes" ref={axes}>
        <div
          className={frame === null ? 'plot' : 'plot running'}
          tabIndex={0}
          role="slider"
          aria-label={label}
          aria-valuemin={1}
          aria-valuemax={n}
          aria-valuenow={(cursor ?? n - 1) + 1}
          aria-valuetext={shown.map((s) => s.name + ' ' + show(s.points[cursor ?? n - 1])).join(', ')}
          onPointerMove={(e) => {
            const b = e.currentTarget.getBoundingClientRect()
            setHover(
              Math.max(0, Math.min(n - 1, Math.round(((e.clientX - b.left) / b.width) * (n - 1)))),
            )
          }}
          onPointerLeave={() => setHover(null)}
          onBlur={() => setHover(null)}
          onKeyDown={(e) => {
            if (!['ArrowLeft', 'ArrowRight', 'Escape', 'Home', 'End'].includes(e.key)) return
            e.preventDefault()
            if (e.key === 'Escape') setHover(null)
            else if (e.key === 'Home' || e.key === 'End') setHover(e.key === 'End' ? n - 1 : 0)
            else
              setHover(
                Math.min(
                  n - 1,
                  Math.max(
                    0,
                    (hover ?? (e.key === 'ArrowLeft' ? n : -1)) + (e.key === 'ArrowLeft' ? -1 : 1),
                  ),
                ),
              )
          }}
        >
          {[1, 0.75, 0.5, 0.25, 0].map((v) => (
            <div key={v} className="gridline" style={{ top: percent(1 - v) }}>
              <span>{v.toFixed(2)}</span>
            </div>
          ))}
          {levels.map((l) => (
            <div
              key={l.name}
              className={'level' + (l.below ? ' below' : '') + (l.end ? ' end' : '')}
              style={{ top: percent(1 - l.value), color: l.color }}
            >
              <span>
                {l.name} {l.value.toFixed(digits)}
              </span>
            </div>
          ))}
          {labels.map((v) => (
            <span key={v} className="xtick" style={{ left: percent(x(v - 1)) }}>
              {v}
            </span>
          ))}
          <div
            className="lines"
            onAnimationEnd={(e) => {
              if (e.animationName === 'plotIn') axes.current?.classList.add('drawn')
            }}
          >
            <svg viewBox="0 0 740 222" preserveAspectRatio="none" aria-hidden="true">
              {shown.some((s) => s.step) && (
                <defs>
                  <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
                    <stop stopColor="#ff7832" stopOpacity=".16" />
                    <stop offset="1" stopColor="#ff7431" stopOpacity=".005" />
                  </linearGradient>
                </defs>
              )}
              {shown.map((s) => (
                <g key={s.key}>
                  {s.step && s.points.some(present) && (
                    <path
                      d={
                        path(s) +
                        ' L' +
                        x(end) * 740 +
                        ',222 L' +
                        x(s.points.findIndex(present)) * 740 +
                        ',222 Z'
                      }
                      fill="url(#fill)"
                      className="shade"
                    />
                  )}
                  <path
                    d={path(s)}
                    pathLength="1"
                    className="trace"
                    fill="none"
                    stroke={s.color}
                    strokeWidth={s.step ? 2.3 : 1.6}
                    vectorEffect="non-scaling-stroke"
                    strokeLinejoin="round"
                  />
                </g>
              ))}
            </svg>
            {shown.map((s) =>
              s.points.map(
                (v, i) =>
                  v !== null &&
                  (!s.step || i === recordAt || (i === end && frame !== null)) && (
                    <i
                      key={s.key + i}
                      className={
                        'point ' + ((s.step && i === recordAt) || s.mark === i ? 'endpoint' : '')
                      }
                      style={{ left: percent(x(i)), top: percent(1 - v), background: s.color }}
                    />
                  ),
              ),
            )}
          </div>
          {record !== null && recordAt >= 0 && cursor === null && record > 0 && (
            <div
              className={
                'record-mark' + (abovePeak ? ' below' : '') + (x(recordAt) > 0.76 ? ' align-right' : '')
              }
              style={{ left: percent(x(recordAt)), top: percent(1 - record) }}
              aria-hidden="true"
            >
              <span>
                #{recordAt + 1} · {show(record)}
              </span>
            </div>
          )}
          {cursor !== null && (
            <div className="guide" style={{ left: percent(x(cursor)) }}>
              {shown.map((s) => {
                const v = s.points[cursor]
                return v !== null ? (
                  <i
                    key={s.key}
                    className="point"
                    style={{ top: percent(1 - v), background: s.color }}
                  />
                ) : null
              })}
              <div
                className={
                  'tip ' +
                  (x(cursor) > 0.5 ? 'before' : '') +
                  (cursorHeight !== null && cursorHeight > 0.52 ? ' low' : '')
                }
              >
                <strong>
                  {unit} {cursor + 1}
                </strong>
                {shown.map((s) => (
                  <div key={s.key}>
                    {s.name} <b style={{ color: s.ink ?? s.color }}>{show(s.points[cursor])}</b>
                  </div>
                ))}
                {flag?.(cursor) && <small>{flag(cursor)}</small>}
              </div>
            </div>
          )}
        </div>
        <div className="xlabel">{unit}</div>
      </div>
    </>
  )
}
