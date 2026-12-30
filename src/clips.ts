import { asset } from './assets'
import type { Track } from './archive'
import list from './data/demos.json'

// One entry of src/data/demos.json. File paths are relative to public/.
export interface Demo {
  track: Track
  id: string
  title: string
  caption: string
  // Outcome in a few words, shown as written.
  result?: string
  video?: string
  poster?: string
  // Seconds.
  duration?: number
  // Replaces the standard line under a Replay studio pair.
  note?: string
  // A real recording and its simulation on one clock.
  pair?: {
    real: string
    sim: string
    simPoster?: string
    // With a frame count the player steps by frame. Bookmarks are frame numbers.
    frames?: number
    fps?: number
    cues?: [frame: number, label: string][]
    // Sheet of 24 matched frame pairs for the hover preview. See scripts/replay-posters.mjs.
    timeline?: string
  }
}
export type Pair = Demo & { pair: NonNullable<Demo['pair']> }
export const demos = list as unknown as Demo[]
// Resolve through the asset helper so a subpath and the offline file both work.
// A file missing from the offline store falls back to its path and fails like any missing clip.
export function file(path: string) {
  const key = './' + path.replace(/^(\.?\/)+/, '')
  try {
    return asset(key)
  } catch {
    return key
  }
}
// Real2Sim pairs open in the Replay studio. Every other entry is a clip in its track's grid.
export const pairs = demos.filter((d): d is Pair => d.track === 'real2sim' && !!d.pair)
export const clips = (track: Track) =>
  demos.filter((d) => d.track === track && !pairs.includes(d as Pair))
