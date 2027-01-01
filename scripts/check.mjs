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
  // Bookmarks and the opening frame lie inside the clip. A picture size has both sides.
  if (d.pair?.frames)
    for (const frame of [d.pair.start ?? 0, ...(d.pair.cues ?? []).map(([index]) => index)])
      assert(Number.isInteger(frame) && frame >= 0 && frame < d.pair.frames, 'Frame outside ' + d.id)
  assert.equal(!d.pair?.width, !d.pair?.height, 'Half a picture size on ' + d.id)
  // An opening view is one the player has, and its divider lies inside the picture.
  assert(['side', 'wipe', 'blend'].includes(d.pair?.view ?? 'side'), 'Unknown view on ' + d.id)
  const divider = d.pair?.divider ?? 50
  assert(Number.isInteger(divider) && divider > 0 && divider < 100, 'Divider off the picture on ' + d.id)
}
// Cover pictures are named in src/cover.ts. Each ships with the site and is on the list of
// published files. The first Real2Sim picture is the default, which index.html preloads
// under the same cache key.
const source = (path) => fs.readFileSync(new URL(path, import.meta.url), 'utf8')
const coverFiles = [...source('../src/cover.ts').matchAll(/images: \[([^\]]*)\]/g)].flatMap(([, list]) =>
  list.match(/[\w.-]+\.webp/g),
)
assert(coverFiles.length >= 4, 'Expected a cover for each track')
for (const name of coverFiles) {
  assert(fs.existsSync(new URL('../public/' + name, import.meta.url)), 'Missing cover ' + name)
  assert(source('./publish-pages.mjs').includes("'" + name + "'"), 'Unpublished cover ' + name)
}
const [, coverStamp] = source('../src/cover.ts').match(/real2sim: \{[^}]*stamp: '(\w+)'/)
assert(
  source('../index.html').includes(
    'rel="preload" as="image" href="./' + coverFiles[0] + '?' + coverStamp + '"',
  ),
  'index.html does not preload the default cover',
)
// The Real2Sim archives. What the page counts must follow from these files.
const read = (name) =>
  JSON.parse(fs.readFileSync(new URL('../src/data/' + name + '.json', import.meta.url), 'utf8'))
const [dec19, dec20, dec27] = ['dec19', 'dec20', 'dec27'].map(read)
const other = read('other')
const trials = read('trials').generation
const saves = read('trials').dynamic
const records = (archive) => archive.tasks.reduce((n, t) => n + (t.scores ?? t.rounds).length, 0)
const allRecords = records(dec19) + records(dec20) + records(dec27)
const allTasks = new Set([dec19, dec20, dec27].flatMap((a) => a.tasks.map((t) => t.id))).size
const filmed = (id) => fs.existsSync(new URL('../public/media/' + id + '.mp4', import.meta.url))
// The order of a task list: best valid score first, then task id. Tasks without a valid
// score follow, and response-only measurements come last.
const scoresOf = (t) => t.scores ?? t.rounds.map((r) => r.score)
const peak = (t) => {
  const valid = scoresOf(t).filter((v) => typeof v === 'number')
  return valid.length ? Math.max(...valid) : null
}
const group = (t) => (t.scope === 'response-only' ? 2 : peak(t) === null ? 1 : 0)
const listed = (archive) =>
  [...archive.tasks].sort(
    (a, b) => group(a) - group(b) || (peak(b) ?? 0) - (peak(a) ?? 0) || (a.id < b.id ? -1 : 1),
  )
