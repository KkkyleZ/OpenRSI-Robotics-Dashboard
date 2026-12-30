import { runs, type Track } from './archive'
import data from './data/other.json'

// Headline facts for each track, counted from the data files. Nothing here is typed in by hand.
const count = (n: number, one: string, many = one + 's') => n + ' ' + (n === 1 ? one : many)
const unique = (values: string[]) => new Set(values).size
const starts = new Set(data.dynamic.map((t) => t.total))
export const facts: Record<Track, string[]> = {
  real2sim: [
    count(unique(runs.flatMap((r) => r.tasks.map((t) => t.id))), 'task'),
    count(
      runs.reduce((n, r) => n + r.tasks.reduce((m, t) => m + t.rounds.length, 0), 0),
      // One archive lists valid rounds only, so the total counts rounds, not submissions.
      'round',
    ),
  ],
  static: [
    count(data.static.length, 'task'),
    data.static.filter((t) => t.best === 1).length + ' solved',
    count(
      data.static.reduce((n, t) => n + t.attempts, 0),
      'submission',
    ),
  ],
  dynamic: [
    count(data.dynamic.length, 'pilot'),
    ...(starts.size === 1 ? [[...starts][0] + ' starts each'] : []),
  ],
  generation: [
    count(data.generation.length, 'course'),
    count(unique(data.generation.map((t) => t.robot)), 'robot'),
    count(data.generation.filter((t) => t.best >= t.pass).length, 'reference pass', 'reference passes'),
  ],
}
// The agent model behind a track, as far as one name covers it.
export const models = [...new Set(runs.map((r) => r.model.split(' · ')[0]))]
