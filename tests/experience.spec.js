import { expect, test, vi } from 'vitest'
import { bestSellers, greeting, recommendations, recordHistory, replacements } from '../src/utils/experience.js'
import { tr, i18n } from '../src/i18n.js'
import { whatsapp } from '../src/services/whatsapp.js'
import { itemData } from '../src/services/analytics/ecommerce.js'
import { campaignFrom, publicPath } from '../src/services/analytics/index.js'

test('analytics permits only static storefront routes and simple campaign labels', () => {
  expect(publicPath('/checkout')).toBe('/checkout')
  expect(publicPath('/admin/analytics')).toBe('')
  expect(publicPath('/order/secret-token')).toBe('')
  expect(publicPath('/menu?q=private')).toBe('')
  const query = new URLSearchParams({
    utm_source: 'instagram', utm_medium: 'person@example.com',
    utm_campaign: 'call-9876543210', utm_content: 'private',
  })
  expect(campaignFrom(query)).toEqual({ campaign_source: 'instagram' })
})

test('the tag waits for consent and page views are deduplicated and sanitized', async () => {
  vi.resetModules()
  vi.stubEnv('PROD', true)
  vi.stubEnv('VITE_GA_MEASUREMENT_ID', 'G-ABC1234567')
  vi.stubEnv('VITE_ANALYTICS_ENABLED', 'true')
  const values = new Map()
  const browser = {}
  const scripts = []
  vi.stubGlobal('window', browser)
  vi.stubGlobal('location', { pathname: '/menu', origin: 'https://preview.example', search: '?token=secret' })
  vi.stubGlobal('localStorage', {
    getItem: key => values.get(key) || null,
    setItem: (key, value) => values.set(key, value),
  })
  vi.stubGlobal('document', {
    documentElement: { lang: 'ta-IN' },
    createElement: () => ({ addEventListener() {} }),
    head: { append: script => scripts.push(script) },
  })
  try {
    const analytics = await import('../src/services/analytics/index.js')
    analytics.trackPageView('/menu')
    analytics.updateConsent('rejected')
    expect(scripts).toHaveLength(0)
    analytics.updateConsent('accepted')
    analytics.trackPageView('/menu')
    expect(scripts).toHaveLength(1)
    const events = browser.dataLayer.map(command => Array.from(command)).filter(command => command[0] === 'event')
    expect(events).toHaveLength(1)
    expect(events[0][2]).toMatchObject({ page_location: 'https://preview.example/menu', language: 'ta-IN' })
    expect(JSON.stringify(events)).not.toContain('secret')
    const commands = () => browser.dataLayer.map(command => Array.from(command))
    const startup = commands().slice(0, commands().findIndex(([type]) => type === 'js'))
    expect(startup).toContainEqual(['set', expect.objectContaining({ send_page_view: false })])
    expect(commands().filter(([type]) => type === 'config')).toEqual([
      ['config', 'G-ABC1234567', expect.objectContaining({ send_page_view: false })],
    ])
    // Repeated hooks, consent and query changes must not count as new visits.
    analytics.updateConsent('accepted')
    location.search = '?category=burgers'
    analytics.trackPageView('/menu')
    for (const path of ['/offers', '/menu']) {
      location.pathname = path
      analytics.trackPageView(path)
      analytics.trackPageView(path)
    }
    expect(commands().filter(([type, name]) => type === 'event' && name === 'page_view')
      .map(([, , params]) => params.page_location)).toEqual([
      'https://preview.example/menu',
      'https://preview.example/offers',
      'https://preview.example/menu',
    ])
    analytics.updateConsent('rejected')
    expect(analytics.trackEvent('test')).toBe(false)
    expect(browser['ga-disable-G-ABC1234567']).toBe(true)
  } finally {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  }
})

test('analytics measures a combo and quantity delta without counting its ingredients', () => {
  const combo = { id: 'combo-10', name: 'Combo 10', price: 159, list: 180, parts: [{ id: 'burger' }], phone: '9876543210' }
  expect(itemData(combo, 2)).toEqual({
    item_id: 'combo-10', item_name: 'Combo 10', item_brand: 'AKB Shawarma Spot',
    item_category: 'Combos', price: 159, quantity: 2, discount: 21,
  })
  expect(itemData(combo, 0)).toBeNull()
})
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
