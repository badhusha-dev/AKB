// Local integration test only. Pipe "supabase status -o env" to this script.
// All privileged operations stay in Node, against the disposable local project.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFileSync, mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { build, preview } from 'vite'
import { createClient } from '@supabase/supabase-js'

const env = Object.fromEntries(
  [...readFileSync(0, 'utf8').matchAll(/^([A-Z_]+)="?([^"\r\n]+)"?/gm)].map((m) => [m[1], m[2]]),
)
assert.match(env.API_URL, /^http:\/\/(127\.0\.0\.1|localhost):56421$/)
const db = createClient(env.API_URL, env.SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const anon = createClient(env.API_URL, env.ANON_KEY, { auth: { persistSession: false } })
const token = randomUUID().slice(0, 8)
const email = 'akb-' + token + '@example.test',
  password = randomUUID() + 'Z9!'
const phone = '9198' + String(Date.now()).slice(-8)
const productName = 'Test wrap ' + token,
  comboName = 'Test combo ' + token
const url = 'http://127.0.0.1:5252'
const failures = []
let server, browser, uid, settings, booking
async function result(req) {
  const { data, error } = await req
  if (error) throw Error(error.message)
  return data
}
const button = (page, name) => page.getByRole('button', { name, exact: true })
async function start() {
  process.env.VITE_SUPABASE_URL = env.API_URL
  process.env.VITE_SUPABASE_ANON_KEY = env.ANON_KEY
  const config = {
    build: { outDir: '.local-tests/dist' },
    preview: { host: '127.0.0.1', port: 5252, strictPort: true },
    logLevel: 'error',
  }
  await build(config)
  server = await preview(config)
  browser = await chromium.launch({ channel: 'chrome', headless: true })
}
async function visit(width, path) {
  const page = await browser.newPage({ viewport: { width, height: 920 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(12000)
  page.on('pageerror', (e) => failures.push(e.message))
  await page.addInitScript(() => {
    window.open = (url) => {
      window.opened = url
      return null
    }
  })
  await page.goto(url + path)
  return page
}
const snap = (page, name) => page.screenshot({ path: '.local-tests/' + name + '.jpg', quality: 82 })
const fill = (page, name, value) => page.getByLabel(name, { exact: true }).fill(value)
const field = (page, name) => page.getByLabel(name, { exact: true })
async function run() {
  mkdirSync('.local-tests', { recursive: true })
  await start()
  settings = await result(db.from('settings').select('whatsapp,phone').single())
  booking = await result(db.from('booking_settings').select('mode').single())
  await result(db.from('booking_settings').update({ mode: 'open' }).eq('id', 1))
  if (process.argv.includes('--whatsapp-only')) return checkWhatsApp()
  assert.ok((await anon.from('orders').select()).error)
  assert.ok((await anon.from('admin_profiles').select()).error)
  assert.ok((await anon.from('products').update({ price: 1 }).eq('id', 'fries')).error)
  assert.ok((await anon.from('orders').insert({ name: 'invalid' })).error)
  const user = await result(db.auth.admin.createUser({ email, password, email_confirm: true }))
  uid = user.user.id
  const admin = await visit(1440, '/admin/products')
  await admin.waitForURL('**/admin/login')
  await fill(admin, 'Email', email)
  await fill(admin, 'Password', password)
  await button(admin, 'Sign in').click()
  await admin.getByText('Administrator access required.').waitFor()
  await result(db.from('admin_profiles').insert({ id: uid }))
  await button(admin, 'Sign in').click()
  await admin.waitForURL('**/admin/dashboard')
  await admin.reload()
  await admin.getByText('Restaurant overview').waitFor()
  if (process.argv.includes('--auth-only')) return checkRecovery()
  await admin.getByText('● Live').waitFor()
  await snap(admin, 'dashboard')
  console.log('Admin authorization, non-admin rejection and restored session passed')
  const customer = await visit(390, '/')
  const cards = customer.locator('#menu .food-card, #special-combos .food-card')
  await cards.first().waitFor()
  assert.equal(await cards.count(), 17)
  await snap(customer, 'mobile')
  await customer.setViewportSize({ width: 1440, height: 920 })
  await snap(customer, 'home')
  await customer.setViewportSize({ width: 390, height: 844 })
  await admin.goto(url + '/admin/products')
  await button(admin, 'Add').click()
  await fill(admin, 'Name', productName)
  await fill(admin, 'Price', '123')
  await admin.locator('select:visible').first().selectOption('shawarma')
  await admin.locator('input[type=file]').setInputFiles('public/images/fries.webp')
  await admin.locator('.image-field img[src*="storage"]').waitFor()
  await button(admin, 'Save changes').click()
  await button(admin, 'Edit ' + productName).waitFor()
  await customer.getByText(productName, { exact: true }).waitFor()
  await button(admin, 'Edit ' + productName).click()
  await fill(admin, 'Price', '115')
  await field(admin, 'Sold out').check()
  await button(admin, 'Save changes').click()
  await cards.filter({ hasText: productName }).getByText('Sold out').waitFor()
  await admin.goto(url + '/admin/combos')
  await button(admin, 'Add').click()
  await fill(admin, 'Name', comboName)
  await fill(admin, 'Price', '110')
  await admin.locator('#part-fries').fill('3')
  await button(admin, 'Save changes').click()
  await button(admin, 'Edit ' + comboName).click()
  await fill(admin, 'Price', '90')
  await button(admin, 'Save changes').click()
  await cards.filter({ hasText: comboName }).getByText('Save ₹57').waitFor()
  await admin.goto(url + '/admin/settings')
  await admin.locator('.record .icon-btn').first().click()
  await fill(admin, 'Primary phone', '919876543211')
  await fill(admin, 'WhatsApp number', '919876543210')
  await button(admin, 'Save changes').click()
  await customer.locator('a[href="https://wa.me/919876543210"]').waitFor({ state: 'attached' })
  await customer.locator('a[href="tel:+919876543211"]').first().waitFor()
  console.log('Storage upload, product and combo editing, sold out, live storefront and phone change passed')
  await admin.goto(url + '/admin/orders')
  await admin.getByText('● Live').waitFor()
  await customer.goto(url + '/menu')
  await button(customer, 'Add French Fries to cart').click()
  await button(customer, 'Increase French Fries').click()
  await button(customer, 'Add Combo 10 to cart').click()
  assert.equal(await customer.evaluate(() => window.opened), undefined)
  await customer.reload()
  await customer.getByText('View Cart →').click()
  await button(customer, 'Increase Combo 10').click()
  await button(customer, 'Decrease Combo 10').click()
  await customer.getByText('₹257', { exact: true }).first().waitFor()
  await customer.getByRole('link', { name: 'Checkout' }).click()
  await button(customer, 'Continue').click()
  await fill(customer, 'Full name', 'Local test ' + token)
  await fill(customer, 'Mobile number', phone)
  await fill(customer, 'Delivery address', 'Local test only')
  await customer.getByText('Self Pickup', { exact: true }).click()
  await button(customer, 'Continue').click()
  await button(customer, 'Place Order on WhatsApp').click()
  await customer.waitForURL('**/order-success')
  const retry = await customer.getByRole('link', { name: 'Retry WhatsApp' }).getAttribute('href')
  const link = new URL(retry)
  assert.equal(link.searchParams.get('phone') || link.pathname.slice(1), '919876543210')
  const message = new URL(retry).searchParams.get('text')
  assert.match(message, /Grand Total: ₹257/)
  assert.doesNotMatch(message, /Local test only/)
  const id = message.match(/AKB-\d+/)[0]
  await admin.locator('.order-card').filter({ hasText: id }).click()
  await admin.getByText('Checkout submission only.', { exact: false }).waitFor()
  await admin.locator('form select').first().selectOption('Confirmed')
  admin.on('dialog', (d) => d.accept())
  await button(admin, 'Save changes').click()
  await admin.getByText('Order updated').waitFor()
  assert.equal(
    (await result(db.from('orders').select('status').eq('phone', phone).single())).status,
    'Confirmed',
  )
  for (const step of ['Preparing', 'Ready for Pickup']) {
    await admin.locator('form select').first().selectOption(step)
    await button(admin, 'Save changes').click()
    await admin.locator('.receipt').getByText(step + ' · Unpaid').waitFor()
  }
  await admin.locator('form select').first().selectOption({ label: 'Picked Up' })
  await admin.locator('form select').nth(1).selectOption('Paid')
  await button(admin, 'Save changes').click()
  await admin.locator('.receipt').getByText('Picked Up · Paid').waitFor()
  await admin.goto(url + '/admin/dashboard')
  await admin.getByText('₹257', { exact: true }).first().waitFor()
  await admin.locator('canvas').nth(5).waitFor()
  await snap(admin, 'charts')
  for (const path of [
    'settings',
    'offers',
    'bookings',
    'schedule',
    'backup',
    'categories',
    'products',
    'combos',
    'orders',
  ]) {
    await admin.setViewportSize({ width: 390, height: 844 })
    await admin.goto(url + '/admin/' + path)
    await admin.locator('.admin-body h2').first().waitFor()
    assert.ok(await admin.evaluate(() => document.body.scrollWidth <= innerWidth + 1), path + ' overflow')
  }
  for (const width of [320, 375, 390, 768, 1024, 1440]) {
    await customer.setViewportSize({ width, height: 844 })
    await customer.goto(url + '/')
    await customer.locator('.hero').waitFor()
    assert.ok(await customer.evaluate(() => document.body.scrollWidth <= innerWidth + 1), width + ' overflow')
  }
  assert.deepEqual(failures, [])
  console.log(
    'Cart persistence, pickup checkout, WhatsApp retry, realtime orders, confirmation, charts and responsive layouts passed',
  )
  await checkRecovery()
}

async function checkRecovery() {
  for (const template of ['default', 'custom']) {
    const reset = await result(db.auth.admin.generateLink({ type: 'recovery', email }))
    let fragment = '#recovery=' + reset.properties.hashed_token
    if (template === 'default') {
      const verify = new URL('/auth/v1/verify', env.API_URL)
      verify.searchParams.set('token', reset.properties.hashed_token)
      verify.searchParams.set('type', 'recovery')
      const redirect = await fetch(verify, { redirect: 'manual', headers: { apikey: env.ANON_KEY } })
      fragment = new URL(redirect.headers.get('location')).hash
      assert.ok(fragment.includes('type=recovery') && fragment.includes('access_token='))
    }
    const recovery = await visit(390, '/admin/login' + fragment)
    await recovery.getByText('New password', { exact: true }).waitFor()
    assert.ok(!new URL(recovery.url()).hash)
    await fill(recovery, 'Password', randomUUID() + 'aX9!')
    await button(recovery, 'Update password').click()
    await recovery.waitForURL('**/admin/dashboard')
    await button(recovery, 'Toggle sidebar').click()
    await button(recovery, 'Logout').click()
    await recovery.waitForURL('**/admin/login')
    await recovery.context().close()
    console.log('Password recovery and mobile logout passed for ' + template + ' template')
  }
  assert.deepEqual(failures, [])
}

async function parallelCheckout() {
  const gift = {
    id: randomUUID(),
    title: 'Test gift ' + token,
    kind: 'gift',
    product_id: 'fries',
    starts: new Date(Date.now() - 60000).toISOString(),
    ends: new Date(Date.now() + 600000).toISOString(),
    active: true,
    max_uses: 1,
  }
  const payload = {
    name: 'Local test ' + token,
    phone,
    currency: 'INR',
    method: 'delivery',
    address: 'Local test only',
    total: 49,
    lines: [{ id: 'fries', kind: 'product', qty: 1, price: 49 }],
  }
  const place = (key) => result(anon.rpc('place_order', { payload: { ...payload, key } }))
  await result(db.from('promotions').insert(gift))
  try {
    const key = randomUUID()
    const receipts = await Promise.all([place(key), place(key), place(key)])
    assert.equal(new Set(receipts.map((r) => r.id)).size, 1)
    const others = await Promise.all([place(randomUUID()), place(randomUUID()), place(randomUUID())])
    // The browser order and four distinct deliveries exhaust the phone limit.
    await assert.rejects(place(randomUUID()), /Too many orders/)
    const confirmed = await Promise.all(
      [receipts[0], ...others].map(({ id }) =>
        result(db.from('orders').update({ status: 'Confirmed' }).eq('id', id).select('gift_awarded').single()),
      ),
    )
    assert.equal(confirmed.filter((r) => r.gift_awarded).length, 1)
    console.log('Concurrent retries, phone rate limit and single gift under simultaneous confirmations passed')
  } finally {
    await result(db.from('promotions').delete().eq('id', gift.id))
  }
}
async function checkWhatsApp() {
  const restaurantPhone = '919876543210'
  await result(db.from('settings').update({ whatsapp: restaurantPhone, delivery: true }).eq('id', 1))
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' })
  page.setDefaultTimeout(12000)
  await page.addInitScript(() => {
    localStorage.setItem('akb-language', '"ta"')
    if (!localStorage.getItem('akb-cart')) localStorage.setItem('akb-cart', '{"burger":2}')
  })
  const external = page.context().waitForEvent('request', { predicate: request => request.url().startsWith('https://wa.me/') })
  await page.context().route('https://wa.me/**', route => route.fulfill({ body: 'WhatsApp handoff captured locally' }))
  await page.goto(url + '/checkout')
  await button(page, 'தொடரவும்').click()
  await fill(page, 'முழுப் பெயர்', 'Local test ' + token)
  await fill(page, 'மொபைல் எண்', phone)
  await page.getByText('வீட்டு டெலிவரி', { exact: true }).click()
  await fill(page, 'டெலிவரி முகவரி', 'Sample Street')
  await button(page, 'தொடரவும்').click()
  await button(page, 'வாட்ஸ்அப்பில் ஆர்டர் செய்யுங்கள்').click()
  const handoff = new URL((await external).url())
  await page.waitForURL('**/order-success')
  const retry = await page.getByRole('link', { name: 'வாட்ஸ்அப்பை மீண்டும் திறக்கவும்' }).getAttribute('href')
  assert.equal(retry, handoff.href)
  assert.equal(handoff.pathname, '/' + restaurantPhone)
  const message = handoff.searchParams.get('text')
  assert.match(message, /புதிய ஆர்டர்/)
  assert.match(message, /🍔/)
  assert.match(message, /Fried Chicken Burger/)
  assert.match(message, /Sample Street/)
  const orders = await result(db.from('orders').select('id,status,method,order_items(qty)').eq('phone', phone))
  assert.equal(orders.length, 1)
  assert.equal(orders[0].status, 'Awaiting WhatsApp Confirmation')
  assert.equal(orders[0].method, 'delivery')
  assert.equal(orders[0].order_items[0].qty, 2)
  assert.ok(message.includes(orders[0].id))
  console.log('Tamil checkout saved one pending order and opened the expected WhatsApp draft.')
}
try {
  await run()
  if (!process.argv.includes('--auth-only') && !process.argv.includes('--whatsapp-only')) await parallelCheckout()
} catch (e) {
  for (const [i, context] of (browser?.contexts() || []).entries()) {
    const page = context.pages()[0]
    if (page) await snap(page, 'failure-' + i).catch(() => {})
  }
  console.error(failures, e.message?.slice(0, 650))
  process.exitCode = 1
} finally {
  await browser?.close()
  await server?.close()
  if (settings) await result(db.from('settings').update(settings).eq('id', 1))
  if (booking) await result(db.from('booking_settings').update(booking).eq('id', 1))
  const testProduct = await result(db.from('products').select('image').eq('name', productName).maybeSingle())
  if (testProduct?.image.includes('/menu-images/'))
    await result(db.storage.from('menu-images').remove([testProduct.image.split('/').pop()]))
  await result(
    db
      .from('orders')
      .delete()
      .eq('name', 'Local test ' + token)
      .eq('phone', phone),
  )
  await result(db.from('combos').delete().eq('name', comboName))
  await result(db.from('products').delete().eq('name', productName))
  if (uid) await result(db.auth.admin.deleteUser(uid))
}
