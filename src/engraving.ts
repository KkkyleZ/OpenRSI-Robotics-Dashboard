import { filmDrawing } from './filmDrawing'
// The dial shares the video cylinder's orthographic projection. Its guide lines
// extend the blue drafting marks and orange cube on the Real2Sim cover.
export const crown = 126,
  foot = 124,
  pitch = 88,
  expanded = 220,
  radius = 380,
  flange = 58
export const inclination = (8 * Math.PI) / 180
const pi = Math.PI,
  tau = 2 * pi,
  d = Math.sin(inclination)
const accent = '#ff5914'
type C = CanvasRenderingContext2D
type Paint = CanvasGradient | string

function line(c: C, points: number[], color: Paint, width = 1, fill = false) {
  c.beginPath()
  c.moveTo(points[0], points[1])
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
  if (fill) {
    c.fillStyle = color
    c.fill()
  } else {
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }
}
function oval(c: C, y: number, r: number, color: Paint, w = 1) {
  c.beginPath()
  c.ellipse(0, y, r, r * d, 0, 0, tau)
  if (!w) {
    c.fillStyle = color
    c.fill()
  } else {
    c.lineWidth = w
    c.strokeStyle = color
    c.stroke()
  }
}
function arc(c: C, y: number, r: number, color: Paint, w = 1, from = 0, to = pi) {
  c.beginPath()
  c.ellipse(0, y, r, r * d, 0, from, to)
  c.strokeStyle = color
  c.lineWidth = w
  c.stroke()
}
function glow(c: C, x: number, y: number, rx: number, ry: number, color: string) {
  c.save()
  c.translate(x, y)
  c.scale(rx, ry)
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
  g.addColorStop(0, color)
  g.addColorStop(1, color.slice(0, 7) + '00')
  c.fillStyle = g
  c.fillRect(-1, -1, 2, 2)
  c.restore()
}
function gradient(c: C, r: number, colors: string[]) {
  const g = c.createLinearGradient(-r, 0, r, 0)
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
  return g
}
function band(c: C, y: number, r: number, h: number, fill: Paint) {
  c.beginPath()
  c.ellipse(0, y, r, r * d, 0, pi, 0, true)
  c.ellipse(0, y + h, r, r * d, 0, 0, pi)
  c.closePath()
  c.fillStyle = fill
  c.fill()
}

function ticks(c: C, y: number, r: number, n: number, color: string, rot = 0) {
  c.beginPath()
  for (let j = 0; j < n; j++) {
    const a = (j / n) * tau + rot
    const x = Math.cos(a),
      v = Math.sin(a) * d
    const l = j % 10 === 0 ? 37 : j % 5 === 0 ? 24 : 13
    c.moveTo(x * r, y + v * r)
    c.lineTo(x * (r - l), y + v * (r - l))
  }
  c.lineWidth = 1.8
  c.strokeStyle = color
  c.stroke()
}

// A transparent 3D registration target. Draw the hidden edges first.
function cube(c: C, t: number) {
  const a = t * 0.42 + 0.05
  const corners = Array.from({ length: 4 }, (_, i) => {
    const b = a + (i * pi) / 2
    return [Math.cos(b) * 43, Math.sin(b) * 16 - 77]
  })
  const mark = '#fb5c0b'
  glow(c, 0, -18, 82, 13, '#f7752b52')
  for (let pass = 0; pass <= 1; pass++)
    corners.forEach(([x, y], i) => {
      const [u, v] = corners[(i + 1) % 4]
      if (Number(y + v > -154) !== pass) return
      const p = [x, y, u, v, u, v + 56, x, y + 56, x, y]
      line(c, p, pass ? '#ff761d51' : '#ffa34720', 0, true)
      if (pass) {
        for (let j = 1; j < 8; j++) {
          const q = j / 8
          line(c, [x + (u - x) * q, y + (v - y) * q, u, v + 56 * (1 - q)], '#f36b186e', 1)
          line(c, [x, y + 56 * (1 - q), x + (u - x) * q, y + (v - y) * q + 56], '#f36b186e', 1)
        }
      }
      line(c, p, pass ? mark : '#ff87328c', pass ? 2 : 1.3)
    })
  line(c, corners.flat(), '#ff984134', 0, true)
}

