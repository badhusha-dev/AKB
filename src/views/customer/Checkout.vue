<script setup>
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Store, Bike } from 'lucide-vue-next'
import { useCart } from '../../stores/cart.js'
import { useCatalog } from '../../stores/catalog.js'
import { checkoutData, validate } from '../../utils/pricing.js'
import { bookingDay, timeRange } from '../../utils/format.js'
import { submit } from '../../services/orders.js'
import { whatsapp } from '../../services/whatsapp.js'
import Icon from '../../components/Icon.vue'
import Totals from '../../components/Totals.vue'
import Cart from '../../components/Cart.vue'

const cart = useCart(),
  store = useCatalog(),
  router = useRouter(),
  c = cart.customer
const busy = ref(false),
  error = ref('')
const schedule = computed(() => store.schedule[c.method])
const ranges = computed(() => schedule.value.slots.map((start) => ({
  start,
  label: bookingDay(start, store.now) + ' · ' + timeRange(start, schedule.value.ends[start]),
})))
watch(
  () => c.method,
  () => {
    c.slot = ''
    error.value = ''
  },
)
const body = () => ({
  ...checkoutData(cart.order, c, store.info.currency),
  slotEnd: schedule.value.ends[c.slot] || null,
})

// Reuse a key across transient failures without persisting personal details.
let pending
async function keyFor(payload) {
  const bytes = new TextEncoder().encode(JSON.stringify(payload))
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))).join('.')
  try {
    pending ||= JSON.parse(sessionStorage.getItem('akb-attempt'))
  } catch {}
  if (pending?.hash !== hash) pending = { hash, key: crypto.randomUUID() }
  try {
    sessionStorage.setItem('akb-attempt', JSON.stringify(pending))
  } catch {}
  return pending.key
}
async function place() {
  if (busy.value) return
  const payload = body()
  error.value = validate(payload, schedule.value)
  if (error.value) return
  busy.value = true
  // Reserve the browser tab during the user gesture so mobile browsers can
  // open the deep link after the database transaction finishes.
  const tab = window.open('about:blank', '_blank')
  if (tab) tab.opener = null
  try {
    if (!(await store.refresh())) throw Error('Could not verify current prices. Please retry.')
    if (JSON.stringify(payload) !== JSON.stringify(body()) || cart.order.minimum || cart.order.unavailable)
      throw Error('The menu changed. Review the updated total and items.')
    const issue = validate(payload, schedule.value)
    if (issue) throw Error(issue)
    const receipt = await submit({ ...payload, key: await keyFor(payload) })
    cart.receipt = receipt
    cart.draft = whatsapp(receipt, payload, {
      desktop: !/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) && !matchMedia('(pointer: coarse)').matches,
      freeAbove: store.info.free_above,
    })
    cart.clear()
    pending = null
    try {
      sessionStorage.removeItem('akb-attempt')
    } catch {}
    await router.replace('/order-success')
    if (tab && !tab.closed) tab.location.replace(cart.draft)
  } catch (e) {
    tab?.close()
    error.value = e.message || 'Unable to submit. Please retry.'
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <Cart v-if="!cart.order.count" />
  <section v-else class="order-page checkout-page">
    <h2>Check<em>out</em></h2>
    <form class="checkout" @submit.prevent="place" @input="error = ''">
      <div class="summary">
        <div class="flex items-center justify-between">
          <h3>Order summary</h3>
          <RouterLink to="/cart" class="text-amber-400">Edit cart</RouterLink>
        </div>
        <p v-for="row in cart.order.lines" :key="row.id" class="flex justify-between gap-2">
          <span>{{ row.qty }} × {{ row.name }} · {{ store.fmt(row.price) }}</span
          ><b>{{ store.fmt(row.subtotal) }}</b>
        </p>
        <Totals />
      </div>
      <fieldset :disabled="busy" class="fields">
        <label>Full name<input v-model="c.name" autocomplete="name" required maxlength="80" /></label>
        <label
          >Mobile number<input v-model="c.phone" type="tel" autocomplete="tel" required maxlength="18"
        /></label>
        <div class="order-types grid grid-cols-2 gap-2">
          <label v-for="method in ['delivery', 'pickup']" :key="method" v-show="store.info[method]">
            <input v-model="c.method" type="radio" name="method" :value="method" class="sr-only" />
            <component :is="method === 'delivery' ? Bike : Store" :size="18" />{{
              method === 'delivery' ? 'Door Delivery' : 'Self Pickup'
            }}
          </label>
        </div>
        <template v-if="c.method === 'delivery'">
          <label
            >Delivery address<textarea
              v-model="c.address"
              rows="2"
              required
              maxlength="400"
              autocomplete="street-address"
            ></textarea>
          </label>
          <label>Landmark (optional)<input v-model="c.landmark" maxlength="150" /></label>
        </template>
        <p v-else>Pick up at {{ store.info.address }}</p>
        <p v-if="!schedule.now && !ranges.length" class="error">
          No {{ c.method }} times available. {{ store.status }}.
        </p>
        <div v-else class="time-choice">
          <label>Preferred time range (IST)
            <select v-model="c.slot" :required="!schedule.now">
              <option value="" :disabled="!schedule.now">
                {{ schedule.now ? 'As soon as possible' : 'Choose a time range' }}
              </option>
              <option v-if="c.slot && !schedule.ends[c.slot]" :value="c.slot" disabled>
                Unavailable · Choose another range
              </option>
              <option v-for="range in ranges" :key="range.start" :value="range.start">
                {{ range.label }}
              </option>
            </select>
          </label>
        </div>
        <label
          >Special instructions (optional)<textarea
            v-model="c.instructions"
            rows="2"
            maxlength="300"
          ></textarea>
        </label>
      </fieldset>
      <p class="fine-print">
        Your contact and order details are saved by the restaurant to fulfil your order. Send the prefilled
        WhatsApp message to request confirmation.
      </p>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button
        class="btn whatsapp-btn"
        :disabled="busy || cart.order.unavailable || cart.order.minimum || (!schedule.now && !ranges.length)"
      >
        <Icon name="whatsapp" :size="23" />{{ busy ? 'Checking order…' : 'Place Order on WhatsApp' }}
      </button>
    </form>
  </section>
</template>
