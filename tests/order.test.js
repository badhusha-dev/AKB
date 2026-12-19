import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { checkoutData, readCart, summarize, catalog, validate } from '../src/utils/pricing.js'
import { localTime, toUTC, timeRange, when, bookingDay, callNumbers } from '../src/utils/format.js'
import { whatsapp, deliveryContactLink } from '../src/services/whatsapp.js'
import { ordersCSV } from '../src/utils/export.js'

test('contact links omit blank and duplicate numbers and accept a second mobile', () => {
  const phone = '919876543210'
  assert.deepEqual(callNumbers({ phone, secondary: null }), [phone])
  assert.deepEqual(callNumbers({ phone, secondary: '98765 43210' }), [phone])
  assert.deepEqual(callNumbers({ phone, secondary: '+91 98765 43211' }), [phone, '919876543211'])
})

const categories = [{ id: 'cat', name: 'Fries', active: true }]
const item = { id: 'fries', name: 'Fries', price: 49, active: true, category_id: 'cat' }
const combo = {
  id: 'combo',
  name: 'Combo',
  price: 80,
  active: true,
  combo_items: [{ product_id: 'fries', qty: 2 }],
}
const menu = catalog(categories, [item], [combo])
const settings = { minimum: 50, delivery_fee: 20, free_above: 200 }
const order = summarize({ fries: 2, combo: 1 }, menu, settings, [], 'delivery')

test('setup matches all migrations in order', () => {
  assert.equal(
    readFileSync('supabase/setup.sql', 'utf8'),
    readdirSync('supabase/migrations').filter(f => f.endsWith('.sql')).sort()
      .map(f => readFileSync('supabase/migrations/' + f, 'utf8')).join(''),
  )
})
test('combos use discounted individual prices and track unavailable ingredients', () => {
  assert.equal(menu[1].savings, 18)
  assert.equal(catalog(categories, [{ ...item, sale_price: 39 }], [combo])[1].savings, 0)
  assert.ok(catalog(categories, [{ ...item, sold_out: true }], [combo])[1].sold_out)
  assert.ok(catalog([], [item], [combo])[0].sold_out)
})
test('mixed carts, fees, free delivery and a single best eligible discount', () => {
  assert.equal(order.count, 3)
  assert.equal(order.total, 198)
  const offers = [
    { kind: 'percent', amount: 10, minimum: 50 },
    { kind: 'fixed', amount: 15, minimum: 20 },
    { kind: 'fixed', amount: 90, minimum: 999 },
  ]
  assert.equal(summarize({ fries: 2, combo: 1 }, menu, settings, offers, 'pickup').total, 160.2)
  assert.equal(summarize({ fries: 5 }, menu, settings, offers, 'delivery').fee, 0)
  assert.ok(summarize({ fries: 1 }, menu, settings, [], 'pickup').minimum)
})
test('persistent cart only contains valid item IDs and quantities', () => {
  assert.deepEqual(readCart('invalid'), {})
  assert.deepEqual(readCart('{"fries":{"qty":2,"price":1},"bad":-1,"spam":999,"x":0.5}'), { fries: 2 })
})
test('pickup strips address, validates phone, and uses the server WhatsApp destination', () => {
  const body = checkoutData(
    order,
    {
      name: 'Sample',
      phone: '9876543210',
      method: 'pickup',
      instructions: 'Chilli & garlic',
      address: 'Private',
      landmark: 'Private',
    },
    'INR',
  )
  assert.equal(validate(body, { now: true }), '')
  assert.ok(validate({ ...body, method: 'delivery' }, { now: true }))
  assert.ok(validate({ ...body, phone: '123' }, { now: true }))
  assert.ok(validate({ ...body, slot: '2026-01-01T11:00' }, { slots: [] }))
  const receipt = {
    ...order,
    id: 'AKB-0001',
    restaurant: 'AKB',
    currency: 'INR',
    delivery_fee: 20,
    whatsapp: '+91 75300 73703',
  }
  const url = new URL(whatsapp(receipt, body))
  assert.equal(url.pathname, '/917530073703')
  assert.equal(new URL(whatsapp({ ...receipt, whatsapp: '919876543210' }, body)).pathname, '/919876543210')
  const message = url.searchParams.get('text')
  for (const expected of ['AKB-0001', 'Chilli & garlic', 'Self Pickup', 'Grand Total: ₹198', '2 × ₹49 = ₹98'])
    assert.ok(message.includes(expected))
  assert.doesNotMatch(message, /Private/)
  for (const method of ['delivery', 'pickup']) {
    const text = new URL(whatsapp(receipt, { ...body, method, address: 'Test Street' })).searchParams.get('text')
    assert.doesNotMatch(text, /Subtotal:|Delivery charge:|Discount:/i)
    assert.match(text, /Grand Total: ₹198/)
  }
})
test('delivery contact goes to the customer only for the saved active assignment', () => {
  const order = { id: 'AKB-0001', method: 'delivery', status: 'Out for Delivery', phone: '9876543210', delivery_person_id: 'a' }
  const person = { id: 'a', active: true, name: 'A & B', phone: '9876543211' }
  for (const desktop of [true, false]) {
    const link = new URL(deliveryContactLink(order, person, 'AKB', desktop))
    assert.equal(link.searchParams.get('phone') || link.pathname.slice(1), '919876543210')
    const text = link.searchParams.get('text')
    for (const value of ['AKB-0001', 'Out for Delivery', 'A & B', '+919876543211']) assert.ok(text.includes(value))
  }
  for (const change of [{ method: 'pickup' }, { status: 'Cancelled' }, { delivery_person_id: null }, { delivery_person_id: 'b' }])
    assert.equal(deliveryContactLink({ ...order, ...change }, person, 'AKB'), '')
  assert.equal(deliveryContactLink(order, { ...person, active: false }, 'AKB'), '')
})

