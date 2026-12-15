import test from 'node:test'
import assert from 'node:assert/strict'
import { menu, combos, dishes } from '../src/menu.js'
import { checkoutUrl, readCart, summarize } from '../src/order.js'
import { existsSync } from 'node:fs'

const customer = {
  name: 'Demo', phone: '+91 98765 43210', type: 'Door Delivery',
  address: '3rd Street #21', instructions: 'Add garlic & chilli + dip',
}
const order = summarize({ fcshawarma: 2, fries: 1, 'combo-10': 2 })

test('17 unique items with local photos and correct prices', () => {
  assert.equal(new Set(menu.map(row => row.id)).size, 17)
  assert.deepEqual(dishes.map(row => row.price).sort((a, b) => a - b), [49, 60, 60, 80, 90, 100, 150])
  assert.deepEqual(combos.map(row => row.price), [249, 259, 199, 309, 169, 269, 349, 289, 249, 159])
  menu.forEach(row => assert.ok(existsSync('public' + row.image)))
})

test('mixed order includes quantities, subtotals and customer details in a single link', () => {
  assert.equal(order.count, 5)
  assert.equal(order.total, 487)
  const url = new URL(checkoutUrl(order, customer))
  assert.equal(url.origin + url.pathname, 'https://wa.me/917530073703')
  const text = url.searchParams.get('text')
  for (const line of ['Fried Chicken Shawarma\n   2 × ₹60 = ₹120', 'French Fries\n   1 × ₹49 = ₹49',
    'Combo 10\n   2 × ₹159 = ₹318', 'Total: ₹487', ...Object.values(customer)]) {
    assert.ok(text.includes(line))
  }
})

test('validates order data and never shares a delivery address for pickup', () => {
  assert.equal(checkoutUrl(summarize({}), customer), null)
  for (const change of [{ name: ' ' }, { phone: '123' }, { address: '  ' }, { type: 'Invalid' }]) {
    assert.equal(checkoutUrl(order, { ...customer, ...change }), null)
  }
  const pickup = checkoutUrl(order, { ...customer, type: 'Self Pickup' })
  const text = new URL(pickup).searchParams.get('text')
  assert.match(text, /Self Pickup/)
  assert.ok(!text.includes(customer.address))
  assert.doesNotMatch(text, /delivery charges/)
})

test('cart ignores malformed storage, stale prices, unknown products and invalid quantities', () => {
  assert.deepEqual(readCart('invalid'), {})
  const cart = readCart('{"fries":{"qty":2,"price":1},"spam":10,"loaded":-5,"burger":"3","sandwich":1.5,"lays":2}')
  assert.deepEqual(cart, { fries: 2, lays: 2 })
  assert.equal(summarize(cart).total, 218)
})
