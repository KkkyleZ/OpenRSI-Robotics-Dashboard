import { asset } from './assets'
// All UI audio requires a deliberate opt-in in this tab.
let enabled = false
const clicks = [new Audio(asset('./select.mp3')), new Audio(asset('./press.mp3'))]
clicks.forEach((c) => {
  c.volume = 0.2
})
export function sound(on: boolean) {
  enabled = on
  if (!enabled) for (const c of [...clicks, whoosh]) c.pause()
}
export function tick(positive = false) {
  if (!enabled) return
  const clip = clicks[Number(positive)]
  clip.currentTime = 0
  clip.play().catch(() => {})
}

const whoosh = new Audio(asset('./sweep.mp3'))
whoosh.volume = 0.33
export function sweep() {
  if (!enabled) return
  whoosh.currentTime = 0
  whoosh.play().catch(() => {})
}
