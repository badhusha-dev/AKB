<script setup>
import { computed } from 'vue'
import { useOrders } from '../../stores/orders.js'
import { useCatalog } from '../../stores/catalog.js'
import { localTime, statuses } from '../../utils/format.js'
import SalesChart from '../../components/SalesChart.vue'
const store = useCatalog(),
  orders = useOrders()
const stats = computed(() => {
  const today = localTime(store.now).slice(0, 10)
  const totals = Object.fromEntries(statuses.map((s) => [s, 0]))
  const sales = { daily: {}, weekly: {}, monthly: {} },
    products = new Map(),
    combos = new Map()
  let revenue = 0,
    daily = 0,
    count = 0
  for (const order of orders.entries) {
    totals[order.status]++
    const date = localTime(order.created_at).slice(0, 10)
    if (date === today) count++
    if (order.status !== 'Completed') continue
    if (order.currency === store.info.currency) {
      revenue += order.total
      if (date === today) daily += order.total
      const monday = new Date(date)
      monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7))
      for (const [period, key] of [
        ['daily', date],
        ['weekly', monday.toISOString().slice(0, 10)],
        ['monthly', date.slice(0, 7)],
      ]) {
        const group = sales[period]
        group[key] = (group[key] || 0) + order.total
      }
    }
    for (const line of order.order_items) {
      if (line.gift) continue
      const target = line.combo_id ? combos : products
      target.set(line.name, (target.get(line.name) || 0) + line.qty)
    }
  }
  const top = (map) => Object.fromEntries([...map].sort((a, b) => b[1] - a[1]).slice(0, 6))
  const slice = (group) => Object.fromEntries(Object.entries(group).sort().slice(-12))
  return {
    totals,
    products: top(products),
    combos: top(combos),
    sales: Object.entries(sales).map(([k, v]) => [k, slice(v)]),
    metrics: {
      "Today's orders": count,
      'Total orders': orders.entries.length,
      'Pending WhatsApp': totals[statuses[0]],
      Confirmed: totals.Confirmed,
      Preparing: totals.Preparing,
      Completed: totals.Completed,
      Cancelled: totals.Cancelled,
      "Today's revenue": store.fmt(daily),
      'Total revenue': store.fmt(revenue),
      'Active products': store.menu.filter((i) => !i.parts).length,
      'Active combos': store.menu.filter((i) => i.parts).length,
    },
  }
})
</script>
<template>
  <section>
    <h2>Restaurant overview</h2>
    <p>Revenue includes completed orders in {{ store.info.currency }}, grouped by order date in India.</p>
    <p v-if="orders.loading">Loading orders…</p>
    <template v-else-if="!orders.error">
      <div class="metrics">
        <div v-for="(value, label) in stats.metrics" :key="label" class="box">
          <small>{{ label }}</small><b>{{ value }}</b>
        </div>
      </div>
      <div v-if="orders.entries.length" class="charts">
        <SalesChart type="doughnut" :data="stats.totals" title="Order statuses" />
        <template v-if="stats.totals.Completed">
          <SalesChart
            v-for="[period, values] in stats.sales"
            :key="period"
            :data="values"
            :title="period + ' sales'"
          />
          <SalesChart
            v-if="Object.keys(stats.products).length"
            :data="stats.products"
            title="Best-selling products"
          />
          <SalesChart
            v-if="Object.keys(stats.combos).length"
            :data="stats.combos"
            title="Best-selling combos"
          />
        </template>
        <p v-else class="box">Complete an order to see sales and best-selling items.</p>
      </div>
      <p class="box" v-else>Sales and popularity charts will appear after the first submission.</p>
    </template>
  </section>
</template>
