import { chromium } from 'playwright-core'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'

const browser = await chromium.launch({ channel: 'chrome', headless: true })
await mkdir('.screenshots', { recursive: true })
const run = async width => {
  const page = await browser.newPage({
    viewport: { width, height: width < 600 ? 844 : 940 }, reducedMotion: 'reduce',
  })
  page.setDefaultTimeout(7500)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
  // Record the handoff locally. No network requests to WhatsApp or real orders.
  await page.addInitScript(() => {
    window.open = (url) => { window.recorded = url }
  })
  const button = (name, parent = page) => parent.getByRole('button', { name, exact: true })
  const capture = name => page.screenshot({ path: '.screenshots/' + name + '-' + width + '.jpg', quality: 90 })
  const cards = page.locator('.food-card')
  const dialog = page.getByRole('dialog')
  const quantity = (action, name) => button(action + ' ' + name, dialog)
  const search = page.getByRole('searchbox')
  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' })
  assert.equal(await cards.count(), 17)
  await page.locator('.cart-btn').click()
  assert.equal(await dialog.getByText('Your cart is empty').isVisible(), true)
  await button('Explore Menu', dialog).click()
  for (const [category, count] of Object.entries({
    Shawarma: 2, Burgers: 1, Sandwiches: 1, Fries: 2, Chicken: 1, Combos: 10, All: 17,
  })) {
    await button(category).click()
    assert.equal(await cards.count(), count, category)
  }
  await search.fill('unavailable')
  await button('Show all items').click()
  await search.fill('lays')
  assert.equal(await cards.count(), 1)
  await button('Clear search').click()
  await button('View Fried Chicken Shawarma details').click()
  await quantity('Increase', 'Fried Chicken Shawarma').click()
  await capture('details')
  await button('Add to Cart · ₹120', dialog).click()
  await button('Add French Fries to cart').click()
  await button('Increase Combo 10').click()
  await button('Add Combo 10 to cart').click()
  assert.equal(await page.evaluate(() => window.recorded), undefined)
  await page.reload({ waitUntil: 'networkidle' })
  assert.equal(await page.locator('.cart-btn .count').textContent(), '5')
  if (width < 760) {
    assert.match(await page.locator('.mobile-cart').innerText(), /₹487/)
    await page.locator('.mobile-cart').click()
  } else await page.locator('.cart-btn').click()
  await quantity('Increase', 'French Fries').click()
  assert.equal(await dialog.locator('.total-row strong').innerText(), '₹536')
  await quantity('Decrease', 'French Fries').click()
  assert.equal(await dialog.locator('.total-row strong').innerText(), '₹487')
  await capture('cart')
  await button('Checkout').click()
  const submit = button('Place Order on WhatsApp')
  await submit.click()
  assert.match(await dialog.getByRole('alert').innerText(), /name/)
  await dialog.getByLabel('Customer name').fill('Sample order')
  await dialog.getByLabel('Mobile number').fill('123')
  await submit.click()
  assert.match(await dialog.getByRole('alert').innerText(), /mobile/)
  await dialog.getByLabel('Mobile number').fill('9876543210')
  await submit.click()
  assert.match(await dialog.getByRole('alert').innerText(), /address/)
  assert.equal(await page.evaluate(() => window.recorded), undefined)
  await dialog.getByLabel('Delivery address').fill('Example 3rd Street')
  await dialog.getByLabel('Special instructions', { exact: false }).fill('Spicy & hot')
  await capture('delivery')
  await submit.click()
  const url = new URL(await page.evaluate(() => window.recorded))
  assert.equal(url.origin + url.pathname, 'https://wa.me/917530073703')
  const body = url.searchParams.get('text')
  for (const line of ['Fried Chicken Shawarma', '1 × ₹49 = ₹49', 'Combo 10', 'Total: ₹487', 'Spicy & hot', 'Example 3rd Street']) {
    assert.ok(body.includes(line))
  }
  await dialog.getByText('Self Pickup', { exact: true }).click()
  await submit.click()
  const pickup = new URL(await page.evaluate(() => window.recorded)).searchParams.get('text')
  assert.match(pickup, /Self Pickup/)
  assert.doesNotMatch(pickup, /Example 3rd Street/)
  await button('Back to cart').click()
  for (const name of ['Combo 10', 'Fried Chicken Shawarma', 'French Fries']) {
    await button('Remove ' + name).click()
  }
  await page.keyboard.press('Escape')
  await dialog.waitFor({ state: 'hidden' })
  await page.locator('.price-stamp').click()
  assert.equal(await cards.count(), 10)
  for (const link of await page.locator('.poster-link').all()) {
    await link.click()
    await button('Zoom in').click()
    await button('Zoom out').click()
    await page.keyboard.press('Escape')
  }
  if (width < 760) await button('Open navigation').click()
  await page.getByRole('link', { name: 'Contact', exact: true }).click()
  assert.equal(await page.locator('a[href^="tel:"]').getAttribute('href'), 'tel:+917530073703')
  assert.deepEqual(errors, [])
  await page.close()
  console.log(width + 'px: filters, search, product details, storage, mixed cart, checkout, gallery and navigation passed')
}

async function checkLayouts() {
  const failures = []
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' })
  for (const width of [320, 360, 375, 430, 560, 570, 640, 680, 760, 820, 980, 1024, 1101, 1200, 1280, 1400, 1600, 1920]) {
    await page.setViewportSize({ width, height: 860 })
    const issues = await page.evaluate(() => {
      const list = []
      if (document.documentElement.scrollWidth > innerWidth) list.push('horizontal overflow')
      const brand = document.querySelector('.brand')
      if (brand.getBoundingClientRect().right > document.querySelector('.header-actions').getBoundingClientRect().left) list.push('header overlap')
      for (const node of document.querySelectorAll('.card-actions, .card-info, .hero-actions, .menu-heading')) {
        if (node.scrollWidth > node.clientWidth + 1) list.push(node.className)
      }
      return [...new Set(list)]
    })
    if (issues.length) failures.push([width, issues])
  }
  await page.close()
  assert.deepEqual(failures, [])
  console.log('No unexpected overflows across 18 viewport widths')
}

try {
  const checks = await Promise.allSettled([run(390), run(1440), checkLayouts()])
  for (const check of checks) {
    if (check.status === 'rejected') {
      console.error(check.reason)
      process.exitCode = 1
    }
  }
} finally {
  await browser.close()
}
