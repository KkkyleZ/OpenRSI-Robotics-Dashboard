import { bestOf, fmt, present, type Run } from './archive'
import { tick } from './audio'

const ink = ['#c04b2a', '#286488', '#778140', '#a76a22', '#855669', '#2a796c']

// The two sessions use different metrics. Only compare submissions within a task.
export function Snapshot({ run, choose }: { run: Run; choose: (id: string) => void }) {
  const longest = Math.max(...run.tasks.map((t) => t.rounds.length))
  const total = run.tasks.reduce((n, t) => n + t.rounds.length, 0)
  return (
    <section className="snapshot" aria-labelledby="snapshot-heading">
      <div className="snapshot-intro">
        <h2 id="snapshot-heading">
          One hour <em>per task</em>
        </h2>
        <p>
          {run.label} · {run.date}
        </p>
        <p>
          {run.tasks.length} tasks · {total} submissions
        </p>
        <small>{run.model}</small>
      </div>
      <div className="figures">
        <div className="fig-line fig-label">
          <span>Task</span>
          <span className="span-label">
            Score <i>0 — 1</i>
          </span>
          <span>First¹</span>
          <span>Best</span>
          <span className="hist-label">Submission history</span>
          <span>Tries</span>
        </div>
        {run.tasks.map((task, i) => {
          const values = task.rounds.map((r) => r.score)
          const first = values.find(present) ?? null
          const best = bestOf(values)
          return (
            <button
              key={run.id + task.id}
              className="fig-line fig-data"
              style={{ '--series': ink[i % ink.length], color: 'var(--series)' } as React.CSSProperties}
              aria-label={
                task.name +
                ', first valid ' +
                fmt(first) +
                ', best ' +
                fmt(best) +
                ', ' +
                values.length +
                ' submissions. View full curve'
              }
              onClick={() => {
                tick()
                choose(task.id)
              }}
            >
              <strong>
                {task.name}
                {task.response && '²'}
              </strong>
              <span className={'score-bar' + (best === null ? ' unscored' : '')} aria-hidden="true">
                {best !== null && (
                  <>
                    <i style={{ width: best * 100 + '%', animationDelay: 90 * i + 'ms' }} />
                    <b style={{ left: (first ?? 0) * 100 + '%', animationDelay: 90 * i + 'ms' }} />
                  </>
                )}
              </span>
              <span>{fmt(first)}</span>
              <strong>{fmt(best)}</strong>
              <svg
                className="history"
                viewBox={'0 0 ' + longest * 4 + ' 20'}
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                {values.map((d, j) => (
                  <rect
                    key={j}
                    x={j * 4}
                    width={3}
                    y={d == null ? 17 : 18 - 17 * d}
                    height={d == null ? 2 : 2 + 17 * d}
                    fill={d == null ? '#b8b6aa' : 'currentColor'}
                  />
                ))}
              </svg>
              <span>{values.length}</span>
            </button>
          )
        })}
        <p className="fig-note">
          ¹ The tick marks the first valid score.
          {run.tasks.some((t) => t.response)
            ? ' ² Motion response only.'
            : ' Gray marks indicate missing scores.'}{' '}
          Each task has its own success criteria.
        </p>
      </div>
    </section>
  )
}
