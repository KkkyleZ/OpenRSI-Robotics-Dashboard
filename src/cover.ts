import type { CSSProperties } from 'react'
import { asset } from './assets'
import type { Track } from './archive'

// Everything that is placed for a particular cover picture lives in this file.
// Positions are in picture units. Every cover is a 3:2 frame, 1500 wide and 1000 tall.
// Retune these numbers when a picture is replaced. The stylesheets only read the
// CSS variables derived below.
type Point = [x: number, y: number]
interface Cover {
  // File names under public/. Pictures of identical framing alternate, one per
  // cover cycle. With a single entry the cover never changes. The first one is the
  // default: it is the only one shown with reduced motion, and index.html preloads it.
  images: string[]
  // Cache key for the web build. Change it when a picture is replaced under the same name.
  // The preload link in index.html carries the Real2Sim key.
  stamp?: string
  // Corner brackets around the subject. Omit them for a picture without one subject.
  target?: { at: Point; width: number }
}
export const covers: Record<Track, Cover> = {
  // Three arm models hold the same cube in the same place: Franka Panda with a Robotiq
  // 2F-85, Franka FR3 with the Franka Hand, AgileX Piper.
  real2sim: {
    images: ['hero-studio.webp', 'hero-studio-fr3.webp', 'hero-studio-piper.webp'],
    stamp: 'models',
    target: { at: [738, 610], width: 247.5 },
  },
  static: { images: ['static.webp'], stamp: 'daylight', target: { at: [825, 520], width: 495 } },
  dynamic: { images: ['dynamic.webp'], stamp: 'daylight', target: { at: [405, 590], width: 270 } },
  generation: { images: ['generation.webp'], stamp: 'daylight' },
}

// Drawn on top of the Real2Sim picture only.
export const transfer = {
  // Where the two leader lines touch the picture: the rendered gripper and the drawn one.
  // The left pin lies on the gripper in all three pictures.
  pins: [
    [473, 478],
    [1011, 448],
  ] as Point[],
  // The REAL to SIM label. The leaders rise to its height and stop short of its ends.
  label: { at: [738, 313] as Point, width: 312 },
  // Cube outline. Front face clockwise from the top left corner, then the back face.
  cube: {
    front: [
      [636, 545],
      [801, 548],
      [797, 715],
      [634, 709],
    ] as Point[],
    back: [
      [680, 505],
      [840, 509],
      [837, 674],
      [677, 667],
    ] as Point[],
  },
  // Button over the cube that opens the footage.
  trigger: { at: [738, 610] as Point, width: 225 },
  // The photographed arm ends at the first x. The drawing layer is opaque from the second.
  photo: [465, 735],
  // Replay pair behind the cube, and the seconds of it that loop on the cover.
  film: { pair: 'fr3-duo-01', from: 8.2, to: 17.2 },
}

const across = (x: number) => +(x / 15).toFixed(3) + '%'
const down = (y: number) => +(y / 10).toFixed(3) + '%'
export function pictures(track: Track) {
  const { images, stamp } = covers[track]
  return images.map((name) => asset('./' + name) + (stamp && !window.openRSIAsset ? '?' + stamp : ''))
}
export function placement(track: Track) {
  const { target } = covers[track]
  const vars: Record<string, string> = {}
  if (target) {
    vars['--target-x'] = across(target.at[0])
    vars['--target-y'] = down(target.at[1])
    vars['--target-width'] = across(target.width)
  }
  if (track === 'real2sim') {
    const { label, trigger, photo } = transfer
    vars['--label-x'] = across(label.at[0])
    vars['--label-y'] = down(label.at[1])
    vars['--label-width'] = across(label.width)
    vars['--trigger-x'] = across(trigger.at[0])
    vars['--trigger-y'] = down(trigger.at[1])
    vars['--trigger-width'] = across(trigger.width)
    vars['--photo-end'] = across(photo[0])
    vars['--drawing-start'] = across(photo[1])
  }
  return vars as CSSProperties
}

// Each leader rises from its pin, turns 45 degrees and runs to the label.
const elbow = 45
const reach = 20
export function leaders() {
  const { pins, label } = transfer
  const [x, y] = label.at
  return pins
    .map(([px, py]) => {
      const side = px < x ? 1 : -1
      const end = x - side * (label.width / 2 + reach)
      return `M${px} ${py}V${y + elbow}L${px + side * elbow} ${y}H${end}`
    })
    .join('')
}
const line = (points: Point[]) => points.map(([x, y], i) => (i ? 'L' : 'M') + x + ' ' + y).join('')
export function cubeEdges() {
  const { front: f, back: b } = transfer.cube
  return {
    visible: line([f[0], b[0], b[1], f[1], f[0], f[3], f[2], f[1]]) + line([b[1], b[2], f[2]]),
    hidden: line([b[0], b[3], b[2]]) + line([b[3], f[3]]),
  }
}
