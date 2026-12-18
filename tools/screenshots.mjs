import { chromium } from 'playwright-core'
import { mkdir } from 'node:fs/promises'

const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  await mkdir('.screenshots', { recursive: true })
  await Promise.all([[1440, 950], [390, 844], [768, 1024], [1280, 800]].map(async ([width, height]) => {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
    page.on('pageerror', err => console.error(err))
    page.on('console', msg => { if (msg.type() === 'error') console.error(msg.text()) })
    await page.goto(process.env.AKB_PREVIEW_URL || 'http://127.0.0.1:4173', { waitUntil: 'networkidle' })
    if (!await page.locator('.hero').count()) throw new Error('Start a preview configured with Supabase first.')
    await page.evaluate(() => document.fonts.ready)
    console.log(width, await page.evaluate(() => ({
      body: document.body.scrollWidth,
      grid: document.querySelector('.food-grid')?.getBoundingClientRect().top,
      title: document.querySelector('h1')?.getBoundingClientRect().toJSON(),
    })))
    await page.screenshot({ path: '.screenshots/' + width + '.jpg', quality: 90 })
    await page.locator('.hero-actions a').first().click()
    await page.screenshot({ path: '.screenshots/menu-' + width + '.jpg', quality: 90 })
    await page.close()
  }))
} finally {
  await browser.close()
}
