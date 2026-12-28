import { asset } from './assets'
// All UI audio requires a deliberate opt-in in this tab.
let enabled = false
const clicks = [new Audio(asset('./select.mp3')), new Audio(asset('./press.mp3'))]
clicks.forEach((c) => {
  c.volume = 0.2
})
export function sound(on: boolean) {
  enabled = on
}
export function tick(positive = false) {
  if (!enabled) return
  const clip = clicks[Number(positive)]
  clip.currentTime = 0
  clip.play().catch(() => {})
}
