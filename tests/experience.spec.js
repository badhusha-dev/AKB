import { expect, test } from 'vitest'
import { bestSellers, greeting, recommendations, recordHistory, replacements } from '../src/utils/experience.js'
import { tr, i18n } from '../src/i18n.js'
import { whatsapp } from '../src/services/whatsapp.js'
test('greeting follows restaurant time', () => {
  expect(greeting(Date.parse('2026-12-19T01:30:00Z'))).toBe('morning')
  expect(greeting(Date.parse('2026-12-19T18:00:00Z'))).toBe('late')
})
test('ranks available items and fills from featured products', () => {
  const menu = [{ id: 'a', featured: true }, { id: 'b' }, { id: 'c', sold_out: true }]
  expect(bestSellers(menu, [{ product_id: 'b', quantity: 3 }, { product_id: 'c', quantity: 30 }]).map(x => x.id)).toEqual(['b', 'a'])
})
test('recommends relevant savings and identifies only matching cart quantities', () => {
  const combo = { id: 'combo', savings: 20, parts: [{ id: 'a', qty: 2 }, { id: 'b', qty: 1 }] }
  expect(recommendations([combo], { a: 1, unrelated: 9 }, [])).toEqual([combo])
  expect(replacements(combo, { a: 1, unrelated: 9 }).map(x => [x.id, x.replace])).toEqual([['a', 1], ['b', 0]])
  expect(recordHistory('a', ['b', 'a', 'c'], 2)).toEqual(['a', 'b'])
})
test('Tamil labels and WhatsApp use the selected language with product names preserved', () => {
  i18n.global.locale.value = 'ta'
  expect(tr('Menu')).toBe('உணவுப் பட்டியல்')
  const link = whatsapp({ id: 'AKB-0001', restaurant: 'AKB', currency: 'INR', whatsapp: '919876543210',
    total: 90, lines: [{ name: 'Fried Chicken Burger', qty: 1, price: 90, subtotal: 90 }] },
    { method: 'pickup', name: 'Demo', phone: '9876543210' }, { language: 'ta' })
  const message = new URL(link).searchParams.get('text')
  expect(message).toContain('புதிய ஆர்டர்')
  expect(message).toContain('Fried Chicken Burger')
})
