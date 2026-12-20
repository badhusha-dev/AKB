<script setup>
import { computed, ref } from 'vue'
import { Plus, Pencil, Trash2, Archive } from 'lucide-vue-next'
import { useCatalog, resources } from '../../stores/catalog.js'
import { useCart } from '../../stores/cart.js'
import { useOrders } from '../../stores/orders.js'
import { team } from '../../services/orders.js'
import { localTime, toUTC, phone, weekdays, when, clock } from '../../utils/format.js'
import Field from '../../components/Field.vue'
import { fields, labels } from './fields.js'

const props = defineProps({ section: String })
const orders = useOrders()
if (props.section === 'settings') orders.refreshTeam()
const editors = { ...resources, delivery_people: team }
const canArchive = (t) => ['products', 'combos', 'delivery_people'].includes(t)
const store = useCatalog(),
  cart = useCart()
const sections =
  props.section === 'schedule'
    ? ['hours', 'exceptions']
    : props.section === 'settings' ? ['settings', 'delivery_people']
    : [props.section === 'offers' ? 'promotions' : props.section]
const type = ref(''),
  form = ref(null),
  recipe = ref({}),
  query = ref(''),
  filter = ref(''),
  category = ref('')
const busy = ref(false),
  uploads = ref(0),
  error = ref('')
