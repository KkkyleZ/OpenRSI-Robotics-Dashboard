// Browser checks for the viewer only. No task evaluation or simulator code.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  headless: true,
})
const context = await browser.newContext({
  viewport: { width: 1440, height: 940 },
  reducedMotion: 'reduce',
  acceptDownloads: true,
})
const page = await context.newPage()
const errors = []
page.setDefaultTimeout(6500)
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
const button = (name, context = page) => context.getByRole('button', { name, exact: true })
const text = (selector) => page.locator(selector).first().textContent()
const visit = async (url) => {
  await page.goto(url)
  await page.locator('h1').waitFor()
  await page.evaluate(() => document.fonts.ready)
}
// Demo clips and replay pairs are data. Every file they name must ship with the site.
const demos = JSON.parse(fs.readFileSync(new URL('../src/data/demos.json', import.meta.url), 'utf8'))
const trackIds = ['real2sim', 'static', 'dynamic', 'generation']
assert.equal(new Set(demos.map((d) => d.track + '/' + d.id)).size, demos.length, 'Duplicate demo id')
for (const d of demos) {
  assert(trackIds.includes(d.track) && d.id && d.title && d.caption, 'Incomplete demo ' + d.id)
  assert(d.video || d.pair, 'Demo without a video ' + d.id)
  for (const path of [d.video, d.poster, d.pair?.real, d.pair?.sim, d.pair?.simPoster, d.pair?.timeline])
    if (path) {
      assert.match(path, /^media\/[a-zA-Z0-9-]+\.(jpg|mp4)$/, 'Unexpected demo path ' + path)
      assert(fs.existsSync(new URL('../public/' + path, import.meta.url)), 'Missing demo file ' + path)
    }
}
const replayPairs = demos.filter((d) => d.track === 'real2sim' && d.pair)
const clipsOf = (track) => demos.filter((d) => d.track === track && !replayPairs.includes(d))
const checkLayout = async () =>
  assert(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    'Unexpected page overflow at ' + page.viewportSize().width,
  )
const onScreen = (selector) =>
  page
    .locator(selector)
    .evaluateAll((list) => list.every((el) => el.getBoundingClientRect().right <= innerWidth))
