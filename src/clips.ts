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
  // Whose reconstruction a replay pair shows when it is not an agent's, shown as written.
  label?: string
  // The model of the agent whose reconstruction a replay pair shows.
  agent?: string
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
    // Picture size of both videos in pixels. Without it the player lays out a square picture.
    width?: number
    height?: number
    // With a frame count the player steps by frame. Bookmarks are frame numbers.
    frames?: number
    fps?: number
    cues?: [frame: number, label: string][]
    // Frame the Replay studio opens the pair on. Without it the pair opens on its first frame.
    start?: number
    // Comparison view the pair opens in, side by side unless given, and where the wipe
    // divider starts, in percent of the width from the left.
    view?: 'side' | 'wipe' | 'blend'
    divider?: number
    // Sheet of 24 matched frame pairs for the hover preview. See scripts/replay-posters.mjs.
    timeline?: string
  }
}
export type Pair = Demo & { pair: NonNullable<Demo['pair']> }
// Width over height of a pair's picture.
export const shape = ({ pair }: Pair) => (pair.width && pair.height ? pair.width / pair.height : 1)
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
// The replay pair of a task, if it has one.
export const pairOf = (id: string) => pairs.find((p) => p.id === id)
export const clips = (track: Track) =>
  demos.filter((d) => d.track === track && !pairs.includes(d as Pair))
