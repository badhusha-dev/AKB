import { defineStore } from 'pinia'
import { ref } from 'vue'
import { supabase } from '../services/supabase.js'
import { listOrders, amend } from '../services/orders.js'
import { useCart } from './cart.js'

export const useOrders = defineStore('orders', () => {
  const entries = ref([]),
    error = ref(''),
    loading = ref(true),
    live = ref(false)
  const cart = useCart()
  let generation = 0
  async function refresh() {
    const id = ++generation
    try {
      const list = await listOrders()
      if (id === generation) {
        entries.value = list
        error.value = ''
      }
    } catch (e) {
      if (id === generation) error.value = e.message
    } finally {
      loading.value = false
    }
  }
  async function save(id, patch) {
    await amend(id, patch)
    await refresh()
  }
  function subscribe() {
    loading.value = true
    refresh()
    const channel = supabase
      .channel('admin-orders')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, (change) => {
        if (change.eventType === 'INSERT')
          cart.notify('New submission ' + change.new.id + ' · Awaiting WhatsApp')
        refresh()
      })
      .subscribe((state) => {
        live.value = state === 'SUBSCRIBED'
        if (live.value) refresh()
      })
    const poll = setInterval(() => {
      if (!document.hidden && !live.value) refresh()
    }, 30000)
    window.addEventListener('focus', refresh)
    return () => {
      generation++
      entries.value = []
      clearInterval(poll)
      window.removeEventListener('focus', refresh)
      supabase.removeChannel(channel)
    }
  }
  return { entries, error, loading, live, refresh, subscribe, save }
})
