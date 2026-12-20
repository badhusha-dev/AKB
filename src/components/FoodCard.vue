<script setup>
import { Plus, Check } from 'lucide-vue-next'
import { ref, onUnmounted } from 'vue'
import { useCatalog } from '../stores/catalog.js'
import { useCart } from '../stores/cart.js'
const store = useCatalog(),
  cart = useCart()
import { computed } from 'vue'
import { localized, tr } from '../i18n.js'
import Quantity from './Quantity.vue'

const props = defineProps({ item: { type: Object, required: true } })
const emit = defineEmits(['add', 'details'])
const qty = ref(1)
const count = computed({
  get: () => cart.quantities[props.item.id] || 0,
  set: value => {
    if (value <= count.value || !props.item.sold_out) cart.change(props.item.id, value)
  },
})
const added = ref(false)
const loaded = ref(false)
let timer

function add() {
  if ((cart.quantities[props.item.id] || 0) + qty.value > 99) return cart.notify('Maximum 99 of each item')
  emit('add', props.item, qty.value)
  qty.value = 1
  added.value = true
  clearTimeout(timer)
  timer = setTimeout(() => {
    added.value = false
  }, 1300)
}
onUnmounted(() => clearTimeout(timer))
</script>

<template>
  <article class="food-card flex flex-col">
    <button
      type="button"
      class="card-open flex flex-col text-left"
      :aria-label="tr('View {name} details', { name: localized(item) })"
      @click="emit('details', item, qty)"
    >
      <span class="food-photo" :class="{ loaded }">
        <img :src="item.image" alt="" width="506" height="334" loading="lazy" @load="loaded = true" />
      </span>
      <span class="card-info">
        <span class="food-title">{{ localized(item) }}</span>
        <strong
          ><del v-if="item.sale_price">{{ store.fmt(item.list) }}</del
          >{{ store.fmt(item.price) }}</strong
        >
      </span>
      <span class="food-description">{{
        [localized(item, 'description'), item.parts?.map((x) => x.qty + ' × ' + localized(x)).join(' · ')]
          .filter(Boolean)
          .join(' · ')
      }}</span>
      <span class="food-flags"
        ><span :class="{ unavailable: item.sold_out }">{{ tr(item.sold_out ? 'Sold out' : 'Available') }}</span>
        <b v-if="item.savings > 0">{{ tr('Save {amount}', { amount: store.fmt(item.savings) }) }}</b
        ><b v-if="item.bestSeller || item.featured">{{ tr(item.bestSeller ? 'Best Seller' : 'Featured') }}</b></span
      >
    </button>
    <div class="card-actions flex items-center justify-between gap-2">
      <Quantity v-if="count" v-model="count" :name="localized(item)" :min="0" />
      <button
        type="button"
        v-else class="btn gold add-btn"
        :disabled="item.sold_out"
        :class="{ added }"
        @click="add"
        :aria-label="tr('Add {name} to cart', { name: localized(item) })"
      >
        <template v-if="added"><Check :size="16" /> Added</template>
        <template v-else><Plus :size="16" /> {{ tr('Add') }}</template>
      </button>
    </div>
  </article>
</template>
