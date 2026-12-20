import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { supabase } from '../services/supabase.js'
import { settings } from '../services/settings.js'
import { categories } from '../services/categories.js'
import { products } from '../services/products.js'
import { combos } from '../services/combos.js'
import { hours, bookings, exceptions, availability } from '../services/hours.js'
import { promotions } from '../services/promotions.js'
import { catalog } from '../utils/pricing.js'
import { money } from '../utils/format.js'

export const resources = { settings, categories, products, combos, hours, bookings, exceptions, promotions }
export const useCatalog = defineStore('catalog', () => {
  const data = ref(null),
    initialSettings = ref(null),
    error = ref(''),
    busy = ref(false),
    now = ref(Date.now())
  const info = computed(() => data.value?.settings[0] || initialSettings.value)
  const fmt = (amount) => money(amount, info.value?.currency)
  const menu = computed(() =>
    data.value ? catalog(data.value.categories, data.value.products, data.value.combos) : [],
  )
  const schedule = computed(() => data.value?.availability)
  const offers = computed(
    () =>
      data.value?.promotions.filter(
        (o) =>
          o.active &&
          Date.parse(o.starts) <= now.value &&
          Date.parse(o.ends) > now.value &&
          (!o.max_uses || o.used < o.max_uses) &&
          (o.kind !== 'gift' || menu.value.some((p) => p.id === o.product_id && !p.sold_out)),
      ) || [],
  )
  const status = computed(() => {
    const a = schedule.value
    if (!a || a.paused) return 'Orders Temporarily Unavailable'
    if (a.delivery.now || a.pickup.now) return 'Open Now'
    return a.delivery.slots.length || a.pickup.slots.length ? 'Pre-Booking Available' : 'Currently Closed'
  })
  const rankings = ref([])
  let rankingsUpdated = 0
  let version = 0
  let inFlight
  function load({ fresh = false } = {}) {
    if (inFlight && !fresh) return inFlight
    const request = refresh()
    inFlight = request
    request.finally(() => { if (inFlight === request) inFlight = null })
    return request
  }
  async function refresh() {
    if (!supabase) return false
    const id = ++version
    busy.value = true
    try {
      const shop = settings.list().then(rows => {
        if (id === version && rows.length && !data.value) initialSettings.value = rows[0]
        return rows
      })
      const [pairs, liveSchedule, shopRows] = await Promise.all([
        Promise.all(Object.entries(resources).filter(([key]) => key !== 'settings')
          .map(async ([key, resource]) => [key, await resource.list()])),
        availability(),
        shop,
      ])
      const incoming = { ...Object.fromEntries(pairs), settings: shopRows, availability: liveSchedule }
      if (id !== version) return false
      if (!incoming.settings.length || !incoming.bookings.length)
        throw Error('Restaurant settings are missing.')
      incoming.categories.sort((a, b) => a.position - b.position)
      data.value = incoming
      if (Date.now() - rankingsUpdated > 60000) {
        rankingsUpdated = Date.now()
        supabase.rpc('best_sellers').then(({ data: rows }) => { if (rows) rankings.value = rows })
      }
      now.value = Date.now()
      error.value = ''
      return true
    } catch (e) {
      if (id === version) error.value = e.message
      return false
    } finally {
      if (id === version) busy.value = false
    }
  }
  function listen() {
    let timer
    function update(fresh = false) {
      clearTimeout(timer)
      timer = setTimeout(() => load({ fresh: fresh === true }), 280)
    }
    const stream = supabase
      .channel('menu-updates')
      .on('postgres_changes', { schema: 'public', table: 'catalog_version', event: 'UPDATE' }, () => update(true))
      .subscribe()
    const tick = setInterval(() => {
      const old = now.value
      now.value = Date.now()
      if (document.hidden || !data.value) return
      if (data.value.promotions.some((o) => Date.parse(o.starts) > old && Date.parse(o.starts) <= now.value))
        update()
    }, 1000)
    const poll = setInterval(() => {
      if (!document.hidden && !busy.value) load()
    }, 60000)
    window.addEventListener('focus', update)
    return () => {
      clearInterval(poll)
      clearInterval(tick)
      clearTimeout(timer)
      window.removeEventListener('focus', update)
      supabase.removeChannel(stream)
    }
  }
  return { rankings, data, info, menu, offers, status, schedule, fmt, busy, refresh: load, listen, error, now }
})
