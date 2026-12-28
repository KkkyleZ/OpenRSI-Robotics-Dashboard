import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' })
const url = process.env.URL || new URL('../dist/OpenRSI-Robotics.html', import.meta.url).href
try {
  for (const [width, fallback] of [
    [1350, false],
    [390, true],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height: 855 },
      reducedMotion: 'no-preference',
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    if (fallback)
      await page.addInitScript(() => {
        const original = HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext = function (name, ...args) {
          return name === 'webgl2' ? null : original.call(this, name, ...args)
        }
      })
    await page.goto(url)
    await page.locator('.plate.ready').waitFor()
    const cut = () =>
      page.locator('.plate').evaluate((el) => parseFloat(el.style.getPropertyValue('--cut')))
    const checkCut = async (op) => page.waitForFunction(op, undefined, { timeout: 7500 })
    const click = async (name) => page.getByRole('button', { name, exact: true }).click()
    assert.equal(await page.locator('.plate.raster').count(), fallback ? 1 : 0)
    await click('Replay scan')
    await checkCut(
      () => parseFloat(document.querySelector('.plate').style.getPropertyValue('--cut')) > 21,
    )
    await click('Pause scan')
    await page.waitForTimeout(150)
    const frozen = await cut()
    await page.waitForTimeout(220)
    assert.equal(await cut(), frozen)
    await click('Play scan')
    await checkCut(
      () => parseFloat(document.querySelector('.plate').style.getPropertyValue('--cut')) >= 105,
    )
    await click('Particles')
    await checkCut(
      () => parseFloat(document.querySelector('.plate').style.getPropertyValue('--cut')) < 6,
    )
    await click('Studio')
    await checkCut(
      () => parseFloat(document.querySelector('.plate').style.getPropertyValue('--cut')) >= 105,
    )
    await click(fallback ? 'Preview the dual-arm handoff' : 'Handoff')
    await page.waitForFunction(
      () =>
        document.querySelectorAll('.film video').length === 2 &&
        Array.from(document.querySelectorAll('.film video')).every(
          (v) => !v.paused && v.currentTime > 8.4,
        ),
      undefined,
      { timeout: 12000 },
    )
    await click('Pause handoff')
    const times = () =>
      page.locator('.film video').evaluateAll((nodes) => nodes.map((v) => v.currentTime))
    const stopped = await times()
    assert(Math.abs(stopped[0] - stopped[1]) < 0.1)
    await page.waitForTimeout(240)
    assert.deepEqual(await times(), stopped)
    await click('Play handoff')
    await page.waitForFunction(
      (t) => document.querySelector('.film video').currentTime > t + 0.08,
      stopped[0],
    )
    await click('Studio')
    assert.equal(await page.locator('.film').count(), 0)
    await page.locator('.plot').scrollIntoViewIfNeeded()
    await page.locator('.axes.enter').waitFor()
    await page.locator('#replay .stage').scrollIntoViewIfNeeded()
    await page.locator('#replay .stage.enter').waitFor()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.locator('.plate[data-mode="studio"]').waitFor({ state: 'attached' })
    assert.deepEqual(errors, [])
    console.log(
      'Scan playback, mode selection and viewport reveals OK',
      width,
      fallback ? 'fallback' : 'WebGL',
    )
    await page.close()
  }
} finally {
  await browser.close()
}
