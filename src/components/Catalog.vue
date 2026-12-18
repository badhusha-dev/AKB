<script setup>
import { computed, ref, watch } from 'vue'
import { Grid2X2, Hamburger, Sandwich, Drumstick, Flame, Search, X } from 'lucide-vue-next'
import { useCatalog } from '../stores/catalog.js'
const store = useCatalog()
const categories = computed(() => [
  'All',
  ...store.data.categories.filter((c) => c.active).map((c) => c.name),
  'Combos',
])
import Icon from './Icon.vue'
import FoodCard from './FoodCard.vue'

defineEmits(['add', 'details'])
const category = defineModel('category', { type: String, required: true })
const query = defineModel('query', { type: String, required: true })
const icons = { All: Grid2X2, Burgers: Hamburger, Sandwiches: Sandwich, Chicken: Drumstick, Combos: Flame }
const filterBar = ref(null)
const matches = computed(() => {
  const term = query.value.trim().toLowerCase().replace(/[’']/g, '')
  return store.menu.filter(
    (item) =>
      (category.value === 'All' || category.value === item.category) &&
      item.name.toLowerCase().replace(/[’']/g, '').includes(term),
  )
})

watch(
  category,
  () => {
    const bar = filterBar.value
    const active = bar.querySelector('[aria-pressed="true"]')
    if (active) bar.scrollLeft = active.offsetLeft - (bar.clientWidth - active.offsetWidth) / 2
  },
  { flush: 'post' },
)
function resetFilters() {
  category.value = 'All'
  query.value = ''
}
watch(categories, (values) => {
  if (!values.includes(category.value)) category.value = 'All'
})
</script>

<template>
  <section id="menu" class="catalog wrap" aria-labelledby="menu-title">
    <div class="menu-heading flex items-center justify-between gap-4">
      <h2 id="menu-title">Our <em>Menu</em><Icon name="rays" :size="27" /></h2>
      <label class="search flex items-center gap-3">
        <Search :size="19" />
        <input
          v-model="query"
          type="search"
          aria-label="Search menu"
          placeholder="Search menu..."
          maxlength="100"
        />
        <button v-if="query" type="button" aria-label="Clear search" @click="query = ''">
          <X :size="18" />
        </button>
      </label>
    </div>
    <div ref="filterBar" class="filters flex items-center" role="group" aria-label="Menu categories">
      <button
        v-for="name in categories"
        :key="name"
        type="button"
        :aria-pressed="category === name"
        class="flex items-center justify-center gap-2"
        @click="category = name"
      >
        <component v-if="icons[name]" :is="icons[name]" :size="18" />
        <Icon v-else :name="name" :size="19" />
        {{ name }}
      </button>
    </div>
    <p role="status" class="sr-only">{{ matches.length }} menu items</p>
    <div v-if="matches.length" class="food-grid grid">
      <FoodCard
        v-for="item in matches"
        :key="item.id"
        :item="item"
        @add="(product, qty) => $emit('add', product, qty)"
        @details="(product, qty) => $emit('details', product, qty)"
      />
    </div>
    <div v-else class="empty-state flex flex-col items-center gap-4 text-center">
      <Search :size="36" />
      <h3>No dishes found</h3>
      <button v-if="query || category !== 'All'" class="btn gold" @click="resetFilters">
        Show all items
      </button>
    </div>
  </section>
</template>
