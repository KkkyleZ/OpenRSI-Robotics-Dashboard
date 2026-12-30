import { asset } from './assets'
import legacy from './data/dec19.json'
import wide from './data/dec20.json'
import p8 from './data/dec27.json'

export const dashboard = 'https://github.com/OpenRSI-Foundation/OpenRSI-Robotics-Dashboard'
const protocols = dashboard + '/blob/main/PROTOCOLS.md#'
// Whose results a track reports: an agent's own run, or a reference supplied with the benchmark.
export type Evaluated = 'agent' | 'program' | 'policy'
interface TrackInfo {
  title: string
  action: string
  blurb: string
  // The blurb in one line, for the overview cards.
  brief: string
  evaluated: Evaluated
  // Agent model, where one model covers the whole track. Real2Sim names it per archive.
  model?: string
  source: string
}
export const tracks: Record<'real2sim' | 'static' | 'dynamic' | 'generation', TrackInfo> = {
  real2sim: {
    title: 'Real2Sim',
    action: 'Watch replay',
    blurb:
      'Can AI agents reconstruct the physical world in simulation from a single robot demonstration?',
    brief: 'Reconstruct a real scene in simulation from a single demonstration.',
    evaluated: 'agent',
    source: protocols + 'real2sim',
  },
  static: {
    title: 'RUA Static',
    action: 'Explore tasks',
    blurb: 'Agents solve manipulation tasks from the same starting scene, one attempt at a time.',
    brief: 'Manipulation tasks from the same starting scene, one attempt at a time.',
    evaluated: 'agent',
    model: 'Claude Opus 5.5 Max',
    source: protocols + 'rua-static',
  },
  dynamic: {
    title: 'RUA Dynamic',
    action: 'View pilot',
    blurb: 'A shot on goal tests whether an agent can act while the world keeps moving.',
    brief: 'Act while the world keeps moving.',
    evaluated: 'program',
    source: protocols + 'rua-dynamic',
  },
  generation: {
    title: 'Generation',
    action: 'Explore courses',
    blurb:
      'Agents design training environments and learn policies that must transfer to unseen terrain in a different physics engine.',
    brief: 'Train policies that transfer to unseen terrain in a different physics engine.',
    evaluated: 'policy',
    source: protocols + 'generation',
  },
}
export type Track = keyof typeof tracks
export const trackKeys = Object.keys(tracks) as Track[]

