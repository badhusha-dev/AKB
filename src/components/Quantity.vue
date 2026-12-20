<script setup>
import { tr } from '../i18n.js'
import { Minus, Plus } from 'lucide-vue-next'
defineProps({
  name: { type: String, required: true },
  min: { type: Number, default: 1 },
  max: { type: Number, default: 99 },
})
const value = defineModel({ type: Number, required: true })
</script>

<template>
  <div class="quantity" role="group" :aria-label="tr('{name} quantity', { name })">
    <button type="button" :aria-label="tr('Decrease {name}', { name })" :disabled="value <= min" @click="value--">
      <Minus :size="15" />
    </button>
    <span class="tabular-nums">{{ value }}</span>
    <button type="button" :aria-label="tr('Increase {name}', { name })" :disabled="value >= max" @click="value++">
      <Plus :size="15" />
    </button>
  </div>
</template>
