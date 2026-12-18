import { defineStore } from 'pinia'
import { ref, reactive, computed, watch } from 'vue'
import { readCart, summarize } from '../utils/pricing.js'
import { useCatalog } from './catalog.js'

export const useCart = defineStore('cart', () => {
  const catalog = useCatalog()
  const drawer = ref(false),
    notice = ref(''),
    receipt = ref(null),
    draft = ref('')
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
    if (qty < 1) delete quantities.value[id]
    else quantities.value[id] = Math.min(99, qty)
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
  function clear() {
    quantities.value = {}
  }
  return { drawer, notice, notify, receipt, draft, quantities, order, customer, change, add, clear }
})