export interface Trial {
  score: number | null
  physical: number | null
  look: number | null
  status: string
}
export interface Task {
  id: string
  name: string
  note: string
  response: boolean
  rounds: Trial[]
}
export interface Run {
  id: string
  label: string
  // Archive name on its own, and what sets the archive apart in one plain line.
  short: string
  about: string
  date: string
  // ISO time of the snapshot. The date menu lists the newest first.
  recorded: string
  model: string
  // The archive reports Look and keeps a physical log next to each score.
  look: boolean
  // What one entry of a task is: every submission, or only the rounds with a valid score.
  unit: string
  // The archive line is a caveat about how its scores came about. It stays visible.
  flagged?: boolean
  tasks: Task[]
  source: string
}
export const present = (x: number | null): x is number => x !== null && Number.isFinite(x)
export const bestOf = (values: (number | null)[]) => {
  const valid = values.filter(present)
  return valid.length ? Math.max(...valid) : null
}
// Tasks by best valid score, highest first, and by id where scores tie. Tasks without
// a valid score follow. A response-only measurement is not a reconstruction score and
// always comes last. The first task of an archive is the one it opens on.
const top = (t: Task) => bestOf(t.rounds.map((r) => r.score))
const rank = (t: Task) => (t.response ? 2 : top(t) === null ? 1 : 0)
const ordered = (tasks: Task[]) =>
  [...tasks].sort(
    (a, b) =>
      rank(a) - rank(b) || (top(b) ?? 0) - (top(a) ?? 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  )
const details: Record<string, [string, string]> = {
  D001: [
    'Cup nesting',
    'The robot moved several cups. No submission completed the full nesting sequence.',
  ],
  D029: [
    'Battery transfer',
    'This task scores grasp and transfer only. Five submissions failed validation and have no score.',
  ],
  G518: [
    'Pipe assembly',
    'Contact, grasp and transport earned partial credit. No submission earned full assembly credit.',
  ],
  G006: [
    'Cabinet assembly',
    'The visual decoder failed on every submission in this snapshot. Physical logs are shown separately. No submission has a valid overall score.',
  ],
  N005: [
    'Restock toiletries',
    'The visual decoder failed on every submission in this snapshot. Physical logs are shown separately. No submission has a valid overall score.',
  ],
}
const archives: Run[] = [
  {
    id: 'dec19',
    label: 'Ladder2',
    short: 'Ladder2',
    about:
      'Manipulation tasks scored by physical replay, plus a separate measurement of robot response.',
    date: 'Dec 19, 2026',
    recorded: legacy.date,
    model: 'GPT-6.3 Astra · High',
    look: false,
    unit: 'submission',
    source: dashboard + '/blob/main/src/data/dec19.json',
    tasks: legacy.tasks.map((t) => ({
      ...t,
      name: t.id === 'fr3-duo-01' ? 'Dual-arm handoff' : t.name,
      response: t.scope === 'response-only',
      rounds: t.scores.map((score) => ({ score, physical: score, look: null, status: 'completed' })),
    })),
  },
  {
    id: 'dec20',
    label: 'Ladder2-' + wide.tasks.length,
    short: 'Ladder2-' + wide.tasks.length,
    about:
      'For ' +
      wide.tasks.filter((t) => t.feedback === 'rescored').length +
      ' of ' +
      wide.tasks.length +
      ' tasks the agent saw extra process feedback while searching, and each round was rescored afterwards.',
    date: 'Dec 20, 2026',
    recorded: wide.date,
    model: 'GPT-6.3 Astra · High',
    look: false,
    // The archive lists rounds with a valid score only. Other submissions are not in it.
    unit: 'valid round',
    flagged: true,
    source: dashboard + '/blob/main/src/data/dec20.json',
    tasks: wide.tasks.map((t) => ({
      ...t,
      response: t.scope === 'response-only',
      rounds: t.scores.map((score) => ({ score, physical: score, look: null, status: 'completed' })),
    })),
  },
  {
    id: 'dec27',
    label: 'P8 · Physics + Look',
    short: 'P8',
    about: 'Physical replay scores, with visual similarity (Look) measured separately.',
    date: 'Dec 27, 2026',
    recorded: p8.utc,
    model: 'GPT-6.3 Astra · Max',
    look: true,
    unit: 'submission',
    source: dashboard + '/blob/main/src/data/dec27.json',
    tasks: p8.tasks.map((t) => ({
      ...t,
      name: details[t.id][0],
      note: details[t.id][1],
      response: false,
    })),
  },
]
// Newest first, as the date menu lists them.
export const runs = archives
  .map((run) => ({ ...run, tasks: ordered(run.tasks) }))
  .sort((a, b) => b.recorded.localeCompare(a.recorded))
// The explorer opens on the archive that covers the most tasks. The newer one wins a tie.
export const opening = runs.reduce((most, run) => (run.tasks.length > most.tasks.length ? run : most))
export const media = (id: string, ext = 'jpg') => asset('./media/' + id + '.' + ext)
export const fmt = (x: number | null) => (present(x) ? x.toFixed(3) : '—')
export function downloadCSV(run: Run) {
  const header = [
    'archive',
    'model',
    'task_id',
    'task',
    'measurement',
    'submission',
    'status',
    'score',
    'physical_log',
    'look',
  ]
  const rows = run.tasks.flatMap((t) =>
    t.rounds.map((r, i) => [
      run.id,
      run.model,
      t.id,
      t.name,
      t.response ? 'response-only' : 'task',
      i + 1,
      r.status,
      r.score,
      t.response ? null : r.physical,
      r.look,
    ]),
  )
  const csv = [header, ...rows]
    .map((row) => row.map((cell) => '"' + String(cell ?? '').replaceAll('"', '""') + '"').join(','))
    .join('\r\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'openrsi-real2sim-' + run.id + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
