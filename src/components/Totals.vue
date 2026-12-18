<script setup>
import { useCatalog } from '../stores/catalog.js'
import { useCart } from '../stores/cart.js'
const catalog = useCatalog(),
  cart = useCart()
</script>
<template>
  <div class="totals">
    <p>
      Subtotal <span>{{ catalog.fmt(cart.order.subtotal) }}</span>
    </p>
    <p>
      Discount <span>− {{ catalog.fmt(cart.order.discount) }}</span>
    </p>
    <p>
      Delivery charge <span>{{ catalog.fmt(cart.order.fee) }}</span>
    </p>
    <p class="total-row">
      Grand total <strong>{{ catalog.fmt(cart.order.total) }}</strong>
    </p>
    <small v-if="cart.order.gift">Subject to confirmation · {{ cart.order.gift.title }}</small>
    <small v-if="cart.order.minimum" class="error"
      >Minimum order {{ catalog.fmt(catalog.info.minimum) }} before offers and delivery.</small
    >
    <small v-if="cart.order.unavailable" class="error">Remove unavailable items before checkout.</small>
  </div>
</template>
