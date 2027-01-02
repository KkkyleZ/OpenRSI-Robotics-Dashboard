// Frontend checks against archived footage only.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const b = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' })
const base = process.env.URL || new URL('../dist/OpenRSI-Robotics.html', import.meta.url).href
try {
  for (const mobile of [false, true]) {
    const p = await b.newPage({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 940 },
      isMobile: mobile,
      hasTouch: mobile,
      reducedMotion: 'reduce',
    })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.setDefaultTimeout(12000)
    if (!process.env.URL) await p.context().setOffline(true)
    await p.goto(base.split('#')[0] + '#gallery')
    const $ = (selector) => p.locator(selector)
    const button = (name) => $('.gallery').getByRole('button', { name, exact: true })
    await $('.orbit-open').waitFor()
    await p.waitForFunction(
      () => Math.abs(document.getElementById('gallery').getBoundingClientRect().top) < 12,
    )
    const ids = await $('.orbit-layer').evaluateAll((list) => list.map((el) => el.dataset.id))
    assert.equal(new Set(ids).size, 12)
    assert.equal(await $('.orbit-card').count(), 120)
    // The tasks with a replay pair alternate recording and simulation around their ring.
    const sides = await $('.orbit-card[data-side]').evaluateAll((cards) =>
      cards.map((c) => c.dataset.id + ':' + c.dataset.slot + ':' + c.dataset.side),
    )
    assert.equal(sides.length, 50)
    assert(sides.every((s) => s.endsWith(Number(s.split(':')[1]) % 2 ? 'sim' : 'real')))
    assert.deepEqual([...new Set(sides.map((s) => s.split(':')[0]))], ['fr3-duo-01', 'panda-02', 'R04062', 'N005', 'vega-02'])
    // Decode the resolved CSS URLs too. A working MP4 does not imply its poster loaded.
    const decoded = await p
      .locator('.orbit-row .orbit-card:first-child i:first-child')
      .evaluateAll(async (panels) => {
        const urls = new Set(panels.map((el) => getComputedStyle(el).backgroundImage.slice(5, -2)))
        await Promise.all(
          [...urls].map(async (url) => {
            const img = new Image()
            img.src = url
            await img.decode()
            if (img.naturalWidth !== 3200 || img.naturalHeight !== 200)
              throw new Error('Unexpected gallery thumbnail strip ' + url)
          }),
        )
        return urls.size
      })
    assert.equal(decoded, ids.length)
    assert.equal(await p.locator('#facets').isVisible(), false)
    await button('Filters').click()
    for (const [tag, n] of [
      ['Single arm', 3],
      ['Dual arm', 9],
      ['Gripper', 8],
      ['Dexterous hand', 4],
      ['Rigid', 11],
      ['Deformable', 1],
    ]) {
      await button(tag).click()
      assert.equal(await $('.orbit-layer').count(), n)
      if (n === 1) {
        assert.equal(await $('.orbit-open').getAttribute('data-id'), 'R04062')
        await button('Dual arm').click()
        await button('Show all tasks').click()
      } else await button('Clear all filters').click()
    }
    await button('Dual arm').click()
    await button('Dexterous hand').click()
    await button('Rigid').click()
    await p.getByRole('searchbox', { name: 'Search gallery tasks' }).fill('battery')
    await p.waitForFunction(
      () => document.querySelector('.task[aria-pressed=true]')?.dataset.id === 'D029',
    )
    await $('.orbit-open').click()
    await p.waitForFunction(() => document.querySelector('dialog video')?.currentTime > 15)
    await p.keyboard.press('Escape')
    await button('Clear all filters').click()
    await button('Filters').click()
    if (mobile) {
      const s = $('.orbit-stage')
      await s.evaluate((el) => el.scrollIntoView({ block: 'center' }))
      const bounds = await s.boundingBox()
      const client = await p.context().newCDPSession(p)
      const touch = (type, x) =>
        client.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: type === 'touchEnd' ? [] : [{ x, y: bounds.y + bounds.height * 0.45, id: 1 }],
        })
      const before = await $('.orbit-open').getAttribute('data-slot')
      await touch('touchStart', 272)
      for (let i = 1; i <= 12; i++) await touch('touchMove', 272 - 14 * i)
      await touch('touchEnd')
      await client.detach()
      assert.notEqual(await $('.orbit-open').getAttribute('data-slot'), before)
      await $('.orbit-mobile select').selectOption('D050')
      await p.waitForFunction(() => document.querySelector('.orbit-open')?.dataset.id === 'D050')
      await $('.orbit-open').tap()
      await p.waitForFunction(() => document.querySelector('dialog video')?.currentTime > 1)
      await p.keyboard.press('Escape')
    } else {
      for (const id of ids) {
        await $('.orbit-layer[data-id="' + id + '"]').click()
        await p.waitForFunction(
          (id) => document.querySelector('.task[aria-pressed=true]')?.dataset.id === id,
          id,
        )
        assert.equal(await $('.orbit-open').getAttribute('data-id'), id)
        const start = Number(await $('.orbit-open').getAttribute('data-seconds'))
        const twin = await $('.orbit-open').getAttribute('data-side')
        await $('.orbit-open').click()
        await p.waitForFunction(
          () =>
            !document.querySelector('dialog video')?.paused &&
            document.querySelector('dialog video')?.readyState >= 2,
        )
        const times = await $('dialog video').evaluateAll((vs) => vs.map((v) => v.currentTime))
        // A paired task opens the recording and its simulation on one clock.
        assert.equal(times.length, twin ? 2 : 1)
        assert(
          times.every((t) => Math.abs(t - start) < 0.8),
          id + ' expected ' + start + ' got ' + times,
        )
        await p.keyboard.press('Escape')
      }
      await $('.orbit-open').press('ArrowRight')
      await p.waitForFunction(() => document.querySelector('.orbit-open')?.dataset.slot === '5')
      await $('.orbit-open').press('ArrowDown')
      await p.waitForFunction(() => document.querySelector('.orbit-open')?.dataset.id === 'fr3-duo-01')

      // Turning an inactive ring selects it without turning its neighbours or starting a clip.
      const panel = $('.orbit-card[data-id="G518"][data-slot="4"] > i').nth(2)
      await panel.hover()
      const tile = await panel.boundingBox()
      const stage = await $('.orbit-stage').boundingBox()
      const x = tile.x + tile.width / 2
      const y = tile.y + tile.height / 2
      await p.mouse.move(x, y)
      await p.mouse.down()
      await p.mouse.move(x - stage.width * 0.265, y, { steps: 10 })
      await p.mouse.up()
      await p.waitForFunction(() => {
        const center = document.querySelector('.orbit-open')
        return center?.dataset.id === 'G518' && center.dataset.slot === '5'
      })
      assert.equal(await $('dialog[open]').count(), 0)
      await $('.orbit-layer[data-id="D050"]').click()
      await p.waitForFunction(() => document.querySelector('.orbit-open')?.dataset.id === 'D050')
      assert.equal(await $('.orbit-open').getAttribute('data-slot'), '4')
    }
    assert.deepEqual(errors, [])
    console.log(
      'Gallery OK',
      mobile ? 'touch drag, tap and selector' : 'all twelve video cues, keyboard and chart selection',
      'and all filters',
    )
    await p.close()
  }
} finally {
  await b.close()
}
