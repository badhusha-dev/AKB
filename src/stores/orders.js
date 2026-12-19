import { defineStore } from 'pinia'
import { ref } from 'vue'
import { supabase } from '../services/supabase.js'
import { listOrders, amend, team } from '../services/orders.js'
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
  const people = ref([])
  const teamError = ref('')
  async function refreshTeam() {
    try {
      people.value = (await team.list()).sort((a, b) => a.name.localeCompare(b.name))
      teamError.value = ''
    } catch (e) {
      teamError.value = e.message
    }
  }
  async function save(id, patch, expected) {
    const updated = await amend(id, patch, expected)
    await refresh()
    if (!updated) throw Error('The order changed. Reopen it to review the latest details.')
  }
  function subscribe() {
    loading.value = true
    refresh()
    const channel = supabase
      .channel('admin-orders')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, (change) => {
        if (change.eventType === 'INSERT')
          cart.notify('New order ' + change.new.id + ' · Pending')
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
      people.value = []
      clearInterval(poll)
      window.removeEventListener('focus', refresh)
      supabase.removeChannel(channel)
    }
  }
  return { entries, error, loading, live, refresh, subscribe, save, people, teamError, refreshTeam }
})