try {
  const single = new URL('../dist/OpenRSI-Robotics.html', import.meta.url).href
  if (!process.env.URL) {
    await context.setOffline(true)
    await visit(new URL('../dist/OpenRSI.html', import.meta.url).href)
    await checkLayout()
    await page.route('file://**/*', (route) =>
      route.request().url() === single ? route.continue() : route.abort(),
    )
  }
  await visit(process.env.URL || single)
  assert.equal(await text('h1'), 'Real2Sim')
  assert.equal(await page.locator('.brand .mark').count(), 2)
  // Every tab names all four tracks and marks the current one.
  assert.deepEqual(await page.locator('.track-card b').allTextContents(), [
    'Real2Sim',
    'RUA Static',
    'RUA Dynamic',
    'Generation',
  ])
  assert.equal(await text('.track-card[aria-current] b'), 'Real2Sim')
  assert.equal(await text('.track-card[aria-current] .track-facts'), '10 tasks311 submissions')
  assert.equal(await page.locator('.proof,.modes,.index-rail').count(), 0)
  // The explorer opens on the newest archive. The heading says whose result the chart shows.
  const menu = page.getByRole('button', { name: /Choose archive/ })
  const archive = async (name) => {
    await menu.click()
    await page.locator('.dropdown button').filter({ hasText: name }).click()
  }
  assert.match(await menu.getAttribute('aria-label'), /P8 · Physics \+ Look, Dec 27, 2026$/)
  assert.equal(await text('#explorer .heading .who'), 'Agent runGPT-6.3 Astra · Max')
  assert.equal(await text('.metric strong'), '0.500')
  // Tasks without a valid score follow the scored ones.
  const values = () => page.locator('.task .value').allTextContents()
  assert.deepEqual(
    (await values()).map((v) => v === '—'),
    [false, false, false, true, true],
  )
  await menu.click()
  assert.deepEqual(await page.locator('.dropdown button small:first-of-type').allTextContents(), [
    'Dec 27, 2026 · 5 tasks',
    'Dec 19, 2026 · 6 tasks',
  ])
  await menu.click()
  await archive('Ladder2')
  await page.locator('.task[data-id="fr3-duo-01"]').click()
  await page.locator('h3').filter({ hasText: 'Dual-arm handoff' }).waitFor()
  assert.equal(await text('#explorer .heading .who'), 'Agent runGPT-6.3 Astra · High')
  assert.equal(await text('.metric strong'), '0.800')
  assert.equal(await page.locator('.micro-history').count(), 6)
  assert.equal(await text('.record-mark span'), '#36 · 0.800')
  // The response-only measurement comes last, set apart from the reconstruction scores.
  assert.equal(await page.locator('.task.response').count(), 1)
  assert(
    await page
      .locator('.task-list')
      .evaluate(
        (list) =>
          list.lastElementChild.matches('.task.response[data-id="AGI-TABLE"]') &&
          list.lastElementChild.previousElementSibling.matches('.task-apart'),
      ),
    'The response-only task is not set apart',
  )
  // A term explains itself where it is used, and its hint stays on the page.
  for (const [where, starts] of [
    ['#explorer .note .term >> nth=0', 'K replay plays back'],
    ['#explorer .note .term >> nth=1', 'Negative controls are'],
    ['#explorer .heading .archive .term', 'Manipulation tasks scored by physical replay'],
  ]) {
    const term = page.locator(where)
    await term.focus()
    const hint = await term.locator('.hint').boundingBox()
    assert((await term.locator('.hint').textContent()).startsWith(starts), 'Unexpected hint ' + where)
    assert(hint && hint.x >= 0 && hint.x + hint.width <= 1440, 'A hint leaves the page ' + where)
  }
  await page.locator('h1').click()
  await button('Interface sounds').click()
  await button('Watch replay').click()
  await page.waitForFunction(() =>
    [...document.querySelectorAll('dialog video')].every((v) => v.currentTime > 0.2),
  )
  const drift = await page.evaluate(() => {
    const [a, b] = document.querySelectorAll('dialog video')
    return Math.abs(a.currentTime - b.currentTime)
  })
  assert(drift < 0.12)
  assert(
    await page
      .locator('dialog video')
      .first()
      .evaluate((v) => v.currentTime >= 8.19),
  )
  const dlg = page.locator('dialog')
  await button('Pause', dlg).click()
  await dlg.locator('.time-cue').first().click()
  assert.match(await dlg.getByLabel('Seek video').getAttribute('aria-valuetext'), /^0:08\.20 /)
  await dlg.getByLabel('Comparison view').selectOption('wipe')
  await dlg.getByLabel('Drag comparison divider').fill('31')
  await dlg.getByLabel('Seek video').fill('10.5')
  await dlg.getByLabel('Seek video').press('ArrowRight')
  assert(
    await page.evaluate(() =>
      [...document.querySelectorAll('dialog video')].every(
        (v) => Math.abs(v.currentTime - 10.5333) < 0.01,
      ),
    ),
  )
  await dlg.getByLabel('Comparison view').selectOption('blend')
  await dlg.getByLabel('Simulation opacity').fill('63')
  assert.equal(await dlg.locator('.sim').evaluate((el) => getComputedStyle(el).opacity), '0.63')
  await dlg.locator('.time-cue').nth(1).click()
  assert(
    await dlg
      .locator('video')
      .evaluateAll(
        (list) => list.length === 2 && list.every((v) => Math.abs(v.currentTime - 10.5) < 0.001),
      ),
  )
  await page.keyboard.press('Escape')
  await button('Play curve').click()
  await page.waitForTimeout(520)
  await button('Pause curve').click()
  assert.equal(await page.locator('.tip').count(), 1)
  assert(
    await page.locator('.shade').evaluate((el) => el.getBBox().width < 740),
    'Unplayed rounds were shaded',
  )
  await button('Show full curve').click()
  const plot = page.getByLabel('Inspect score by submission')
  await plot.focus()
  await plot.press('End')
  assert.equal(await text('.tip strong'), 'Submission 55')
  await button('Best so far').click()
  assert.equal(await page.locator('.plot .trace').count(), 1)
  await button('Best so far').click()
  for (let batch = 0; batch < 2; batch++) {
    if (batch) {
      await archive('P8')
      await page.locator('.task').last().filter({ hasText: 'N005' }).waitFor()
      // Look and the physical log explain themselves next to the legend and the table.
      assert.equal(await page.locator('#explorer .legend .term').count(), 1)
    }
    const [dl] = await Promise.all([
      page.waitForEvent('download'),
      button('Download archive as CSV').click(),
    ])
    const rows = fs
      .readFileSync(await dl.path(), 'utf8')
      .trim()
      .split('\n')
    assert.equal(rows.length, batch ? 180 : 133)
    const cards = page.locator('.task')
    assert.equal(await cards.count(), batch ? 5 : 6)
    for (let i = 0; i < (await cards.count()); i++) {
      await cards.nth(i).click()
      await page.waitForFunction((i) => document.querySelectorAll('.task')[i].ariaPressed === 'true', i)
      assert.equal(await text('.metric strong'), await cards.nth(i).locator('.value').textContent())
      if (batch && i >= 3) assert.equal(await text('.metric strong'), '—')
      await button('Work video').click()
      await page.waitForFunction(() => document.querySelector('dialog video')?.currentTime > 0.04)
      await button('Close', dlg).click()
    }
  }
  await button('Submission log').click()
  assert.match(await text('.log .terms'), /^A physical log is .* Look is /)
  assert.equal(await page.locator('tbody tr').count(), 62)
  assert.equal(await page.locator('.history-gap').count(), 2)
  assert.deepEqual(
    await page.locator('#replay .switcher button').allTextContents(),
    replayPairs.map((d) => d.title),
  )
  assert.equal(await page.locator('#replay .demo').count(), clipsOf('real2sim').length)
  for (const name of ['Dual-arm handoff', 'Ball maze']) {
    if (name === 'Ball maze') await button(name).click()
    const ruler = page.locator('#replay .time-ruler input')
    await ruler.hover()
    await page.locator('#replay .time-preview b').waitFor()
    assert.equal(await page.locator('#replay .time-film i').count(), 24)
    assert(
      await page
        .locator('#replay .time-preview i')
        .first()
        .evaluate(async (el) => {
          const img = new Image()
          img.src = getComputedStyle(el).backgroundImage.slice(5, -2)
          await img.decode()
          return img.naturalWidth === 3456 && img.naturalHeight === 288
        }),
    )
  }
  await page.locator('#replay .time-cue').nth(1).click()
  assert(
    await page
      .locator('#replay .stage video')
      .evaluateAll(
        (list) => list.length === 2 && list.every((v) => Math.abs(v.currentTime - 14) < 0.001),
      ),
  )
  await button('Play footage').click()
  await page.waitForFunction(() =>
    [...document.querySelectorAll('.stage video')].every((v) => v.currentTime > 14.08),
  )
  await button('Pause').click()
  for (const width of [320, 390, 700, 740, 835, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 850 })
    await checkLayout()
    assert(await page.evaluate(() => [...document.images].every((i) => i.naturalWidth > 0)))
  }
  await page.setViewportSize({ width: 390, height: 844 })
  for (const [name, n, who, id] of [
    ['RUA Static', 29, 'Agent runClaude Opus 5.5 Max', 'static'],
    ['RUA Dynamic', 2, 'Reference program', 'dynamic'],
    ['Generation', 9, 'Reference policy', 'generation'],
  ]) {
    await button('Tracks').click()
    await page.getByRole('link', { name, exact: true }).click()
    await page.locator('h1').filter({ hasText: name }).waitFor()
    await checkLayout()
    assert.equal(await text('.track-card[aria-current] b'), name)
    assert.equal(await text('#explorer .heading .who'), who)
    // The demo grid lists this track's clips, and is absent for a track without any.
    const clips = clipsOf(id)
    assert.equal(await page.locator('.demo').count(), clips.length)
    assert.equal(await page.locator('.demos').count(), clips.length ? 1 : 0)
    if (clips.length) {
      const clip = page.locator('.demo').first()
      await clip.locator('.demo-media').click()
      await clip.locator('.demo-media[data-playing=true]').waitFor()
      assert(await clip.locator('video').evaluateAll((list) => list.every((v) => v.muted)))
      await clip.locator('.demo-media').click()
      await checkLayout()
    }
    assert.equal(await page.locator('tbody tr').count(), n)
    assert(await onScreen('#explorer td'), 'A table column leaves the phone screen on ' + name)
    if (n === 29) {
      await page.getByRole('searchbox').fill('30-06')
      assert.equal(await page.locator('tbody tr').count(), 1)
    }
  }
  // A card in the overview switches track as the navigation does.
  await page.locator('.track-card').first().click()
  await page.locator('h1').filter({ hasText: 'Real2Sim' }).waitFor()
  assert.equal(await text('.track-card[aria-current] b'), 'Real2Sim')
  await checkLayout()
  await button('Submission log').click()
  assert.equal(await page.locator('.log th').count(), 5)
  assert(await onScreen('.log th, .log td, footer a'), 'The phone layout cuts off a column or link')
  assert.deepEqual(errors, [])
  console.log(
    'Viewer OK. All four tracks, 311 submission records, video sync, seeking, Work clips, CSV, curve controls and responsive layouts. Drift',
    drift,
  )
} finally {
  await browser.close()
}
