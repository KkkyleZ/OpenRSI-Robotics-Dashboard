import { useState } from 'react'
import { ArrowUpRight, Info, Search } from 'lucide-react'
import data from './data/other.json'
import recorded from './data/trials.json'
import { type Track, tracks } from './archive'
import { Demos } from './Demos'
import { facts } from './facts'
import { Plot } from './Plot'
import { Who } from './Tracks'

const config = {
  static: {
    title: 'Static manipulation',
    desc:
      'RoboWild · ' +
      tracks.static.model +
      ' · 8 hours per task. Official scores are binary. Diagnostic progress was computed after the run and did not affect the reward.',
    summary: facts.static,
  },
  generation: {
    title: 'Cross-engine transfer',
    desc: 'Each reference policy trains in MuJoCo and faces new terrain in a second engine. Best shows the reference Dev score rounded to 0.05. Times are per judge round on eight CPUs.',
    summary: facts.generation,
  },
  dynamic: {
    title: 'Streaming control',
    desc:
      'A fixed-pose reference and a stand-still baseline face ' +
      data.dynamic[0].total +
      ' private starts per task. Under the streaming clock the world keeps moving while the program computes. Under the stepped clock it waits. Both tasks can be solved without looking at the ball, so they check the integration and do not measure what streaming costs.',
    summary: [...facts.dynamic, 'TIDE · Streaming'],
  },
}
const two = (v: number) => v.toFixed(2)
const day = (date: string) =>
  new Date(date + 'T00:00:00Z').toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
