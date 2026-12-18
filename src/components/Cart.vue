<script setup>
import { ShoppingBag, Trash2, ArrowRight } from 'lucide-vue-next'
import { useCatalog } from '../stores/catalog.js'
import { useCart } from '../stores/cart.js'
import Quantity from './Quantity.vue'
import Panel from './Panel.vue'
import Totals from './Totals.vue'

defineProps({ drawer: Boolean })
const cart = useCart(),
  store = useCatalog()
function close() {
  cart.drawer = false
}
function clear() {
  if (window.confirm('Remove all items from your cart?')) cart.clear()
}
</script>
<template>
  <component
    :is="drawer ? Panel : 'section'"
    :drawer="drawer"
    title="cart"
    :class="{ 'order-page': !drawer }"
    @close="close"
  >
    <div class="drawer-content flex flex-col">
      <div class="drawer-head flex items-center gap-3">
        <h2>Your <em>cart</em></h2>
        <span class="count">{{ cart.order.count }}</span>
        <button v-if="cart.order.count" class="text-sm underline" @click="clear">Clear cart</button>
      </div>
      <div v-if="!cart.order.count" class="empty-state flex flex-col items-center gap-4 text-center">
        <ShoppingBag :size="46" />
        <h3>Your cart is empty</h3>
        <RouterLink class="btn gold" to="/menu" @click="close">Explore Menu</RouterLink>
      </div>
      <template v-else>
        <ul class="grow">
          <li v-for="item in cart.order.lines" :key="item.id" class="cart-line flex gap-3">
            <img :src="item.image" alt="" />
            <div class="grow">
              <h3>{{ item.name }}</h3>
              <p>{{ item.sold_out ? 'Unavailable' : store.fmt(item.price) + ' each' }}</p>
              <Quantity
                :model-value="item.qty"
                :name="item.name"
                :min="0"
                @update:model-value="cart.change(item.id, $event)"
              />
            </div>
            <div class="flex flex-col items-end justify-between">
              <strong>{{ store.fmt(item.subtotal) }}</strong>
              <button
                :aria-label="'Remove ' + item.name"
                class="remove icon-btn"
                @click="cart.change(item.id, 0)"
              >
                <Trash2 :size="17" />
              </button>
            </div>
          </li>
        </ul>
        <div class="drawer-bottom">
          <Totals />
          <RouterLink
            v-if="!cart.order.minimum && !cart.order.unavailable"
            class="btn gold w-full"
            to="/checkout"
            @click="close"
          >
            Checkout <ArrowRight :size="19" />
          </RouterLink>
          <div class="flex items-center justify-around">
            <RouterLink v-if="drawer" class="text-link" to="/cart" @click="close">View Cart</RouterLink>
            <RouterLink class="text-link" to="/menu" @click="close">Continue shopping</RouterLink>
          </div>
        </div>
      </template>
    </div>
  </component>
</template>
