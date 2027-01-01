import { runs } from './archive'
import { pairs } from './clips'
import lengths from './data/lengths.json'

// Arm count describes the platform. The material tag describes the manipulated object.
export const facets = [
  ['Arms', 'Single arm', 'Dual arm'],
  ['Tool', 'Gripper', 'Dexterous hand'],
  ['Object', 'Rigid', 'Deformable'],
] as const
type Hardware = [(typeof facets)[0][1 | 2], (typeof facets)[1][1 | 2], (typeof facets)[2][1 | 2], string]
const hardware: Record<keyof typeof lengths, Hardware> = {
  'fr3-duo-01': ['Dual arm', 'Gripper', 'Rigid', 'Franka FR3 Duo'],
  G518: ['Dual arm', 'Gripper', 'Rigid', 'AgileX'],
  D050: ['Dual arm', 'Dexterous hand', 'Rigid', 'Dexmate Vega-1 · Sharpa Wave'],
  'AGI-BED': ['Dual arm', 'Gripper', 'Rigid', 'AgiBot G2A'],
  R04062: ['Single arm', 'Gripper', 'Deformable', 'Franka Panda · Robotiq 2F-85'],
  'AGI-TABLE': ['Dual arm', 'Gripper', 'Rigid', 'AgiBot G2A'],
  D001: ['Dual arm', 'Dexterous hand', 'Rigid', 'SharpaDex · Sharpa Wave'],
  D029: ['Dual arm', 'Dexterous hand', 'Rigid', 'SharpaDex · Sharpa Wave'],
  G006: ['Single arm', 'Gripper', 'Rigid', 'Franka Panda'],
  N005: ['Dual arm', 'Gripper', 'Rigid', 'AgiBot G2A'],
}
export const gallery = (Object.keys(hardware) as (keyof typeof hardware)[]).map((id) => {
  const sources = runs.filter((r) => r.tasks.some((t) => t.id === id))
  const task = sources[0].tasks.find((t) => t.id === id)!
  const name = id === 'AGI-TABLE' ? 'Table reset' : task.name
  const [arms, tool, material, robot] = hardware[id]
  const tags = [arms, tool, material]
  const text = [name, id, task.name, robot, ...tags].join(' ').toLowerCase()
  return { id, name, tags, robot, text, sources, duration: lengths[id] }
})
export type Entry = (typeof gallery)[number]
// Tasks with a Work clip and poster under public/media: the gallery's clips and the
// recordings of the replay pairs. Any other task shows without a thumbnail or Work video.
const stem = (id: string) => 'media/' + id
// G004 and R38025 keep their Work clip for Run explorer without a ring or a pair.
const clipOnly = ['G004', 'R38025']
export const filmed = (id: string) =>
  id in lengths ||
  clipOnly.includes(id) ||
  pairs.some((p) => p.id === id && p.pair.real === stem(id) + '.mp4' && p.poster === stem(id) + '.jpg')
export const position = (n: number) => ((n % 10) + 10) % 10
export const stamp = (s: number) =>
  Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0')
export const cue = (row: Entry, slot: number) => (row.duration * (slot + 0.5)) / 10
