<script setup>
import { tr, localized } from "../i18n.js"
import { onMounted } from 'vue'
import { trackItems } from '../services/analytics/index.js'
import { ShoppingBag, Trash2, ArrowRight } from 'lucide-vue-next'
import { useCatalog } from '../stores/catalog.js'
import { useCart } from '../stores/cart.js'
import Quantity from './Quantity.vue'
import Panel from './Panel.vue'
import Totals from './Totals.vue'

defineProps({ drawer: Boolean })
const cart = useCart(),
  store = useCatalog()
onMounted(() => trackItems('view_cart', cart.order.lines))
function close() {
  cart.drawer = false
}
function clear() {
  if (window.confirm(tr('Remove all items from your cart?'))) cart.clear()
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
        <h2>{{ tr("Your cart") }}</h2>
        <span class="count">{{ cart.order.count }}</span>
        <button v-if="cart.order.count" class="text-sm underline" @click="clear">{{ tr("Clear cart") }}</button>
      </div>
      <div v-if="!cart.order.count" class="empty-state flex flex-col items-center gap-4 text-center">
        <ShoppingBag :size="46" />
        <h3>{{ tr("Your cart") }} is empty</h3>
        <RouterLink class="btn gold" to="/menu" @click="close">{{ tr("Explore Menu") }}</RouterLink>
      </div>
      <template v-else>
        <ul class="grow">
          <li v-for="item in cart.order.lines" :key="item.id" class="cart-line flex gap-3">
            <img :src="item.image" alt="" />
            <div class="grow">
              <h3>{{ localized(item) }}</h3>
              <p>{{ item.sold_out ? tr('Unavailable') : tr('{price} each', { price: store.fmt(item.price) }) }}</p>
              <Quantity
                :model-value="item.qty"
                :name="localized(item)"
                :min="0"
                @update:model-value="cart.change(item.id, $event)"
              />
            </div>
            <div class="flex flex-col items-end justify-between">
              <strong>{{ store.fmt(item.subtotal) }}</strong>
              <button
                :aria-label="tr('Remove {name}', { name: localized(item) })"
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
            {{ tr("Checkout") }} <ArrowRight :size="19" />
          </RouterLink>
          <div class="flex items-center justify-around">
            <RouterLink v-if="drawer" class="text-link" to="/cart" @click="close">{{ tr("View Cart") }}</RouterLink>
            <RouterLink class="text-link" to="/menu" @click="close">{{ tr("Continue shopping") }}</RouterLink>
          </div>
        </div>
      </template>
    </div>
  </component>
</template>