// Agent trials on Generation courses, next to the reference policy on the same courses.
// They are trials, not benchmark runs: the weak points recorded with them are printed in full.
function Trials() {
  const { model, weak, courses, depth } = recorded.generation
  const colors = ['#5b6b7e', '#e64a08']
  return (
    <div className="trials">
      <div className="trials-top">
        <h3>Agent trials</h3>
        <span
          className="who agent"
          title="These scores come from trial runs of an AI agent, outside the benchmark harness."
        >
          <i aria-hidden="true" />
          Agent trial
          <b>{model}</b>
        </span>
      </div>
      <div className="trials-grid">
        <div>
          <div className="panel scroll versus">
            <div className="versus-top">
              <b>Agent against the reference policy</b>
              <small>
                {courses.length} courses · {courses.filter((c) => c.passed).length} passed
              </small>
            </div>
            <table>
              <thead>
                <tr>
                  <th>Robot</th>
                  <th className="rail-ends" aria-hidden="true">
                    <span>0</span>
                    <span>1</span>
                  </th>
                  <th>
                    <i className="key agent" aria-hidden="true" />
                    Agent
                  </th>
                  <th>
                    <i className="key reference" aria-hidden="true" />
                    Reference
                  </th>
                  <th>
                    <i className="key pass" aria-hidden="true" />
                    Pass line
                  </th>
                </tr>
              </thead>
              <tbody>
                {courses.map((c) => (
                  <tr key={c.id}>
                    <td>{c.robot}</td>
                    <td className="lead">
                      <span className="rail" aria-hidden="true">
                        <i className="pass" style={{ left: c.pass * 100 + '%' }} />
                        <i className="reference" style={{ left: c.reference * 100 + '%' }} />
                        <i className="agent" style={{ left: c.agent * 100 + '%' }} />
                      </span>
                    </td>
                    <td data-label="Agent" className="accent">
                      {two(c.agent)}
                    </td>
                    <td data-label="Reference">{two(c.reference)}</td>
                    <td data-label="Pass line">{two(c.pass)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="fine weak">Weak points: {weak.join(' · ')}.</p>
        </div>
        <article className="chart panel">
          <div className="chart-heading">
            <div>
              <h3>Go2 depth course</h3>
              <p>
                {depth.id} <span>/</span> {depth.trials.length} trials
              </p>
            </div>
          </div>
          <Plot
            series={depth.trials.map((t, i) => ({
              key: 'trial' + i,
              name: 'Trial ' + (i + 1),
              points: t.scores,
              color: colors[i % colors.length],
              ink: i ? 'var(--rust)' : undefined,
              mark: t.counting - 1,
            }))}
            unit="Round"
            label="Inspect score by round"
            digits={2}
            levels={[
              { value: depth.reference, name: 'Reference', color: '#6b7682' },
              { value: depth.pass, name: 'Pass line', color: '#008477', below: true, end: true },
            ]}
          />
          <p className="note">
            <Info size={15} />
            <span>
              {depth.trials
                .map(
                  (t, i) =>
                    'Trial ' +
                    (i + 1) +
                    ', ' +
                    day(t.date) +
                    ': round ' +
                    t.counting +
                    ' counts, ' +
                    (t.passed ? 'passed' : 'not passed') +
                    '.',
                )
                .join(' ')}{' '}
              {depth.note}
            </span>
          </p>
        </article>
      </div>
    </div>
  )
}
// An agent trial on a Dynamic pilot: every program it submitted, judged like the reference program.
// It is one trial, not a benchmark run: the weak points recorded with it are printed in full.
function Saves() {
  const { model, id, task, minutes, starts, all, weak, programs } = recorded.dynamic
  // The program in force at the end of each minute of the run, as a share of the starts it saves.
  const share = (count: (p: (typeof programs)[number]) => number, of: number) =>
    Array.from({ length: minutes }, (_, i) => {
      const sent = programs.filter((p) => p.minute !== null && p.minute <= i + 1)
      return sent.length ? count(sent[sent.length - 1]) / of : null
    })
  const reference = programs.find((p) => p.name === 'Reference')!
  return (
    <div className="trials">
      <div className="trials-top">
        <h3>Agent trial</h3>
        <span
          className="who agent"
          title="These counts come from one trial run of an AI agent, outside the benchmark harness."
        >
          <i aria-hidden="true" />
          Agent trial
          <b>{model}</b>
        </span>
      </div>
      <div className="trials-grid">
        <div>
          <div className="panel scroll versus">
            <div className="versus-top">
              <b>{task}</b>
              <small>
                {id} · {minutes} minutes
              </small>
            </div>
            <table>
              <thead>
                <tr>
                  <th>Program</th>
                  <th className="rail-ends" aria-hidden="true">
                    <span>0</span>
                    <span>{all.toLocaleString('en-US')}</span>
                  </th>
                  <th>Private starts</th>
                  <th>All starts</th>
                </tr>
              </thead>
              <tbody>
                {programs.map((p) => (
                  <tr key={p.name}>
                    <td>
                      {p.name}
                      {p.minute !== null && <small> · minute {Math.floor(p.minute)}</small>}
                    </td>
                    <td className="lead">
                      <span className="rail" aria-hidden="true">
                        <i
                          className={p.minute === null ? 'reference' : 'agent'}
                          style={{ left: (p.all / all) * 100 + '%' }}
                        />
                      </span>
                    </td>
                    <td data-label="Private starts" className={p.minute === null ? '' : 'accent'}>
                      {p.private} / {starts}
                    </td>
                    <td data-label="All starts">{p.all}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="fine weak">Weak points: {weak.join(' · ')}.</p>
        </div>
        <article className="chart panel">
          <div className="chart-heading">
            <div>
              <h3>Saves by minute</h3>
              <p>
                {id} <span>/</span> {programs.filter((p) => p.minute !== null).length} submissions
              </p>
            </div>
          </div>
          <Plot
            series={[
              {
                key: 'private',
                name: starts + ' private starts',
                points: share((p) => p.private, starts),
                color: '#e64a08',
                ink: 'var(--rust)',
                step: true,
              },
              {
                key: 'all',
                name: 'All ' + all.toLocaleString('en-US') + ' starts',
                points: share((p) => p.all, all),
                color: '#5b6b7e',
              },
            ]}
            unit="Minute"
            label="Inspect saves by minute"
            digits={2}
            levels={[
              {
                value: reference.private / starts,
                name: 'Reference',
                color: '#6b7682',
                end: true,
              },
            ]}
          />
          <p className="note">
            <Info size={15} />
            <span>
              Share of starts saved by the program in force at each minute of the run. The agent
              submitted three programs in the first half hour and kept the third.
            </span>
          </p>
        </article>
      </div>
    </div>
  )
}
export function Other({ track }: { track: Exclude<Track, 'real2sim'> }) {
  const [q, setQ] = useState('')
  const details = config[track]
  const tests = data.static.filter((t) =>
    (t.id + ' ' + t.task).toLowerCase().includes(q.toLowerCase().trim()),
  )
  return (
    <section className="section other" id="explorer">
      <div className="heading">
        <h2>{details.title}</h2>
        <Who track={track} />
        <a className="subtle" href={tracks[track].source} target="_blank" rel="noreferrer">
          Task details <ArrowUpRight size={14} />
        </a>
      </div>
      <p>{details.desc}</p>
      <Demos track={track} />
      {track === 'generation' && <Trials />}
      {track === 'dynamic' && <Saves />}
      <div className="other-stats">
        {details.summary.map((item) => (
          <span key={item}>{item}</span>
        ))}
        {track === 'static' && (
          <label>
            <Search size={15} />
            <input
              type="search"
              aria-label="Search static tasks"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search tasks"
            />
          </label>
        )}
      </div>
      <div className="panel scroll">
        {track === 'static' && (
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Goal</th>
                <th>Submissions</th>
                <th>First</th>
                <th>Best</th>
                <th>Progress</th>
              </tr>
            </thead>
            <tbody>
              {tests.map((t) => (
                <tr key={t.id}>
                  <td>{t.id}</td>
                  <td className="lead">{t.task}</td>
                  <td data-label="Submissions">{t.attempts}</td>
                  <td data-label="First">{t.first ?? '—'}</td>
                  <td data-label="Best" className={t.best ? 'accent' : ''}>
                    {t.best ?? '—'}
                  </td>
                  <td data-label="Progress">{t.progress === null ? '—' : t.progress + '%'}</td>
                </tr>
              ))}
              {!tests.length && (
                <tr>
                  <td colSpan={6}>
                    No matching tasks. <button onClick={() => setQ('')}>Clear search</button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
        {track === 'generation' && (
          <table>
            <thead>
              <tr>
                <th>Robot</th>
                <th>Course</th>
                <th>Threshold</th>
                <th>Best</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              {data.generation.map((t) => (
                <tr key={t.id}>
                  <td>{t.robot}</td>
                  <td className="lead">{t.course}</td>
                  <td data-label="Threshold">{t.pass.toFixed(2)}</td>
                  <td data-label="Best" className="accent">
                    {t.best.toFixed(2)}
                  </td>
                  <td data-label="Time">{t.duration}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {track === 'dynamic' && (
          <table>
            <thead>
              <tr>
                <th>Task</th>
                <th>Goal</th>
                <th>Program</th>
                <th>Streaming clock</th>
                <th>Stepped clock</th>
              </tr>
            </thead>
            <tbody>
              {data.dynamic.flatMap((t) =>
                t.programs.map((p) => (
                  <tr key={t.id + p.name}>
                    <td>{t.id}</td>
                    <td className="lead">{t.task}</td>
                    <td data-label="Program" className="wide">
                      {p.name}
                    </td>
                    <td data-label="Streaming" className="accent">
                      {p.streaming} / {t.total}
                    </td>
                    <td data-label="Stepped">
                      {p.stepped} / {t.total}
                    </td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        )}
      </div>
      {track === 'static' && (
        <a
          className="link"
          href="https://rua-static-29.lemonyash128.chatgpt.site/"
          target="_blank"
          rel="noreferrer"
        >
          Open multi-camera review <ArrowUpRight size={15} />
        </a>
      )}
    </section>
  )
}
