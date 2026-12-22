<script setup>
import { trackItems, trackEvent, trackOrder, bindOrderAnalytics } from '../../services/analytics/index.js'
import { computed, ref, watch, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { Store, Bike } from 'lucide-vue-next'
import { useCart } from '../../stores/cart.js'
import { useCatalog } from '../../stores/catalog.js'
import { checkoutData, validate } from '../../utils/pricing.js'
import { bookingDay, timeRange } from '../../utils/format.js'
import { submit } from '../../services/orders.js'
import { whatsapp, useWhatsAppWeb } from '../../services/whatsapp.js'
import Icon from '../../components/Icon.vue'
import { tr, localized, i18n, customerLocale } from '../../i18n.js'
import Quantity from '../../components/Quantity.vue'
import Totals from '../../components/Totals.vue'
import Cart from '../../components/Cart.vue'

const cart = useCart(),
  store = useCatalog(),
  router = useRouter(),
  c = cart.customer
onMounted(() => trackItems('begin_checkout', cart.order.lines))
const step = ref(1)
const rememberName = ref(false)
function advance() {
  if (step.value === 2) {
    error.value = validate(body(), schedule.value)
    if (error.value) {
      trackEvent('checkout_validation_failed', { stage: 'fulfillment' })
      return
    }
    trackItems('add_shipping_info', cart.order.lines, { shipping_tier: c.method })
  }
  step.value++
}
const busy = ref(false),
  error = ref('')
const schedule = computed(() => store.schedule[c.method])
const ranges = computed(() => schedule.value.slots.map((start) => ({
  start,
  label: tr(bookingDay(start, store.now, customerLocale())) + ' · ' + timeRange(start, schedule.value.ends[start], customerLocale()),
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
    if (!(await store.refresh({ fresh: true }))) throw Error('Could not verify current prices. Please retry.')
    if (JSON.stringify(payload) !== JSON.stringify(body()) || cart.order.minimum || cart.order.unavailable)
      throw Error('The menu changed. Review the updated total and items.')
    const issue = validate(payload, schedule.value)
    if (issue) throw Error(issue)
    const key = await keyFor(payload)
    const receipt = await submit({ ...payload, key })
    bindOrderAnalytics(key)
    if (rememberName.value && store.info.personalized !== false) cart.remember(payload.name)
    trackOrder('order_submitted', receipt, c.method)
    trackOrder('whatsapp_checkout_click', receipt, c.method)
    cart.receipt = receipt
    cart.receiptMethod = c.method
    cart.draft = whatsapp(receipt, payload, {
      desktop: useWhatsAppWeb(),
      freeAbove: store.info.free_above,
      language: i18n.global.locale.value,
    })
    cart.clear()
    pending = null
    try {
      sessionStorage.removeItem('akb-attempt')
    } catch {}
    await router.replace('/order-success')
    if (tab && !tab.closed) {
      trackOrder('whatsapp_redirect', receipt, c.method)
      tab.location.replace(cart.draft)
    }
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
    <h2>{{ tr('Checkout') }}</h2>
    <form class="checkout" @submit.prevent="step < 3 ? advance() : place()" @input="error = ''">
      <div class="checkout-steps">
        <span v-for="(label, index) in ['Review your cart', 'Delivery details', 'Confirm order']"
          :key="label" :aria-current="step === index + 1 ? 'step' : null">{{ tr(label) }}</span>
      </div>
      <div v-if="step !== 2" class="summary">
        <div class="flex items-center justify-between">
          <h3>{{ tr('Order summary') }}</h3>
          <RouterLink to="/cart" class="text-amber-400">{{ tr('Edit cart') }}</RouterLink>
        </div>
        <div v-if="step === 1" v-for="row in cart.order.lines" :key="'edit-' + row.id" class="checkout-review-line">
          <img v-if="store.menu.find(item => item.id === row.id)?.image" :src="store.menu.find(item => item.id === row.id).image" alt="" />
          <span class="grow">{{ localized(row) }} · {{ store.fmt(row.subtotal) }}</span>
          <Quantity :model-value="row.qty" :min="0" :name="row.name" @update:model-value="cart.change(row.id, $event)" />
        </div>
        <p v-for="row in (step === 3 ? cart.order.lines : [])" :key="row.id" class="flex justify-between gap-2">
          <span>{{ row.qty }} × {{ localized(row) }} · {{ store.fmt(row.price) }}</span
          ><b>{{ store.fmt(row.subtotal) }}</b>
        </p>
        <Totals />
      </div>
      <fieldset v-if="step === 2" :disabled="busy" class="fields">
        <label>{{ tr('Full name') }}<input v-model="c.name" autocomplete="name" required maxlength="80" /></label>
        <label><span><input v-model="rememberName" type="checkbox" /> {{ tr('Remember my name on this device') }}</span></label>
        <label
          >{{ tr('Mobile number') }}<input v-model="c.phone" type="tel" autocomplete="tel" required maxlength="18"
        /></label>
        <div class="order-types grid grid-cols-2 gap-2">
          <label v-for="method in ['delivery', 'pickup']" :key="method" v-show="store.info[method]">
            <input v-model="c.method" type="radio" name="method" :value="method" class="sr-only" />
            <component :is="method === 'delivery' ? Bike : Store" :size="18" />{{
              tr(method === 'delivery' ? 'Door Delivery' : 'Self Pickup')
            }}
          </label>
        </div>
        <template v-if="c.method === 'delivery'">
          <label
            >{{ tr('Delivery address') }}<textarea
              v-model="c.address"
              rows="2"
              required
              maxlength="400"
              autocomplete="street-address"
            ></textarea>
          </label>
          <label>{{ tr('Landmark (optional)') }}<input v-model="c.landmark" maxlength="150" /></label>
        </template>
        <p v-else>{{ tr('Pick up at {address}', { address: store.info.address }) }}</p>
        <p v-if="!schedule.now && !ranges.length" class="error">
          {{ tr('No {method} times available. {status}.', { method: tr(c.method === 'delivery' ? 'Door Delivery' : 'Self Pickup'), status: tr(store.status) }) }}
        </p>
        <div v-else class="time-choice">
          <label>{{ tr('Preferred time range (IST)') }}
            <select v-model="c.slot" :required="!schedule.now">
              <option value="" :disabled="!schedule.now">
                {{ tr(schedule.now ? 'As soon as possible' : 'Choose a time range') }}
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
          >{{ tr('Special instructions (optional)') }}<textarea
            v-model="c.instructions"
            rows="2"
            maxlength="300"
          ></textarea>
        </label>
      </fieldset>
      <div v-if="step === 3" class="summary">
        <h3>{{ tr('Delivery details') }}</h3>
        <p>{{ c.name }} · {{ c.phone }}</p>
        <p>{{ tr(c.method === 'delivery' ? 'Door Delivery' : 'Self Pickup') }} · {{ c.method === 'delivery' ? c.address : store.info.address }}</p>
        <p>{{ ranges.find(range => range.start === c.slot)?.label || tr('As soon as possible') }}</p>
        <p v-if="c.instructions">{{ c.instructions }}</p>
      </div>
      <p v-if="step === 3" class="fine-print">
        {{ tr("Send the prefilled WhatsApp message to request confirmation. The restaurant saves your contact and order details to fulfil your order.") }}
      </p>
      <p v-if="error" class="error" role="alert">{{ tr(error) }}</p>
      <button v-if="step > 1" type="button" class="btn" @click="step--; error = ''">{{ tr('Back') }}</button>
      <button v-if="step < 3" type="submit" class="btn gold">{{ tr('Continue') }}</button>
      <button
        v-if="step === 3" class="btn whatsapp-btn"
        :disabled="busy || cart.order.unavailable || cart.order.minimum || (!schedule.now && !ranges.length)"
      >
        <Icon name="whatsapp" :size="23" />{{ busy ? tr('Checking order…') : tr('Place Order on WhatsApp') }}
      </button>
    </form>
  </section>
</template>