function backdrop(c: C, h: number) {
  // Silver axis and a small shadow cast by the floating stack.
  glow(c, 0, h + 44, 466, 78, '#35567542')
  glow(c, 0, h + 45, 357, 44, '#1635504a')
  oval(c, h + 39, 399, '#7595ab55', 1.2)
  oval(c, h + 39, 371, '#839aac65', 1.4)
  for (const sign of [-1, 1]) {
    const x = sign * 405
    c.setLineDash([2, 8])
    line(c, [x, -12, x, h + 32], '#849bb36b', 1.5)
    c.setLineDash([])
    for (const y of [-12, h + 32]) {
      line(c, [x - 7, y, x + 7, y], '#708a9e88', 1.6)
      line(c, [x, y - 7, x, y + 7], '#708a9e88', 1.6)
    }
  }
  const shell = gradient(c, radius, [
    '#96a6b4',
    '#e7ecf1',
    '#fff',
    '#fff',
    '#f8fcff',
    '#bccad6',
    '#f9fcff',
  ])
  c.fillStyle = shell
  c.fillRect(-radius, 0, radius * 2, h)
  oval(c, h, radius, shell, 0)
  oval(c, 0, radius, '#e6edf3', 0)
  oval(c, 0, radius, '#aec0cd', 1.6)
  oval(c, -7, radius - 3, '#fff', 0)
  oval(c, -7, radius - 3, '#bdcfdb', 1.4)
  oval(c, -7, radius - 13, '#e3ebf0', 1.5)
  oval(c, -7, radius - 58, '#a4b5c080', 1.6)
  oval(c, -7, radius - 90, '#edf3f7', 0)
  oval(c, -7, radius - 95, '#fafdff', 0)
  oval(c, -7, 125, '#9fbbcc', 1)
  oval(c, -7, 116, '#fff', 0)
  line(c, [-294, -7, 294, -7], '#92aec273', 1)
  line(c, [-165, -38, 165, 24], '#92aec251', 1)
  line(c, [-165, 24, 165, -38], '#92aec251', 1)
}

// Hairline machining marks. The major marks coincide with frame centres.
function scale(c: C, y: number, r: number, turn: number, full: boolean) {
  const n = full ? 200 : 100
  for (let big = 0; big < 2; big++) {
    c.beginPath()
    for (let i = 0; i < n; i++) {
      if (Number(i % (n / 10) === 0) !== big) continue
      const a = tau * (i / n - turn / 10)
      const z = Math.cos(a)
      if (z < 0.07) continue
      const x = r * Math.sin(a),
        v = y + r * d * z
      const len = big ? (full ? 14 : 7) : i % 5 === 0 ? (full ? 9 : 5) : full ? 5 : 2
      c.moveTo(x, v)
      c.lineTo(x, v + len)
    }
    c.strokeStyle = big ? accent : full ? '#375571b0' : '#607f9c71'
    c.lineWidth = big ? 2.6 : 1.5
    c.stroke()
  }
}

