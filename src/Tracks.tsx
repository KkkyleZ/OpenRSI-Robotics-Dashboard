import { tracks, trackKeys, type Evaluated, type Track } from './archive'
import { sweep } from './audio'
import { facts, models } from './facts'

const kinds: Record<Evaluated, [label: string, hint: string]> = {
  agent: ['Agent run', "These scores come from an AI agent's own submissions."],
  program: ['Reference program', 'These scores come from a fixed reference program, not from an agent.'],
  policy: ['Reference policy', 'These scores come from reference policies, not from an agent.'],
}
// Says whose result a table or chart shows.
export function Who({ track, model, short }: { track: Track; model?: string; short?: boolean }) {
  const { evaluated } = tracks[track]
  const [label, hint] = kinds[evaluated]
  const name = model ?? tracks[track].model ?? (track === 'real2sim' ? models.join(', ') : undefined)
  return (
    <span className={'who ' + evaluated} title={hint + (short && name ? ' ' + name + '.' : '')}>
      <i aria-hidden="true" />
      {label}
      {name && !short && <b>{name}</b>}
    </span>
  )
}

// The whole site at a glance: four tracks, what each tests and who was evaluated.
export function Overview({ track }: { track: Track }) {
  return (
    <section className="wrap tracks" aria-label="All benchmark tracks">
      <span className="label">{trackKeys.length} benchmark tracks</span>
      <div className="track-cards">
        {trackKeys.map((k, i) => (
          <a
            key={k}
            className="track-card"
            href={'#' + k}
            aria-current={k === track ? 'page' : undefined}
            onClick={() => {
              if (k !== track) sweep()
            }}
          >
            <span className="track-no">0{i + 1}</span>
            <Who track={k} short />
            <b>{tracks[k].title}</b>
            <p>{tracks[k].brief}</p>
            <span className="track-facts">
              {facts[k].slice(0, 2).map((fact) => (
                <span key={fact}>{fact}</span>
              ))}
            </span>
          </a>
        ))}
      </div>
    </section>
  )
}
