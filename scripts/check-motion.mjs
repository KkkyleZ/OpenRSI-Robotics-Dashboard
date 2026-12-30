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
    // The cover opens on its default picture.
    const shows = (name) =>
      page.locator('.plate .still').evaluate((img, name) => {
        const shown = window.openRSIAsset?.('./' + name) ?? new URL(name, document.baseURI).pathname
        return img.currentSrc === shown || new URL(img.currentSrc).pathname === shown
      }, name)
    const pin = () => page.locator('.transfer .pins circle').first().boundingBox()
    assert(await shows('hero-studio.webp'), 'The cover does not open on its default picture')
    const pinned = await pin()
    assert.equal(await page.locator('.transport button').count(), 1)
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
    await checkCut(
      () => parseFloat(document.querySelector('.plate').style.getPropertyValue('--sheet')) > 0.95,
    )
    assert(
      await page.locator('.hero').evaluate((el) => Number(el.style.getPropertyValue('--drawing')) > 0.8),
    )
    assert.equal(await page.locator('.numeral .pulse').count(), 5)
    if (!fallback)
      await checkCut(
        () => parseFloat(document.querySelector('.plate').style.getPropertyValue('--type')) > 0.95,
      )
    // When the cycle ends the cover shows the next picture of its album: the same framing,
    // so the overlay stays where it is.
    await page.waitForFunction(
      () => {
        const plate = document.querySelector('.plate')
        const phase = parseFloat(plate.parentElement.style.getPropertyValue('--phase'))
        return phase > 0.03 && phase < 0.3
      },
      undefined,
      { timeout: 25000 },
    )
    assert(await shows('hero-studio-fr3.webp'), 'The second cover picture is not the FR3 render')
    assert.deepEqual(
      await page.locator('.plate .still').evaluate((img) => [img.naturalWidth, img.naturalHeight]),
      [1536, 1024],
    )
    assert.deepEqual(await pin(), pinned)
    await click('Preview the dual-arm handoff')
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
    await click('Close handoff')
    assert.equal(await page.locator('.film').count(), 0)
    await click('Browse tasks')
    const rotor = page.locator('.orbit-rotor')
    const heading = () => rotor.evaluate((e) => parseFloat(e.style.transform.split('(')[1]))
    await page.locator('.orbit-rotor.sailing').waitFor({ state: 'attached', timeout: 4000 })
    await page.waitForTimeout(1150)
    if (!fallback)
      await page.waitForFunction(() => document.querySelector('.focus-film video').currentTime > 0.02)
    const center = await page.locator('.orbit-open').boundingBox()
    const x = center.x + center.width / 2
    const y = center.y + center.height / 2
    const start = await heading()
    // Ordinary mouse movement over a tile must not pause autoplay.
    for (let i = 0; i < 5; ++i) {
      await page.mouse.move(x + i, y)
      await page.waitForTimeout(145)
    }
    const mid = await heading()
    await page.waitForTimeout(410)
    assert(start > mid && mid > (await heading()), 'expected continuous clockwise gallery motion')
    await click('Pause gallery rotation')
    const stoppedAt = await heading()
    await page.waitForTimeout(320)
    assert.equal(await heading(), stoppedAt)
    await click('Start gallery rotation')
    await page.waitForTimeout(350)
    assert((await heading()) < stoppedAt)
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x, 5)
    await page.mouse.up()
    const released = await heading()
    await page.waitForTimeout(440)
    assert.equal(await page.locator('dialog[open]').count(), 0)
    assert((await heading()) < released, 'pointer release outside the stage must not stop rotation')
    await page.locator('.plot').scrollIntoViewIfNeeded()
    await page.locator('.axes.enter').waitFor()
    await page.locator('#replay .stage').scrollIntoViewIfNeeded()
    await page.locator('#replay .stage.enter').waitFor()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.locator('.plate[data-mode="studio"]').waitFor({ state: 'attached' })
    assert.deepEqual(errors, [])
    console.log(
      'Scan, blueprint, gallery rotation, pause and viewport reveals OK',
      width,
      fallback ? 'fallback' : 'WebGL',
    )
    await page.close()
  }
} finally {
  await browser.close()
}
