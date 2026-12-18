<script setup>
import { useCart } from '../../stores/cart.js'
import { useCatalog } from '../../stores/catalog.js'
import Icon from '../../components/Icon.vue'
const cart = useCart(),
  store = useCatalog()
</script>
<template>
  <section class="order-page empty-state">
    <template v-if="cart.receipt">
      <p class="eyelabel">Awaiting WhatsApp Confirmation</p>
      <h2>
        Order <em>{{ cart.receipt.id }}</em>
      </h2>
      <p>
        {{ store.fmt(cart.receipt.total) }} · Send the message in WhatsApp and wait for the restaurant to
        confirm.
      </p>
      <a :href="cart.draft" target="_blank" rel="noopener noreferrer" class="btn whatsapp-btn"
        ><Icon name="whatsapp" />Retry WhatsApp</a
      >
      <p class="fine-print">Retrying uses this same order number. Keep this page open until sent.</p>
    </template>
    <p v-else>For privacy, order details are only available in the original checkout session.</p>
    <RouterLink to="/menu" class="text-amber-400">Back to menu</RouterLink>
  </section>
</template>
