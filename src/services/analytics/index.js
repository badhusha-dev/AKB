import { readPreference, savePreference } from '../../utils/experience.js'
import { itemData } from './ecommerce.js'
import { supabase } from '../supabase.js'

const id = import.meta.env.VITE_GA_MEASUREMENT_ID || ''
export const analyticsEnabled = import.meta.env.PROD &&
  import.meta.env.VITE_ANALYTICS_ENABLED === 'true' && /^G-[A-Z0-9]{6,20}$/.test(id)
const paths = new Set(['/', '/menu', '/combos', '/offers', '/contact', '/cart', '/checkout', '/order-success'])
const denied = { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' }
let consent = readPreference('analytics-consent', null)
let loaded = false
let previous = ''
let campaign = {}
let identifiers = {}
let permission = readPreference('analytics-permission', null)
const submitted = new Set()
export const getConsent = () => consent
export const publicPath = path => paths.has(path) ? path : ''
function tag(...args) {
  try { window.gtag?.(...args) } catch { /* Analytics is optional. */ }
}
function currentPath() { return publicPath(location.pathname) }
export function initializeAnalytics() {
  if (!analyticsEnabled || consent !== 'accepted' || !currentPath()) return false
  window['ga-disable-' + id] = false
  if (loaded) return true
  loaded = true
  window.dataLayer ||= []
  window.gtag ||= function () { window.dataLayer.push(arguments) }
  tag('consent', 'default', denied)
  tag('consent', 'update', { ...denied, analytics_storage: 'granted' })
  // Suppress automatic views before the tag starts, including initialisation
  // outside the stream config. Vue Router sends the sanitized page_view.
  tag('set', { send_page_view: false, page_location: location.origin + currentPath(), page_referrer: '' })
  tag('js', new Date())
  tag('config', id, {
    send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false,
    ...(import.meta.env.VITE_ANALYTICS_DEBUG === 'true' ? { debug_mode: true } : {}),
  })
  const script = document.createElement('script')
  script.async = true
  script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id
  script.addEventListener('load', () => {
    if (consent !== 'accepted' || !currentPath()) return
    for (const field of ['client_id', 'session_id']) {
      tag('get', id, field, value => {
        if (consent === 'accepted') identifiers[field] = value
      })
    }
  })
  document.head.append(script)
  return true
}
export function updateConsent(value) {
  if (!['accepted', 'rejected'].includes(value)) return
  consent = value
  savePreference('analytics-consent', value)
  if (value === 'rejected') {
    previous = ''
    campaign = {}
    identifiers = {}
    if (permission && supabase) {
      supabase.rpc('withdraw_order_analytics', { permission_key: permission }).then(({ error }) => {
        if (!error && consent === 'rejected') {
          permission = null
          savePreference('analytics-permission', null)
        }
      }, () => {})
    }
    if (loaded) {
      window['ga-disable-' + id] = true
      tag('consent', 'update', denied)
    }
  } else if (initializeAnalytics()) {
    tag('consent', 'update', { ...denied, analytics_storage: 'granted' })
    trackPageView(location.pathname)
  }
}
export function bindOrderAnalytics(checkoutKey) {
  if (!analyticsEnabled || consent !== 'accepted' || !currentPath() || !supabase ||
      !/^\d{1,20}\.\d{1,20}$/.test(String(identifiers.client_id || ''))) return
  try {
    permission ||= crypto.randomUUID()
    savePreference('analytics-permission', permission)
    supabase.rpc('attach_order_analytics', {
      order_key: checkoutKey, client: identifiers.client_id,
      session_number: /^\d{1,12}$/.test(String(identifiers.session_id)) ? Number(identifiers.session_id) : null,
      permission_key: permission,
    }).then(() => {}, () => {})
  } catch { /* Order submission must remain independent of analytics. */ }
}
export function trackPageView(path) {
  if (!publicPath(path)) {
    previous = ''
    if (loaded) window['ga-disable-' + id] = true
    return
  }
  if (!initializeAnalytics() || previous === path) return
  const query = new URLSearchParams(location.search)
  campaign = { ...campaign, ...campaignFrom(query) }
  const page_location = location.origin + path
  const page_title = 'AKB Shawarma Spot | ' + (path === '/' ? 'Home' : path.slice(1))
  tag('set', { page_location, page_title, page_referrer: '' })
  trackEvent('page_view', { page_title, page_category: path === '/' ? 'home' : path.slice(1),
    page_referrer: previous ? location.origin + previous : '', ...campaign })
  previous = path
}
export function campaignFrom(query) {
  const fields = { utm_source: 'campaign_source', utm_medium: 'campaign_medium', utm_campaign: 'campaign_name' }
  const output = {}
  for (const [input, outputKey] of Object.entries(fields)) {
    const value = query.get(input)
    if (/^[a-z][a-z0-9_-]{0,39}$/i.test(value || '') && !/\d{5}/.test(value)) output[outputKey] = value
  }
  return output
}
export function trackEvent(name, parameters = {}) {
  if (!analyticsEnabled || consent !== 'accepted' || !currentPath() || !loaded) return false
  tag('event', name, {
    ...parameters, page_location: location.origin + currentPath(),
    language: document.documentElement.lang === 'ta-IN' ? 'ta-IN' : 'en-IN',
  })
  return true
}
export function trackItems(name, lines, extras = {}) {
  const items = lines.slice(0, 200).map(line => itemData(line, line.qty ?? 1)).filter(Boolean)
  if (!items.length) return
  const value = Math.round(items.reduce((sum, line) => sum + line.price * line.quantity, 0) * 100) / 100
  trackEvent(name, { items, currency: 'INR', value, ...extras })
}
export function trackOrder(name, receipt, method) {
  if (!receipt || !/^AKB-\d+$/.test(receipt.id)) return
  if (name === 'order_submitted' && submitted.has(receipt.id)) return
  const sent = trackEvent(name, {
    transaction_id: receipt.id, currency: 'INR', value: Number(receipt.total),
    shipping: Number(receipt.delivery_fee || 0), discount: Number(receipt.discount || 0),
    fulfillment: method === 'delivery' ? 'delivery' : 'pickup',
    item_quantity: receipt.lines.reduce((sum, item) => sum + item.qty, 0), ...campaign,
  })
  if (sent && name === 'order_submitted') submitted.add(receipt.id)
}