export function makeEngravings(stage: HTMLElement, wake: () => void) {
  const film = filmDrawing(wake)
  const [back, front] = Array.from(
    stage.querySelectorAll('canvas'),
    (canvas) => canvas.getContext('2d')!,
  )
  let height = 0,
    pulse = 0,
    t = 0
  let steel: CanvasGradient, glass: CanvasGradient
  return {
    film,
    size(h: number, width: number) {
      const w = Math.max(1000, Math.min(1520, Math.round(width * devicePixelRatio)))
      if (height === h && w === front.canvas.width) return
      height = h
      for (const ctx of [back, front]) {
        ctx.canvas.width = w
        ctx.canvas.height = Math.round(((height + crown + foot) * w) / 1000)
        ctx.setTransform(w / 1000, 0, 0, w / 1000, w / 2, (crown * w) / 1000)
      }
      backdrop(back, height)
      steel = gradient(front, radius, [
        '#9daebe',
        '#f4f9ff',
        '#c4cfdb',
        '#f7fafc',
        '#fff',
        '#c9d5e1',
        '#e9f1f5',
        '#92a4b6',
        '#f8fdff',
      ])
      glass = gradient(front, radius, [
        '#f7fcffba',
        '#142d4340',
        '#eff6fc1a',
        '#ffffff11',
        '#fff0',
        '#fff0',
        '#fff0',
        '#233a5418',
        '#1129423d',
        '#ffffff61',
        '#deedfcb0',
      ])
    },
    begin(time: number, flash: number) {
      t = time
      pulse = flash
      const c = front
      c.clearRect(-500, -crown, 1000, height + crown + foot + 1)
      ticks(c, -7, radius - 17, 160, '#6e8da088', time * 0.16)
      arc(c, -7, radius - 68, accent, 2, time * 0.32, time * 0.32 + 0.8)
      arc(c, -7, 148, '#829eb5', 2, -time * 0.35, -time * 0.35 + 1.8)
      cube(c, t)
      ticks(c, height + 39, 391, 160, '#7c94aa77', -time * 0.12)
    },
    ring(i: number, id: string, y: number, h: number, r: number, turn: number, open: number) {
      const c = front
      const gap = 7 + open * 18
      const top = y + gap,
        base = y + h - gap
      film.draw(c, id, turn, y, h, r, d, open)
      band(c, top, r, base - top, glass)
      for (const edge of [top, base]) {
        band(c, edge - 3, r + 1, 6, steel)
        arc(c, edge - 3, r + 1, '#ffffff', 2)
        arc(c, edge + 3, r + 1, '#7a95a645', 1.5)
      }
      if (open < 0.01) return
      c.globalAlpha = open
      const apron = gradient(c, r, [
        '#e1eaf2',
        '#fff',
        '#cad7e1',
        '#f6f9fe',
        '#fff',
        '#e2eaf1',
        '#f8fcff',
        '#e6edf4',
        '#fff',
      ])
      c.beginPath()
      c.ellipse(0, top - 4, r, r * d, 0, Math.PI, 0, true)
      c.ellipse(0, y + 2, radius, radius * d, 0, 0, Math.PI)
      c.closePath()
      c.fillStyle = apron
      c.fill()
      arc(c, y + 2, radius, '#9fb1bd', 1)
      arc(c, top - 4, r, '#7e97a7', 1.2)
      scale(c, top - 15, r - 8, turn, false)
      band(c, base + 3, r, 19, '#ffffffee')
      scale(c, base + 5, r, turn, true)
      arc(c, top - 4, r, accent, 2.5, 0.05, pi - 0.05)
      arc(c, base + 3, r, accent, 2.5, 0.05, pi - 0.05)
      const a = ((1 - pulse) * pi) / 2
      if (pulse > 0) {
        for (const edge of [top - 4, base + 3]) {
          for (const x of [-1, 1])
            glow(c, x * r * Math.cos(a), edge + r * d * Math.sin(a), 68, 9, '#ff67197f')
        }
      }
      for (const side of [-1, 1]) {
        const x = side * (r + 12)
        const mid = (top + base) / 2
        line(c, [x - 10 * side, top, x, top, x, base, x - 10 * side, base], accent, 2.3)
        line(c, [x - 4 * side, mid, x + 9 * side, mid], accent, 2.3)
        line(c, [x - 25 * side, mid - 9, x - 14 * side, mid, x - 25 * side, mid + 9], accent, 0, true)
      }
      c.fillStyle = accent
      c.textAlign = 'center'
      c.font = '500 24px "IBM Plex Mono",monospace'
      c.fillText(String(i + 1).padStart(2, '0'), -r - 41, (top + base) / 2 + 7)
      const v = base + d * r + 18
      line(c, [-7, v + 8, 0, v, 7, v + 8], accent, 0, true)
      c.globalAlpha = 1
    },
    finish() {
      arc(front, height + 4, radius, steel, 7)
      scale(front, height + 8, radius, -t * 0.5, true)
    },
  }
}
