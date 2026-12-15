<script setup>
import { Plus, Check } from 'lucide-vue-next'
import { ref, onUnmounted } from 'vue'
import { money } from '../menu.js'
import Quantity from './Quantity.vue'

const props = defineProps({ item: { type: Object, required: true } })
const emit = defineEmits(['add', 'details'])
const qty = ref(1)
const added = ref(false)
const loaded = ref(false)
let timer

function add() {
  emit('add', props.item, qty.value)
  qty.value = 1
  added.value = true
  clearTimeout(timer)
  timer = setTimeout(() => { added.value = false }, 1300)
}
onUnmounted(() => clearTimeout(timer))
</script>

<template>
  <article class="food-card flex flex-col">
    <button type="button" class="card-open flex flex-col text-left" :aria-label="'View ' + item.name + ' details'"
            @click="emit('details', item, qty)">
      <span class="food-photo" :class="{ loaded }">
        <img :src="item.image" alt="" width="506" height="334" loading="lazy" @load="loaded = true">
      </span>
      <span class="card-info">
        <span class="food-title">{{ item.name }}</span>
        <strong>{{ money(item.price) }}</strong>
      </span>
      <span class="food-description">{{ item.description }}</span>
    </button>
    <div class="card-actions flex items-center justify-between gap-2">
      <Quantity v-model="qty" :name="item.name" />
      <button type="button" class="btn gold add-btn" :class="{ added }" @click="add"
              :aria-label="'Add ' + item.name + ' to cart'">
        <template v-if="added"><Check :size="16" /> Added</template>
        <template v-else><Plus :size="16" /> Add<span class="add-text">&nbsp;to Cart</span></template>
      </button>
    </div>
  </article>
</template>
