import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'

const base = process.argv[2] || 'https://develop--akb-shawarma-spot.netlify.app'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  for (const width of [390, 768, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 850 } })
    page.setDefaultTimeout(12000)
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.addInitScript(() => {
      window.metrics = { lcp: 0, cls: 0 }
      new PerformanceObserver(list => {
        window.metrics.lcp = list.getEntries().at(-1).startTime
      }).observe({ type: 'largest-contentful-paint', buffered: true })
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.metrics.cls += entry.value
      }).observe({ type: 'layout-shift', buffered: true })
    })
    await page.goto(base, { waitUntil: 'load' })
    await page.locator('.welcome-panel h1').waitFor()
    await page.evaluate(() => document.fonts.ready)
    console.log(width, await page.evaluate(() => window.metrics))
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await page.goto(base + '/menu')
    const burger = page.locator('.food-card').filter({ hasText: 'Fried Chicken Burger' }).first()
    await burger.getByRole('button', { name: 'Add Fried Chicken Burger to cart' }).click()
    await burger.getByRole('button', { name: 'Increase Fried Chicken Burger' }).click()
    await burger.getByRole('button', { name: 'View Fried Chicken Burger details' }).click()
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'English / தமிழ்' }).click()
    assert.equal(await page.locator('html').getAttribute('lang'), 'ta-IN')
    await page.getByLabel('உணவுகளைத் தேடுங்கள்').fill('பர்கர்')
    await page.getByText('ஃப்ரைடு சிக்கன் பர்கர்', { exact: true }).first().waitFor()
    await page.reload()
    await page.getByLabel('உணவுகளைத் தேடுங்கள்').waitFor()
    assert.equal(await page.locator('html').getAttribute('lang'), 'ta-IN')
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('akb-cart')).burger), 2)
    await page.getByRole('button', { name: 'English / தமிழ்' }).click()
    await page.goto(base + '/checkout')
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
    await page.getByLabel('Full name').fill('Test Customer')
    await page.getByLabel('Mobile number').fill('9876543210')
    await page.getByText('Self Pickup', { exact: true }).click()
    const slot = page.locator('fieldset select')
    if (await slot.locator('option').count() > 1) await slot.selectOption({ index: 1 })
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
    await page.getByRole('button', { name: 'Place Order on WhatsApp' }).waitFor()
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  await browser.close()
}