test('WhatsApp links preserve emojis and show distance terms only for unpriced deliveries', () => {
  const receipt = { ...order, restaurant: 'AKB', currency: 'INR', whatsapp: '919876543210', delivery_fee: 0 }
  const customer = { method: 'delivery', name: 'A & B', phone: '9876543210', address: 'Street #2' }
  for (const desktop of [true, false]) {
    const link = new URL(whatsapp(receipt, customer, { desktop }))
    assert.equal(link.hostname, desktop ? 'web.whatsapp.com' : 'wa.me')
    assert.equal(link.searchParams.get('phone') || link.pathname.slice(1), receipt.whatsapp)
    const text = link.searchParams.get('text')
    for (const icon of ['🍔', '🆕', '🛒', '💰', '👤', '📱', '🛵', '📍', '⏰', '🙏']) assert.ok(text.includes(icon))
    assert.match(text, /Delivery charges may apply based on distance/)
    assert.match(text, /A & B/)
    assert.doesNotMatch(text, /�|Discount:/)
  }
  const message = (r, c, options) => new URL(whatsapp(r, c, options)).searchParams.get('text')
  assert.doesNotMatch(message(receipt, { ...customer, method: 'pickup' }), /distance|Free delivery/)
  assert.doesNotMatch(message({ ...receipt, delivery_fee: 20 }, customer), /distance/)
  assert.match(message(receipt, customer, { freeAbove: 100 }), /Free delivery/)
})

test('preferred ranges use IST dates, noon and midnight across days', () => {
  assert.equal(timeRange('2026-12-19T11:45', '2026-12-19T12:00'), '11:45 AM – 12:00 PM')
  assert.equal(timeRange('2026-12-19T23:45', '2026-12-20T00:00'), '11:45 PM – 12:00 AM')
  assert.equal(when('2026-12-19T12:30Z', '2026-12-19T12:45Z'), '2026-12-19 · 6:00 PM – 6:15 PM')
  assert.equal(when(null), 'As soon as possible')
  const now = Date.parse('2026-12-18T18:29Z')
  assert.equal(bookingDay('2026-12-19T00:00', now), 'Tomorrow')
  assert.equal(bookingDay('2026-12-19T00:00', now + 60000), 'Today')
  const receipt = { ...order, restaurant: 'AKB', delivery_fee: 0, whatsapp: '917530073703' }
  const msg = whatsapp(receipt, { method: 'pickup', slot: '2026-12-19T18:00', slotEnd: '2026-12-19T18:15' })
  assert.match(new URL(msg).searchParams.get('text'), /6:00 PM – 6:15 PM IST/)
})

test('Indian midnight and CSV formula protection', () => {
  assert.equal(localTime('2026-12-18T19:00:00Z'), '2026-12-19T00:30')
  assert.equal(toUTC('2026-12-19T00:30'), '2026-12-18T19:00:00.000Z')
  assert.match(ordersCSV([{ name: '=1+2', order_items: [] }]), /"'=1\+2"/)
})
