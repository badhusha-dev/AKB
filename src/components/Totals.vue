<script setup>
import { tr } from '../i18n.js'
import { computed } from 'vue'
import { deliveryNote } from '../utils/pricing.js'
import { useCatalog } from '../stores/catalog.js'
import { useCart } from '../stores/cart.js'
const catalog = useCatalog(),
  cart = useCart()
const note = computed(() =>
  deliveryNote(cart.customer.method, cart.order.fee, cart.order.total, catalog.info?.free_above),
)
</script>
<template>
  <div class="totals">
    <p>
      {{ tr('Subtotal') }} <span>{{ catalog.fmt(cart.order.subtotal) }}</span>
    </p>
    <p v-if="cart.order.fee > 0">
      {{ tr('Delivery charge') }} <span>{{ catalog.fmt(cart.order.fee) }}</span>
    </p>
    <p v-else-if="note" class="items-start gap-2">
      <span aria-hidden="true">🚚</span><span class="grow">{{ tr(note) }}</span>
    </p>
    <p class="total-row">
      {{ tr('Grand total') }} <strong>{{ catalog.fmt(cart.order.total) }}</strong>
    </p>
    <small v-if="cart.order.gift">{{ tr("Subject to confirmation") }} · {{ cart.order.gift.title }}</small>
    <small v-if="cart.order.minimum" class="error"
      >{{ tr('Minimum order {amount} before offers and delivery.', { amount: catalog.fmt(catalog.info.minimum) }) }}</small
    >
    <small v-if="cart.order.unavailable" class="error">{{ tr("Remove unavailable items before checkout.") }}</small>
  </div>
</template>
