<script setup>
import { computed, ref } from 'vue'
import { useOrders } from '../../stores/orders.js'
import { useCatalog } from '../../stores/catalog.js'
import { useCart } from '../../stores/cart.js'
import { deliveryContactLink, useWhatsAppWeb } from '../../services/whatsapp.js'
import { download, ordersCSV } from '../../utils/export.js'
import { payments, when, datedRange, localTime, toUTC, money } from '../../utils/format.js'
import { pending, statusLabel, statusLabels, statusOptions } from '../../utils/orderStatus.js'
const orders = useOrders(),
  store = useCatalog(),
  cart = useCart()
orders.refreshTeam()
const assigned = (row) => orders.people.find(p => p.id === row.delivery_person_id)
const choices = computed(() => orders.people.filter(p => p.active || p.id === order.value.delivery_person_id))
const query = ref(''),
  from = ref(''),
  until = ref(''),
  status = ref(''),
  payment = ref(''),
  oldest = ref(false),
  archived = ref(false)
const selected = ref(''),
  draft = ref({}),
  error = ref(''),
  busy = ref(false)
const order = computed(() => orders.entries.find((o) => o.id === selected.value))
const contactLink = computed(() => {
  const row = order.value
  if (!row || orders.teamError || busy.value || row.delivery_person_id !== draft.value.delivery_person_id ||
      row.status !== draft.value.status) return ''
  return deliveryContactLink(row, assigned(row), store.info.name, useWhatsAppWeb())
})
const fmt = (n) => money(n, order.value.currency)
const available = computed(() => store.schedule[order.value.method].slots)
const list = computed(() =>
  orders.entries
    .filter((o) => {
      const date = localTime(o.created_at).slice(0, 10)
      return (
        o.archived === archived.value &&
        (!from.value || date >= from.value) &&
        (!until.value || date <= until.value) &&
        (!status.value || statusLabel(o) === status.value) &&
        (!payment.value || o.payment === payment.value) &&
        [o.name, o.phone, o.id].some((x) => x.toLowerCase().includes(query.value.trim().toLowerCase()))
      )
    })
    .sort((a, b) => (oldest.value ? 1 : -1) * (Date.parse(a.created_at) - Date.parse(b.created_at))),
)
function open(row) {
  selected.value = row.id
  draft.value = {
    ...(row.method === 'delivery' ? { delivery_person_id: row.delivery_person_id ?? null } : {}),
    status: row.status,
    payment: row.payment,
    scheduled_at: row.scheduled_at ? localTime(row.scheduled_at) : '',
  }
  original.value = { status: row.status, delivery_person_id: row.delivery_person_id }
  error.value = ''
  window.scrollTo(0, 0)
}
const original = ref({})
async function save(archive = false) {
  const row = order.value
  if (!archive && (original.value.status !== row.status || original.value.delivery_person_id !== row.delivery_person_id)) {
    open(row)
    error.value = 'The order changed. Review the latest details before saving.'
    return
  }
  if (archive && !confirm((row.archived ? 'Restore ' : 'Archive ') + row.id + '?')) return
  if (
    !archive &&
    draft.value.status !== row.status &&
    !confirm('Change ' + row.id + ' to ' + statusLabel({ ...row, status: draft.value.status }) + '?')
  )
    return
  busy.value = true
  error.value = ''
  try {
    const patch = archive
      ? { archived: !row.archived }
      : { ...draft.value, scheduled_at: toUTC(draft.value.scheduled_at) }
    await orders.save(row.id, patch, original.value)
    if (archive) selected.value = ''
    else if (order.value) open(order.value)
    cart.notify('Order updated')
  } catch (e) {
    error.value = e.message
  } finally {
    busy.value = false
  }
}
const print = () => window.print()
</script>
<template>
  <div v-if="order">
    <button class="btn" @click="selected = ''">← All orders</button>
    <article class="box receipt">
      <small>{{ store.info.name }} · {{ when(order.created_at) }} IST</small>
      <h2>{{ order.id }} · {{ order.name }}</h2>
      <p>+{{ order.phone }} · {{ order.method }} · {{ when(order.scheduled_at, order.scheduled_until) }}</p>
      <p v-if="order.address">{{ order.address }} {{ order.landmark }}</p>
      <p v-if="order.instructions">Instructions · {{ order.instructions }}</p>
      <p>{{ statusLabel(order) }} · {{ order.payment }}</p>
      <p v-if="order.status === pending" class="pending">
        Checkout submission only. Verify the WhatsApp message before confirming.
      </p>
      <p v-if="order.gift_id">
        {{
          order.gift_awarded
            ? 'Free product awarded'
            : order.status === pending
              ? 'Gift eligibility checked on confirmation'
              : 'No gift awarded'
        }}
      </p>
      <div v-for="item in order.order_items" :key="item.id" class="record">
        <div class="grow">
          {{ item.qty }} × {{ item.name }} · {{ fmt(item.unit_price) }} {{ item.gift ? '(Gift)' : '' }}
          <small v-if="item.contents">{{
            item.contents.map((x) => x.qty + ' × ' + x.name).join(' · ')
          }}</small>
        </div>
        <b>{{ fmt(item.subtotal) }}</b>
      </div>
      <p>
        Subtotal {{ fmt(order.subtotal) }} · Discount {{ fmt(order.discount) }} · Delivery
        {{ fmt(order.delivery_fee) }}
      </p>
      <h3>Total {{ fmt(order.total) }}</h3>
    </article>
    <form class="box" @submit.prevent="save()">
      <div class="form-grid">
        <label
          >Order status<select v-model="draft.status" :disabled="busy || statusOptions(order).length === 1">
            <option v-for="s in statusOptions(order)" :key="s" :value="s">
              {{ statusLabel({ status: s, method: order.method }) }}
            </option>
          </select></label
        >
        <label
          >Payment status<select v-model="draft.payment">
            <option v-for="p in payments" :key="p">{{ p }}</option>
          </select></label
        >
        <label
          >Preferred time range (IST)<select v-model="draft.scheduled_at">
            <option value="">As soon as possible</option>
            <option
              v-if="order.scheduled_at && !available.includes(localTime(order.scheduled_at))"
              :value="localTime(order.scheduled_at)"
            >
              {{ when(order.scheduled_at, order.scheduled_until) }}
            </option>
            <option v-for="slot in available" :key="slot" :value="slot">{{ datedRange(slot, store.schedule[order.method].ends[slot]) }}</option>
          </select></label
        >
        <label v-if="order.method === 'delivery'">Delivery person
          <select v-model="draft.delivery_person_id" :disabled="busy || !!orders.teamError">
            <option :value="null">Unassigned</option>
            <option v-for="p in choices" :key="p.id" :value="p.id">
              {{ p.name }} · +{{ p.phone }}{{ p.active ? '' : ' (inactive)' }}
            </option>
          </select>
        </label>
      </div>
      <template v-if="order.method === 'delivery'">
        <p v-if="orders.teamError" class="error">{{ orders.teamError }}</p>
        <RouterLink v-else-if="!orders.people.some(p => p.active)" class="pending" to="/admin/settings">
          Manage delivery team in Website Settings
        </RouterLink>
        <a v-if="assigned(order)" class="btn" :href="'tel:+' + assigned(order).phone">Call {{ assigned(order).name }}</a>
        <p v-if="draft.delivery_person_id && (draft.delivery_person_id !== order.delivery_person_id || draft.status !== order.status)">
          Save changes before sharing the delivery contact.
        </p>
      </template>
      <p class="error" v-if="error">{{ error }}</p>
      <div class="actions">
        <button :disabled="busy" class="btn primary">Save changes</button>
        <a class="btn" target="_blank" rel="noopener noreferrer" :href="contactLink || 'https://wa.me/' + order.phone"
          >{{ contactLink ? 'WhatsApp delivery contact to customer' : 'WhatsApp' }}</a
        >
        <button class="btn" type="button" @click="print">Print receipt</button>
        <button class="btn" type="button" @click="download(order.id + '.json', order)">Download</button>
        <button type="button" class="btn" :disabled="busy" @click="save(true)">
          {{ order.archived ? 'Restore' : 'Archive' }}
        </button>
      </div>
    </form>
  </div>
  <section v-else>
    <div class="row-heading">
      <h2>All orders</h2>
      <button
        class="btn primary"
        :disabled="orders.loading || !!orders.error"
        @click="download('orders.csv', ordersCSV(orders.entries), true)"
      >
        Export all CSV
      </button>
    </div>
    <div class="actions">
      <input type="search" v-model="query" placeholder="Name, phone or order ID" aria-label="Search orders" />
      <select v-model="status" aria-label="Order status">
        <option value="">Any status</option>
        <option v-for="s in statusLabels" :key="s">{{ s }}</option>
      </select>
      <select v-model="payment" aria-label="Payment">
        <option value="">Any payment</option>
        <option v-for="p in payments" :key="p">{{ p }}</option>
      </select>
      <label>From<input type="date" v-model="from" /></label
      ><label>Through<input type="date" v-model="until" /></label>
      <select v-model="oldest" aria-label="Sort">
        <option :value="false">Latest first</option>
        <option :value="true">Oldest first</option>
      </select>
      <label class="toggle"><input type="checkbox" v-model="archived" />Archived</label>
    </div>
    <p v-if="orders.loading">Loading orders…</p>
    <p v-else-if="!list.length">No matching orders.</p>
    <button class="box order-card" v-for="row in list" :key="row.id" @click="open(row)">
      <div>
        <b>{{ row.id }} · {{ row.name }}</b
        ><small>{{ row.phone }} · {{ when(row.created_at) }}</small>
      </div>
      <div>
        {{ row.method }} · {{ when(row.scheduled_at, row.scheduled_until)
        }}<small>{{ row.order_items.map((i) => i.qty + ' × ' + i.name).join(', ') }}</small>
      </div>
      <div :class="{ pending: row.status === pending }">
        {{ statusLabel(row) }}<small>{{ row.payment }} · {{ money(row.total, row.currency) }}</small>
        <small v-if="row.method === 'delivery'">Delivery · {{ assigned(row)?.name || (row.delivery_person_id ? 'Assigned' : 'Unassigned') }}</small>
      </div>
    </button>
  </section>
</template>