const replayPairs = demos.filter((d) => d.track === 'real2sim' && d.pair)
const clipsOf = (track) => demos.filter((d) => d.track === track && !replayPairs.includes(d))
const paired = (id) => replayPairs.some((d) => d.id === id)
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
  // With reduced motion the cover stays on its default picture.
  assert(
    await page.locator('.plate .still').evaluate((img, name) => {
      const shown = window.openRSIAsset?.('./' + name) ?? new URL(name, document.baseURI).pathname
      return img.currentSrc === shown || new URL(img.currentSrc).pathname === shown
    }, coverFiles[0]),
    'The cover does not open on its default picture',
  )
  assert.equal(await page.locator('.brand .mark').count(), 2)
  // Every tab names all four tracks and marks the current one.
  assert.deepEqual(await page.locator('.track-card b').allTextContents(), [
    'Real2Sim',
    'RUA Static',
    'RUA Dynamic',
    'Generation',
  ])
  assert.equal(await text('.track-card[aria-current] b'), 'Real2Sim')
  assert.equal(
    await text('.track-card[aria-current] .track-facts'),
    allTasks + ' tasks' + allRecords + ' rounds',
  )
  assert.equal(await page.locator('.proof,.modes,.index-rail').count(), 0)
  // Replay studio opens on the first pair of the data file. While it is far below the screen
  // it asks for no more than the header of each video and stays on the first frame.
  assert.equal(await text('#replay .switcher [aria-pressed=true]'), replayPairs[0].title)
  assert(
    await page
      .locator('#replay .stage video')
      .evaluateAll(
        (list) => list.length === 2 && list.every((v) => v.preload === 'metadata' && !v.currentTime),
      ),
    'The opening pair loads before the studio is near the screen',
  )
  // Scrolled near, the pair loads and moves both videos to its opening frame.
  await page.locator('#replay').scrollIntoViewIfNeeded()
  await page.waitForFunction(
    (t) =>
      [...document.querySelectorAll('#replay .stage video')].every(
        (v) => !v.seeking && Math.abs(v.currentTime - t) < 0.001,
      ),
    (replayPairs[0].pair.start ?? 0) / (replayPairs[0].pair.fps ?? 30),
  )
  await page.evaluate(() => scrollTo(0, 0))
  // The explorer opens on the archive with the most tasks. The heading says whose result the chart shows.
  const menu = page.getByRole('button', { name: /Choose archive/ })
  const archive = async (date) => {
    await menu.click()
    await page.locator('.dropdown button').filter({ hasText: date }).click()
  }
  const wide = dec20.tasks.length
  assert(wide > dec19.tasks.length && wide > dec27.tasks.length)
  assert.equal(
    await menu.getAttribute('aria-label'),
    'Choose archive, Ladder2-' + wide + ', Dec 20, 2026',
  )
  assert.equal(await text('#explorer .heading .who'), 'Agent runGPT-6.3 Astra · High')
  assert.equal(await page.locator('.task').count(), wide)
  // It opens on its best task, so the first chart is a curve that rises above its first round.
  const lead = listed(dec20)[0]
  assert(peak(lead) > 0 && peak(lead) > lead.scores[0], 'The opening task has a flat curve')
  assert.equal(await page.locator('.task[aria-pressed=true]').getAttribute('data-id'), lead.id)
  assert.equal(await text('.metric strong'), peak(lead).toFixed(3))
  assert.equal(
    await text('.record-mark span'),
    '#' + (lead.scores.indexOf(peak(lead)) + 1) + ' · ' + peak(lead).toFixed(3),
  )
  // Its caveat is in plain sight, with the counts the data file gives.
  assert.equal(
    await text('#explorer .archive-note'),
    'For ' +
      dec20.tasks.filter((t) => t.feedback === 'rescored').length +
      ' of ' +
      wide +
      ' tasks the agent saw extra process feedback while searching, and each round was rescored afterwards.',
  )
  assert.match(await text('#explorer .under'), new RegExp(records(dec20) + ' valid rounds'))
  // A task without a Work clip or a replay pair has neither a thumbnail nor a video button.
  const bare = dec20.tasks.filter((t) => !filmed(t.id) && !paired(t.id))
  assert(bare.length > 0 && bare.length < wide)
  assert.equal(await page.locator('.task img.no-clip').count(), bare.length)
  await page.locator('.task[data-id="' + bare[0].id + '"]').click()
  await page.locator('h3').filter({ hasText: bare[0].name }).waitFor()
  assert.equal(await button('Work video').count(), 0)
  assert.equal(await button('Replay pair').count(), 0)
  assert.equal(await button('Play curve').count(), 1)
  // A task with a replay pair but no Work clip shows the recording of that pair as its
  // thumbnail, and its button opens the pair in Replay studio.
  const linked = dec20.tasks.filter((t) => !filmed(t.id) && paired(t.id))
  assert(linked.length > 0)
  for (const t of linked) {
    const d = replayPairs.find((d) => d.id === t.id)
    const card = page.locator('.task[data-id="' + t.id + '"]')
    assert.deepEqual(
      await card.locator('img').evaluate(async (img) => {
        await img.decode()
        return [img.matches('.no-clip'), Math.round((100 * img.naturalWidth) / img.naturalHeight)]
      }),
      [false, Math.round((100 * (d.pair.width ?? 1)) / (d.pair.height ?? 1))],
    )
    await card.click()
    await page.locator('h3').filter({ hasText: t.name }).waitFor()
    assert.equal(await button('Work video').count(), 0)
    await button('Replay pair').click()
    await page.waitForFunction((title) => {
      const top = document.querySelector('#replay').getBoundingClientRect().top
      const chosen = document.querySelector('#replay .switcher [aria-pressed=true]')
      return chosen.textContent === title && top >= 0 && top < innerHeight / 2
    }, d.title)
  }
  await page.locator('.task[data-id="G518"]').click()
  await page.locator('h3').filter({ hasText: 'Pipe assembly' }).waitFor()
  // The date menu lists the archives newest first.
  await menu.click()
  assert.deepEqual(await page.locator('.dropdown button small:first-of-type').allTextContents(), [
    'Dec 27, 2026 · ' + dec27.tasks.length + ' tasks',
    'Dec 20, 2026 · ' + wide + ' tasks',
    'Dec 19, 2026 · ' + dec19.tasks.length + ' tasks',
  ])
  await menu.click()
  await archive('Dec 27, 2026')
  await page.locator('.task').last().filter({ hasText: 'N005' }).waitFor()
  assert.equal(await page.locator('.archive-note').count(), 0)
  assert.equal(await text('#explorer .heading .who'), 'Agent runGPT-6.3 Astra · Max')
  assert.equal(await text('.metric strong'), '0.500')
  // Tasks without a valid score follow the scored ones.
  const values = () => page.locator('.task .value').allTextContents()
  assert.deepEqual(
    (await values()).map((v) => v === '—'),
    [false, false, false, true, true],
  )
  await archive('Dec 19, 2026')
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
  // The cover's replay opens on the first bookmark of the pair that cover.ts names.
  const [, coverId] = source('../src/cover.ts').match(/film: \{ pair: '([^']+)'/)
  const coverPair = replayPairs.find((d) => d.id === coverId)
  const lift = coverPair.pair.cues[0][0] / (coverPair.pair.fps ?? 30)
  assert(
    await page
      .locator('dialog video')
      .first()
      .evaluate((v, t) => v.currentTime >= t - 0.01, lift),
  )
  const dlg = page.locator('dialog')
  await button('Pause', dlg).click()
  await dlg.locator('.time-cue').first().click()
  const hundredths = Math.round(lift * 100)
  const two = (n) => String(n).padStart(2, '0')
  const shown = '0:' + two(Math.floor(hundredths / 100)) + '.' + two(hundredths % 100) + ' '
  assert((await dlg.getByLabel('Seek video').getAttribute('aria-valuetext')).startsWith(shown))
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
        (list, t) => list.length === 2 && list.every((v) => Math.abs(v.currentTime - t) < 0.001),
        coverPair.pair.cues[1][0] / (coverPair.pair.fps ?? 30),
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
  for (const [date, data, last] of [
    ['Dec 19, 2026', dec19, 'AGI-TABLE'],
    ['Dec 20, 2026', dec20, 'L006'],
    ['Dec 27, 2026', dec27, 'N005'],
  ]) {
    if (data !== dec19) {
      await archive(date)
      await page.locator('.task').last().filter({ hasText: last }).waitFor()
    }
    // Look and the physical log explain themselves next to the legend and the table.
    if (data === dec27) assert.equal(await page.locator('#explorer .legend .term').count(), 1)
    // The response-only measurement of the wide archive is set apart as well.
    if (data === dec20)
      assert.equal(await page.locator('.task-apart + .task.response[data-id="L006"]').count(), 1)
    const [dl] = await Promise.all([
      page.waitForEvent('download'),
      button('Download archive as CSV').click(),
    ])
    const rows = fs
      .readFileSync(await dl.path(), 'utf8')
      .trim()
      .split('\n')
    assert.equal(rows.length, records(data) + 1)
    const cards = page.locator('.task')
    assert.deepEqual(
      await cards.evaluateAll((list) => list.map((card) => card.dataset.id)),
      listed(data).map((t) => t.id),
    )
    for (let i = 0; i < (await cards.count()); i++) {
      await cards.nth(i).click()
      await page.waitForFunction((i) => document.querySelectorAll('.task')[i].ariaPressed === 'true', i)
      assert.equal(await text('.metric strong'), await cards.nth(i).locator('.value').textContent())
      if (data === dec27 && i >= 3) assert.equal(await text('.metric strong'), '—')
      // The chosen task is in view inside a list that scrolls.
      assert(
        await cards.nth(i).evaluate((card) => {
          const box = card.getBoundingClientRect(),
            list = card.parentElement.getBoundingClientRect()
          return box.top >= list.top - 1 && box.bottom <= list.bottom + 1
        }),
        'The chosen task is out of view',
      )
      const id = await cards.nth(i).getAttribute('data-id')
      assert.equal(await button('Work video').count(), filmed(id) ? 1 : 0)
      assert.equal(await button('Replay pair').count(), !filmed(id) && paired(id) ? 1 : 0)
      if (!filmed(id)) continue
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
  // A pair without a picture size still opens side by side, with a square preview sheet.
  const choose = (title) =>
    page.locator('#replay .switcher').getByRole('button', { name: title, exact: true }).click()
  for (const { title } of replayPairs.filter((d) => !d.pair.width)) {
    await choose(title)
    assert.equal(await page.locator('#replay').getByLabel('Comparison view').inputValue(), 'side')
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
  // The second bookmark of the last pair seeks both videos, and both play on from there.
  const tail = replayPairs.at(-1)
  const mark = tail.pair.cues[1][0] / (tail.pair.fps ?? 30)
  await choose(tail.title)
  await page.locator('#replay .time-cue').nth(1).click()
  assert(
    await page
      .locator('#replay .stage video')
      .evaluateAll(
        (list, mark) => list.length === 2 && list.every((v) => Math.abs(v.currentTime - mark) < 0.002),
        mark,
      ),
  )
  await button('Play footage').click()
  await page.waitForFunction(
    (mark) => [...document.querySelectorAll('.stage video')].every((v) => v.currentTime > mark + 0.08),
    mark,
  )
  await button('Pause').click()
  const widths = [320, 390, 700, 740, 835, 1024, 1440, 1920]
  for (const width of widths) {
    await page.setViewportSize({ width, height: 850 })
    await checkLayout()
    assert(await page.evaluate(() => [...document.images].every((i) => i.naturalWidth > 0)))
  }
  // A pair that gives its picture size keeps that shape in every comparison view. It opens on
  // its chosen frame, its bookmarks seek both videos, and the two stay on one clock.
  const stage = page.locator('#replay .stage video')
  const settled = () =>
    page.waitForFunction(() => {
      const list = [...document.querySelectorAll('#replay .stage video')]
      return (
        list.length === 2 &&
        list.every((v) => v.readyState >= 2 && !v.seeking) &&
        !document.querySelector('#replay .player').inert
      )
    })
  const both = (seconds) =>
    stage.evaluateAll((list, t) => list.every((v) => Math.abs(v.currentTime - t) < 0.001), seconds)
  const gap = () => stage.evaluateAll(([a, b]) => Math.abs(a.currentTime - b.currentTime))
  const shapes = () =>
    page.locator('#replay .stage .view').evaluateAll((list) =>
      list.map((el) => {
        const box = el.getBoundingClientRect()
        return box.width / box.height
      }),
    )
  const view = page.locator('#replay').getByLabel('Comparison view')
  const seeker = page.locator('#replay').getByLabel('Seek video')
  for (const d of replayPairs.filter((d) => d.pair.width && d.pair.frames)) {
    const { width, height, frames, fps, start = 0, cues = [] } = d.pair
    const ratio = width / height
    await page.setViewportSize({ width: 1440, height: 940 })
    await choose(d.title)
    await settled()
    if (d.agent) assert.equal(await text('#replay .heading .who'), 'Agent reconstruction' + d.agent)
    else if (d.label) assert.equal(await text('#replay .heading .who'), d.label)
    // It opens in the view the data file names, with the divider where the file puts it.
    assert.equal(await view.inputValue(), d.pair.view ?? 'side')
    if (d.pair.view === 'wipe')
      assert.equal(
        await page.getByLabel('Drag comparison divider').getAttribute('aria-valuetext'),
        (d.pair.divider ?? 50) + '% real world',
      )
    assert.deepEqual(await stage.evaluateAll((list) => list.map((v) => [v.videoWidth, v.videoHeight])), [
      [width, height],
      [width, height],
    ])
    assert(
      await stage.evaluateAll(
        (list, t) => list.every((v) => Math.abs(v.duration - t) < 0.05),
        frames / fps,
      ),
      'The clip length differs from its frame count on ' + d.id,
    )
    assert(await both(start / fps), 'The pair does not open on its chosen frame')
    assert.match(
      await text('#replay .frame-counter'),
      new RegExp('Frame ' + start + ' · ' + fps + ' fps$'),
    )
    for (const mode of ['wipe', 'blend', 'side']) {
      await view.selectOption(mode)
      assert(
        (await shapes()).every((shape) => Math.abs(shape - ratio) < 0.02),
        'The ' + mode + ' view changes the picture shape on ' + d.id,
      )
      if (mode === 'wipe') await page.getByLabel('Drag comparison divider').fill('40')
    }
    // The preview sheet holds frames of the same shape.
    await seeker.hover()
    await page.locator('#replay .time-preview b').waitFor()
    assert.deepEqual(
      await page
        .locator('#replay .time-preview i')
        .first()
        .evaluate(async (el) => {
          const img = new Image()
          img.src = getComputedStyle(el).backgroundImage.slice(5, -2)
          await img.decode()
          const box = el.getBoundingClientRect()
          return [img.naturalWidth, img.naturalHeight, Math.round((box.width / box.height) * 100)]
        }),
      [24 * Math.round(72 * ratio) * 2, 288, Math.round(ratio * 100)],
    )
    const marks = page.locator('#replay .time-cue')
    assert.equal(await marks.count(), cues.length)
    for (const [i, [frame, label]] of cues.entries()) {
      await marks.nth(i).click()
      await settled()
      assert(await both(frame / fps), 'The ' + label + ' bookmark misses its frame')
      // The moment lies just inside the frame, so no browser shows the frame before it.
      assert(
        await stage.evaluateAll((list, t) => list.every((v) => v.currentTime > t), frame / fps),
        'The ' + label + ' bookmark sits on the edge of its frame',
      )
    }
    // Playing, and seeking while playing, keeps both videos together.
    await marks.first().click()
    await button('Play footage').click()
    const begun = cues[0][0] / fps
    await page.waitForFunction(
      (t) =>
        [...document.querySelectorAll('#replay .stage video')].every((v) => v.currentTime > t + 0.8),
      begun,
    )
    assert((await gap()) < 0.12, 'The pair drifts while playing')
    const later = (frames * 0.7) / fps
    await seeker.fill(String(later))
    await page.waitForFunction(
      (t) =>
        [...document.querySelectorAll('#replay .stage video')].every(
          (v) => !v.paused && v.currentTime > t + 0.5 && v.currentTime < t + 3,
        ),
      later,
    )
    assert((await gap()) < 0.12, 'The pair drifts after a seek')
    await button('Pause').click()
    await seeker.fill(String(start / fps))
    await settled()
    assert(await both(start / fps))
    for (const width of widths) {
      await page.setViewportSize({ width, height: 850 })
      await checkLayout()
    }
    // On a phone two wide pictures stack, each as wide as the stage.
    await page.setViewportSize({ width: 390, height: 844 })
    const boxes = await page
      .locator('#replay .stage .view')
      .evaluateAll((list) => list.map((el) => el.getBoundingClientRect().toJSON()))
    assert(
      boxes.every(
        (box) => box.left >= 0 && box.right <= 390 && Math.abs(box.width / box.height - ratio) < 0.02,
      ),
    )
    if (ratio > 1.3)
      assert(boxes[1].top >= boxes[0].bottom && boxes[0].width > 300, 'A wide pair does not stack')
    assert(await onScreen('#replay .switcher button, #replay .player-bar > *, #replay .time-cue'))
    // The bookmarks left on a phone do not touch, and the one the pair opens on is among them.
    const spots = await marks.evaluateAll((list) =>
      list
        .filter((el) => el.offsetParent)
        .map((el) => {
          const box = el.getBoundingClientRect()
          return [el.dataset.label, box.left + box.width / 2]
        }),
    )
    assert(
      spots.every(([, x], i) => i === 0 || x - spots[i - 1][1] >= 20),
      'Bookmarks touch on a phone on ' + d.id,
    )
    const opened = cues.find(([frame]) => frame === start)
    if (opened)
      assert(
        spots.some(([label]) => label === opened[1]),
        'The opening bookmark is gone',
      )
  }
  // A pair without a picture size is still square and opens side by side on its first frame.
  const plain = replayPairs.find((d) => !d.pair.width)
  await page.setViewportSize({ width: 1440, height: 940 })
  if (plain) {
    await choose(plain.title)
    await page.waitForFunction(() => document.querySelectorAll('#replay .stage video').length === 2)
    assert((await shapes()).every((shape) => Math.abs(shape - 1) < 0.02))
    assert(await both(0))
    assert.equal(await view.inputValue(), 'side')
    assert.equal(await page.locator('#replay .heading .who').count(), plain.label ? 1 : 0)
  }
  await page.setViewportSize({ width: 390, height: 844 })
  const programs = other.dynamic.flatMap((t) => t.programs.map((p) => [t, p]))
  for (const [name, n, who, id] of [
    ['RUA Static', other.static.length, 'Agent runClaude Opus 5.5 Max', 'static'],
    ['RUA Dynamic', programs.length, 'Reference program', 'dynamic'],
    ['Generation', other.generation.length, 'Reference policy', 'generation'],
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
    // Captions show in full, so a note on playback speed is never cut off.
    const captions = page.locator('.demo figcaption p')
    assert.deepEqual(
      await captions.allTextContents(),
      clips.map((c) => c.caption),
    )
    assert(
      await captions.evaluateAll((list) => list.every((p) => p.scrollHeight <= p.clientHeight + 1)),
      'A demo caption is cut off on ' + name,
    )
    if (clips.length) {
      // Three clips to a row on a desktop, two on a tablet and one on a phone.
      for (const [width, columns] of [
        [1440, 3],
        [800, 2],
        [390, 1],
      ]) {
        await page.setViewportSize({ width, height: 844 })
        assert.equal(
          await page
            .locator('.demo-grid')
            .evaluate((grid) => getComputedStyle(grid).gridTemplateColumns.split(' ').length),
          columns,
        )
      }
      const clip = page.locator('.demo').first()
      await clip.locator('.demo-media').click()
      await clip.locator('.demo-media[data-playing=true]').waitFor()
      assert(await clip.locator('video').evaluateAll((list) => list.every((v) => v.muted)))
      await clip.locator('.demo-media').click()
      await checkLayout()
    }
    const rows = page.locator('.other > .panel tbody tr')
    assert.equal(await rows.count(), n)
    assert(await onScreen('#explorer td'), 'A table column leaves the phone screen on ' + name)
    if (id === 'static') {
      await page.getByRole('searchbox').fill('30-06')
      assert.equal(await rows.count(), 1)
    }
    // Agent trials sit above the reference table, tagged with the model as recorded.
    assert.equal(await page.locator('.trials').count(), id === 'static' ? 0 : 1)
    if (id === 'dynamic') {
      // One agent trial on a pilot: every program it submitted, counted like the reference.
      assert.equal(await text('.trials .who'), 'Agent trial' + saves.model)
      assert.deepEqual(
        await page.locator('.trials td[data-label="Private starts"]').allTextContents(),
        saves.programs.map((p) => p.private + ' / ' + saves.starts),
      )
      assert.deepEqual(
        await page.locator('.trials td[data-label="All starts"]').allTextContents(),
        saves.programs.map((p) => String(p.all)),
      )
      const weak = await text('.trials .weak')
      assert(
        saves.weak.every((point) => weak.includes(point)),
        'A recorded weak point is missing',
      )
      assert.equal(await page.locator('.trials .plot .trace').count(), 2)
      const reference = saves.programs.find((p) => p.name === 'Reference')
      assert.deepEqual(await page.locator('.trials .level').allTextContents(), [
        'Reference ' + (reference.private / saves.starts).toFixed(2),
      ])
      const minutes = page.getByLabel('Inspect saves by minute')
      await minutes.focus()
      await minutes.press('End')
      assert.equal(await text('.trials .tip strong'), 'Minute ' + saves.minutes)
      const last = saves.programs.at(-1)
      assert((await text('.trials .tip')).includes((last.private / saves.starts).toFixed(2)))
      assert((await text('.trials .tip')).includes((last.all / saves.all).toFixed(2)))
      await minutes.press('Escape')
    }
    if (id === 'generation') {
      assert.equal(await text('.trials .who'), 'Agent trial' + trials.model)
      assert.deepEqual(
        await page.locator('.trials td[data-label="Agent"]').allTextContents(),
        trials.courses.map((c) => c.agent.toFixed(2)),
      )
      assert.deepEqual(
        await page.locator('.trials td[data-label="Reference"]').allTextContents(),
        trials.courses.map((c) => c.reference.toFixed(2)),
      )
      const weak = await text('.trials .weak')
      assert(
        trials.weak.every((point) => weak.includes(point)),
        'A recorded weak point is missing',
      )
      assert.equal(await page.locator('.trials .plot .trace').count(), trials.depth.trials.length)
      assert.deepEqual(await page.locator('.trials .level').allTextContents(), [
        'Reference ' + trials.depth.reference.toFixed(2),
        'Pass line ' + trials.depth.pass.toFixed(2),
      ])
      const rounds = page.getByLabel('Inspect score by round')
      await rounds.focus()
      await rounds.press('End')
      const longest = trials.depth.trials.reduce((a, b) => (b.scores.length > a.scores.length ? b : a))
      assert.equal(await text('.trials .tip strong'), 'Round ' + longest.scores.length)
      assert((await text('.trials .tip')).includes(longest.scores.at(-1).toFixed(2)))
      await rounds.press('Escape')
      await checkLayout()
    }
    // Every program of a pilot is listed under both clocks, as the data file records them.
    if (id === 'dynamic')
      for (const [clock, key] of [
        ['Streaming', 'streaming'],
        ['Stepped', 'stepped'],
      ])
        assert.deepEqual(
          await rows.locator('td[data-label="' + clock + '"]').allTextContents(),
          programs.map(([t, p]) => p[key] + ' / ' + t.total),
        )
  }
  // A card in the overview switches track as the navigation does.
  await page.locator('.track-card').first().click()
  await page.locator('h1').filter({ hasText: 'Real2Sim' }).waitFor()
  assert.equal(await text('.track-card[aria-current] b'), 'Real2Sim')
  await checkLayout()
  await archive('Dec 27, 2026')
  await button('Submission log').click()
  assert.equal(await page.locator('.log th').count(), 5)
  assert(await onScreen('.log th, .log td, footer a'), 'The phone layout cuts off a column or link')
  assert.deepEqual(errors, [])
  console.log(
    'Viewer OK. All four tracks, ' +
      allRecords +
      ' round records, video sync, seeking, Work clips, CSV, curve controls and responsive layouts. Drift',
    drift,
  )
} finally {
  await browser.close()
}