const total = computed(() =>
  store.data.products.reduce((sum, p) => sum + (p.sale_price ?? p.price) * (recipe.value[p.id] || 0), 0),
)
const visibleFields = computed(() =>
  fields[type.value]?.filter(
    ([k]) =>
      type.value !== 'promotions' ||
      (k === 'amount' ? form.value.kind !== 'gift' : k === 'product_id' ? form.value.kind === 'gift' : true),
  ),
)
const editable = (t) => !['hours', 'bookings', 'settings'].includes(t)
function name(t, item) {
  return t === 'hours'
    ? weekdays[item.id]
    : t === 'bookings'
      ? 'Booking rules'
      : item.name || item.title || [item.day, item.label].join(' ')
}
function list(t) {
  return (t === 'delivery_people' ? orders.people : store.data[t])
    .filter(
      (row) =>
        name(t, row).toLowerCase().includes(query.value.toLowerCase()) &&
        (!filter.value ||
          (filter.value === 'disabled'
            ? !row.active
            : filter.value === 'active'
              ? row.active
              : row[filter.value])) &&
        (!category.value || row.category_id === category.value),
    )
    .sort((a, b) => (t === 'exceptions' ? a.day.localeCompare(b.day) : (a.position ?? 0) - (b.position ?? 0)))
}
function summary(t, row) {
  if (t === 'delivery_people') return '+' + row.phone
  if (t === 'hours' || t === 'exceptions')
    return row.working
      ? clock(row.opens) + ' – ' + clock(row.closes) + (row.closes <= row.opens ? ' (+1 day)' : '')
      : 'Closed'
  if (t === 'bookings')
    return row.mode + ' · ' + row.interval_minutes + ' minute slots · ' + row.days_ahead + ' days ahead'
  if (t === 'settings')
    return row.address + ' · WhatsApp +' + row.whatsapp +
      (row.secondary ? ' · Secondary mobile +' + row.secondary : ' · Secondary mobile not set')
  if (t === 'promotions')
    return (
      (row.starts ? when(row.starts) + ' – ' + when(row.ends) : 'Dates not set') + ' · ' + row.used + ' used'
    )
  if (row.price)
    return (
      store.fmt(row.sale_price ?? row.price) +
      (row.sold_out ? ' · Sold out' : '') +
      (row.featured ? ' · Featured' : '')
    )
  return 'Position ' + row.position
}
function edit(t, row = {}) {
  type.value = t
  error.value = ''
  recipe.value = Object.fromEntries((row.combo_items || []).map((i) => [i.product_id, i.qty]))
  const values = { id: row.id }
  for (const [key, , kind, def] of fields[t]) {
    const value = row[key] ?? def ?? ''
    values[key] =
      kind === 'datetime' && value
        ? localTime(value)
        : kind === 'times'
          ? value.map((x) => x.slice(0, 5))
          : value
  }
  form.value = values
  window.scrollTo(0, 0)
}
async function perform(operation) {
  error.value = ''
  busy.value = true
  try {
    await operation()
    form.value = null
    await store.refresh({ fresh: true })
    if (props.section === 'settings') await orders.refreshTeam()
    cart.notify('Changes saved')
  } catch (e) {
    error.value = e.message
  } finally {
    busy.value = false
  }
}
function save() {
  perform(async () => {
    const t = type.value
    const record = { ...form.value }
    for (const [key, , kind] of fields[t]) {
      if (kind === 'datetime') record[key] = toUTC(record[key])
      if (kind === 'tel' || kind === 'optionalTel') {
        if (record[key]) record[key] = phone(record[key])
        if (record[key] && !/^[1-9]\d{9,14}$/.test(record[key]))
          throw Error('Enter a valid phone number with country code.')
      }
      if (
        record[key] === '' &&
        (kind?.startsWith('optional') || ['url', 'datetime', 'product', 'image'].includes(kind))
      )
        record[key] = null
      if (typeof record[key] === 'string') record[key] = record[key].trim()
    }
    if (t === 'settings') {
      const sections = record.homepage_order.split(',').map(key => key.trim()).filter(Boolean)
      if (sections.some(key => !['best', 'recommended', 'menu', 'combos', 'recent', 'gallery', 'contact'].includes(key)))
        throw Error('Use only the listed homepage section names.')
      record.homepage_order = [...new Set(sections)].join(',')
      record.ranking_days = Number(record.ranking_days)
      if (!Number.isInteger(record.ranking_days) || record.ranking_days < 1 || record.ranking_days > 365)
        throw Error('Enter a ranking period from 1 to 365 days.')
      if (record.secondary === record.phone) throw Error('Use a different secondary number or leave it blank.')
      record.currency = record.currency.toUpperCase()
      if (!Intl.supportedValuesOf('currency').includes(record.currency))
        throw Error('Choose a valid currency code.')
    }
    if (t === 'promotions') {
      if (record.kind !== 'gift') record.product_id = null
      if (record.active && (!record.starts || !record.ends || record.ends <= record.starts))
        throw Error('Set a valid start and expiry before enabling.')
    }
    if (t === 'combos')
      record.combo_items = Object.entries(recipe.value)
        .filter(([, qty]) => qty > 0)
        .map(([product_id, qty]) => ({ product_id, qty }))
    if (t === 'delivery_people') {
      if (!record.name || record.name.length > 80 || !record.phone) throw Error('Enter a name and valid mobile number.')
      if (orders.people.some(p => p.id !== record.id && p.phone === record.phone))
        throw Error('This mobile number is already on the delivery team.')
    }
    await editors[t].save(record)
  })
}
function remove(t, row) {
  const archive = canArchive(t)
  if (!confirm((archive ? 'Archive ' : 'Delete ') + name(t, row) + '?')) return
  perform(() => (archive ? editors[t].save({ ...row, active: false }) : editors[t].remove(row.id)))
}
function cancel() {
  form.value = null
  error.value = ''
}
</script>
<template>
  <div>
    <div v-if="!form && ['products', 'combos', 'categories', 'offers'].includes(section)" class="actions">
      <input v-model="query" type="search" aria-label="Search records" placeholder="Search by name" />
      <select v-model="filter" aria-label="Filter records">
        <option value="">All states</option>
        <option value="active">Enabled</option>
        <option value="disabled">Disabled</option>
        <template v-if="['products', 'combos'].includes(section)"
          ><option value="sold_out">Sold out</option>
          <option value="featured">Featured</option></template
        >
      </select>
      <select v-if="section === 'products'" v-model="category" aria-label="Filter category">
        <option value="">All categories</option>
        <option v-for="c in store.data.categories" :key="c.id" :value="c.id">{{ c.name }}</option>
      </select>
    </div>
    <p v-if="error && !form" class="error" role="alert">{{ error }}</p>
    <form v-if="form" class="box" @submit.prevent="save">
      <h2>
        {{ form.id == null ? 'Add' : 'Edit' }} · {{ type === 'hours' ? weekdays[form.id] : labels[type] }}
      </h2>
      <p v-if="['hours', 'exceptions', 'bookings'].includes(type)">
        All times are IST. Closing at or before opening means the shift runs into the next day.
      </p>
      <p v-if="type === 'settings'">Homepage sections use comma-separated names. Omit any section to hide it. Available sections are best, recommended, menu, combos, recent, gallery and contact.</p>
      <div class="form-grid">
        <Field
          v-for="field in visibleFields"
          :key="field[0]"
          :field="field"
          v-model="form[field[0]]"
          @upload="uploads += $event"
        />
      </div>
      <fieldset v-if="type === 'combos'">
        <legend>Included products · set quantity to zero to remove</legend>
        <div v-for="p in store.data.products" :key="p.id" class="recipe">
          <label :for="'part-' + p.id"
            >{{ p.name }} · {{ store.fmt(p.sale_price ?? p.price) }}
            {{ !p.active ? '(disabled)' : '' }}</label
          >
          <input
            :id="'part-' + p.id"
            type="number"
            min="0"
            max="99"
            placeholder="0"
            v-model.number="recipe[p.id]"
          />
        </div>
        <p>
          Original {{ store.fmt(total) }} · Savings
          {{ store.fmt(Math.max(0, total - (form.sale_price || form.price))) }}
        </p>
      </fieldset>
      <p class="error" v-if="error" role="alert">{{ error }}</p>
      <div class="actions">
        <button type="submit" class="btn primary" :disabled="busy || uploads > 0">
          {{ busy ? 'Saving…' : 'Save changes' }}
        </button>
        <button type="button" class="btn" :disabled="busy || uploads > 0" @click="cancel">Cancel</button>
      </div>
    </form>
    <template v-else>
      <section v-for="t in sections" :key="t" class="box">
        <div class="row-heading">
          <h2>{{ labels[t] }}</h2>
          <button v-if="editable(t)" class="btn primary" @click="edit(t)"><Plus :size="16" />Add</button>
        </div>
        <p v-if="t === 'hours'">Asia/Kolkata · Overnight shifts close the next morning.</p>
        <p v-if="t === 'exceptions'">Set a holiday or replace weekly hours for one date.</p>
        <p v-if="t === 'delivery_people'">Only admins can see this list. Assign a team member in All Orders.</p>
        <p v-if="t === 'delivery_people' && orders.teamError" class="error">{{ orders.teamError }}</p>
        <p v-else-if="!list(t).length">{{ t === 'delivery_people' ? 'Add your first delivery person.' : 'No matching entries.' }}</p>
        <div class="record" v-for="item in list(t)" :key="item.id">
          <img v-if="item.image || item.logo" :src="item.image || item.logo" alt="" loading="lazy" />
          <div class="grow">
            <b>{{ name(t, item) }}</b><small>{{ summary(t, item) }}</small>
          </div>
          <span v-if="'active' in item" class="chip" :class="{ live: item.active }">{{
            item.active ? 'Enabled' : 'Disabled'
          }}</span>
          <button class="icon-btn" :aria-label="'Edit ' + name(t, item)" @click="edit(t, item)">
            <Pencil :size="17" />
          </button>
          <button
            v-if="editable(t) && (!canArchive(t) || item.active)"
            class="icon-btn"
            :disabled="busy"
            :aria-label="(canArchive(t) ? 'Archive ' : 'Delete ') + name(t, item)"
            @click="remove(t, item)"
          >
            <component :is="canArchive(t) ? Archive : Trash2" :size="17" />
          </button>
        </div>
      </section>
    </template>
  </div>
</template>
