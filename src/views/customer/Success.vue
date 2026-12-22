<script setup>
import { tr } from '../../i18n.js'
import { trackOrder } from '../../services/analytics/index.js'
import { ref } from 'vue'
import { useCart } from '../../stores/cart.js'
import { useCatalog } from '../../stores/catalog.js'
import Icon from '../../components/Icon.vue'
const cart = useCart(),
  store = useCatalog()
const manual = ref('')
async function copyOrder() {
  const text = new URL(cart.draft).searchParams.get('text')
  try {
    await navigator.clipboard.writeText(text)
    manual.value = ''
    cart.notify(tr('Order copied. Paste it into WhatsApp.'))
  } catch {
    manual.value = text
  }
}
</script>
<template>
  <section class="order-page empty-state">
    <template v-if="cart.receipt">
      <p class="eyelabel">{{ tr('Pending') }}</p>
      <h2>
        {{ tr('Order') }} <em>{{ cart.receipt.id }}</em>
      </h2>
      <p>
        {{ store.fmt(cart.receipt.total) }} · {{ tr('Send the message in WhatsApp and wait for the restaurant to confirm.') }}
      </p>
      <a :href="cart.draft" @click="trackOrder('whatsapp_retry', cart.receipt, cart.receiptMethod)" target="_blank" rel="noopener noreferrer" class="btn whatsapp-btn"
        ><Icon name="whatsapp" />{{ tr('Retry WhatsApp') }}</a
      >
      <p class="fine-print">{{ tr("Retrying uses this same order number. Keep this page open until sent.") }}</p>
      <button type="button" class="btn" @click="copyOrder">📋 {{ tr('Copy order message') }}</button>
      <textarea v-if="manual" class="w-full p-3" :aria-label="tr('Order message')" rows="8" readonly
        :value="manual" @focus="$event.target.select()"></textarea>
    </template>
    <p v-else>{{ tr("For privacy, order details are only available in the original checkout session.") }}</p>
    <RouterLink to="/menu" class="text-amber-400">{{ tr("Back to menu") }}</RouterLink>
  </section>
</template>
