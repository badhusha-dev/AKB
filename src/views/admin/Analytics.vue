<script setup>
import { computed, ref } from 'vue'
import { useOrders } from '../../stores/orders.js'
import { localTime, money } from '../../utils/format.js'
import SalesChart from '../../components/SalesChart.vue'
import { supabase } from '../../services/supabase.js'
const orders = useOrders()
const from = ref(localTime(Date.now() - 6 * 86400000).slice(0,10))
const through = ref(localTime().slice(0,10))
const source = ref('instagram')
const medium = ref('social')
const campaign = ref('')
const report = ref(null)
const reportError = ref('')
const reportBusy = ref(false)
async function loadReport() {
  reportBusy.value = true
  reportError.value = ''
  report.value = null
  try {
    const { data, error } = await supabase.functions.invoke('ga4-report', {
      body: { from: from.value, through: through.value },
    })
    if (error || !data?.configured) throw Error('GA4 reports are unavailable here. Open Google Analytics for reports.')
    report.value = data
  } catch (error) {
    reportError.value = error.message
  } finally {
    reportBusy.value = false
  }
}
const valid = value => /^[a-z][a-z0-9_-]{0,39}$/i.test(value) && !/\d{5}/.test(value)
const campaignLink = computed(() => {
  if (![source.value, medium.value, campaign.value].every(valid)) return ''
  const query = new URLSearchParams({ utm_source: source.value, utm_medium: medium.value, utm_campaign: campaign.value })
  return 'https://akb-shawarma-spot.netlify.app/?' + query
})
const metrics = computed(() => {
  const rows = orders.entries.filter(order => {
    const day = localTime(order.created_at).slice(0,10)
    return day >= from.value && day <= through.value
  })
  const totals = { Submitted: rows.length, Completed: 0, Cancelled: 0, 'Paid revenue': 0, 'Average paid order': 0 }
  const revenue = {}
  let paid = 0
  for (const order of rows) {
    if (order.status === 'Cancelled') totals.Cancelled++
    if (order.status !== 'Completed') continue
    totals.Completed++
    if (order.payment !== 'Paid' || order.currency !== 'INR') continue
    paid++
    totals['Paid revenue'] += Number(order.total)
    const day = localTime(order.created_at).slice(0,10)
    revenue[day] = (revenue[day] || 0) + Number(order.total)
  }
  totals['Average paid order'] = paid ? totals['Paid revenue'] / paid : 0
  return { totals, revenue: Object.fromEntries(Object.entries(revenue).sort()) }
})
</script>
<template>
  <section>
    <h2>Analytics</h2>
    <p>Supabase order metrics use the date the order was submitted in India. Revenue includes completed, paid INR orders.</p>
    <div class="actions">
      <label>From<input v-model="from" type="date" /></label>
      <label>Through<input v-model="through" type="date" :min="from" /></label>
    </div>
    <p v-if="orders.loading">Loading orders…</p>
    <p v-else-if="orders.error" class="error">{{ orders.error }}</p>
    <template v-else>
      <div class="metrics">
        <div v-for="(value, label) in metrics.totals" :key="label" class="box">
          <small>{{ label }}</small><b>{{ /revenue|Average/.test(label) ? money(value) : value }}</b>
        </div>
      </div>
      <SalesChart v-if="Object.keys(metrics.revenue).length" :data="metrics.revenue" title="Paid revenue by order date" />
    </template>
    <div class="box">
      <h3>Website analytics</h3>
      <p>Use Google Analytics for traffic, engagement, attribution and conversion reports.</p>
      <div class="actions">
      <a class="btn" href="https://analytics.google.com/" target="_blank" rel="noopener noreferrer">Open Google Analytics</a>
      <button class="btn" @click="loadReport" :disabled="reportBusy">{{ reportBusy ? 'Loading…' : 'Load GA4 summary' }}</button>
      </div>
      <p v-if="reportError" role="status">{{ reportError }}</p>
      <template v-if="report">
        <small>Last refreshed {{ localTime(report.refreshedAt) }} IST</small>
        <dl v-if="report.data.rows?.length">
          <template v-for="(metric, index) in report.data.metricHeaders" :key="metric.name">
            <dt>{{ metric.name }}</dt><dd>{{ report.data.rows[0].metricValues[index].value }}</dd>
          </template>
        </dl>
        <p v-else>No GA4 observations in this range.</p>
      </template>
    </div>
    <div class="box">
      <h3>Campaign link generator</h3>
      <p>Use short campaign labels. Keep names, emails and phone numbers out of these fields.</p>
      <div class="form-grid">
        <label>Source<input v-model="source" maxlength="40" /></label>
        <label>Medium<input v-model="medium" maxlength="40" /></label>
        <label>Campaign<input v-model="campaign" maxlength="40" /></label>
      </div>
      <label v-if="campaignLink">Campaign URL<input :value="campaignLink" readonly @focus="$event.target.select()" /></label>
    </div>
  </section>
</template>
