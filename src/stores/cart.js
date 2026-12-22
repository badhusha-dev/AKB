import { trackItems } from '../services/analytics/index.js'
import { defineStore } from 'pinia'
import { ref, reactive, computed, watch } from 'vue'
import { readCart, summarize } from '../utils/pricing.js'
import { readPreference, savePreference, recordHistory, replacements } from '../utils/experience.js'
import { useCatalog } from './catalog.js'

export const useCart = defineStore('cart', () => {
  const catalog = useCatalog()
  const drawer = ref(false),
    notice = ref(''),
    receipt = ref(null),
    draft = ref(''),
    receiptMethod = ref('')
  const customer = reactive({
    name: '',
    phone: '',
    method: 'delivery',
    address: '',
    landmark: '',
    instructions: '',
    slot: '',
  })
  const quantities = ref({})
  try {
    quantities.value = readCart(localStorage.getItem('akb-cart'))
  } catch {}
  watch(
    quantities,
    (q) => {
      try {
        localStorage.setItem('akb-cart', JSON.stringify(q))
      } catch {
        notify('Cart saved for this visit only')
      }
    },
    { deep: true },
  )
  watch(
    () => catalog.info,
    (info) => {
      if (info && !info[customer.method]) customer.method = info.pickup ? 'pickup' : 'delivery'
    },
    { immediate: true },
  )
  const order = computed(() =>
    summarize(quantities.value, catalog.menu, catalog.info || {}, catalog.offers, customer.method),
  )
  let timer
  function notify(message) {
    clearTimeout(timer)
    notice.value = message
    timer = setTimeout(() => {
      notice.value = ''
    }, 3200)
  }
  function change(id, qty) {
    const before = quantities.value[id] || 0
    if (qty < 1) delete quantities.value[id]
    else quantities.value[id] = Math.min(99, qty)
    const delta = (quantities.value[id] || 0) - before
    const item = catalog.menu.find(item => item.id === id)
    if (item && delta) trackItems(delta > 0 ? 'add_to_cart' : 'remove_from_cart', [{ ...item, qty: Math.abs(delta) }])
  }
  function add(item, qty) {
    const n = (quantities.value[item.id] || 0) + qty
    if (n > 99 || item.sold_out) {
      notify(item.sold_out ? 'Sold out' : 'Maximum 99 of each item')
      return false
    }
    change(item.id, n)
    notify(qty + ' × ' + item.name + ' added to cart')
    return true
  }
  const rememberedName = ref(readPreference('name', ''))
  const recent = ref(readPreference('viewed', []))
  function remember(name) {
    rememberedName.value = name.trim().split(/\s+/)[0].slice(0, 40)
    savePreference('name', rememberedName.value)
  }
  function view(id) {
    recent.value = id ? recordHistory(id, recent.value) : []
    savePreference('viewed', recent.value)
  }
  function upgrade(combo) {
    const current = catalog.menu.find(item => item.id === combo.id)
    if (!current || current.sold_out || current.savings <= 0 || (quantities.value[current.id] || 0) >= 99) return false
    for (const part of replacements(current, quantities.value)) {
      if (part.replace) change(part.id, quantities.value[part.id] - part.replace)
    }
    change(current.id, (quantities.value[current.id] || 0) + 1)
    return true
  }
  function clear() {
    quantities.value = {}
  }
  return { drawer, notice, notify, receipt, draft, receiptMethod, quantities, order, customer, change, add, clear, recent, view, rememberedName, remember, upgrade }
})
