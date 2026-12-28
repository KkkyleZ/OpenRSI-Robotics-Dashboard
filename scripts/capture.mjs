import { chromium } from 'playwright-core'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage({
  viewport: { width: +process.argv[2] || 1440, height: +process.argv[3] || 970 },
  reducedMotion: 'reduce',
})
page.on('console', (m) => {
  if (m.type() === 'error') console.log(m.text())
})
page.on('pageerror', (e) => console.log(e.message))
await page.goto((process.env.URL || 'http://127.0.0.1:5173/') + (process.argv[4] || ''), {
  waitUntil: 'load',
})
await page.evaluate(() => document.fonts.ready)
await page.waitForTimeout(1250)
await page.screenshot({ path: process.argv[5] || '/tmp/rsid-screen.png', fullPage: !!process.env.FULL })
await browser.close()
