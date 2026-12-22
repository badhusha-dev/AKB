<script setup>
import { trackItems, trackEvent } from '../services/analytics/index.js'
import { localized, tr } from '../i18n.js'
import { readPreference, savePreference, recordHistory } from '../utils/experience.js'
import { computed, ref, watch } from 'vue'
import { Grid2X2, Hamburger, Sandwich, Drumstick, Flame, Search, X } from 'lucide-vue-next'
import { useCatalog } from '../stores/catalog.js'
const store = useCatalog()
const props = defineProps({ scope: { type: String, default: 'all' } })
const history = ref(readPreference('searches', []))
function saveSearch() {
  const term = query.value.trim()
  if (term) trackEvent('search', { search_term: 'menu_search', results_count: matches.value.length })
  if (term) history.value = recordHistory(term, history.value, 5)
  savePreference('searches', history.value)
}
const categories = computed(() => [
  'All',
  ...store.data.categories.filter((c) => c.active).map((c) => c.name),
  ...(props.scope === 'food' ? [] : ['Combos']),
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
      (props.scope === 'combos' ? !!item.parts : props.scope !== 'food' || !item.parts) &&
      (props.scope === 'combos' || category.value === 'All' || category.value === item.category) &&
      [item.name, item.name_ta, localized(item), item.category, tr(item.category),
        store.data.categories.find(row => row.name === item.category)?.name_ta]
        .filter(Boolean).some(text => text.toLowerCase().replace(/[’']/g, '').includes(term)),
  )
})

watch(
  category,
  () => {
    const bar = filterBar.value
    const active = bar?.querySelector('[aria-pressed="true"]')
    if (active) bar.scrollLeft = active.offsetLeft - (bar.clientWidth - active.offsetWidth) / 2
  },
  { flush: 'post' },
)
function resetFilters() {
  category.value = 'All'
  query.value = ''
}
watch(() => matches.value.map(item => item.id).join(','), () => {
  if (!query.value) trackItems('view_item_list', matches.value, { item_list_id: props.scope })
}, { immediate: true })
watch(categories, (values) => {
  if (!values.includes(category.value)) category.value = 'All'
})
</script>

<template>
  <section :id="scope === 'combos' ? 'special-combos' : 'menu'" class="catalog wrap">
    <div class="menu-heading flex items-center justify-between gap-4">
      <h2>{{ tr(scope === 'combos' ? 'Special Combos' : 'Menu') }}<Icon name="rays" :size="27" /></h2>
      <label v-if="scope !== 'combos'" class="search flex items-center gap-3">
        <Search :size="19" />
        <input
          v-model="query"
          type="search"
          :aria-label="tr('Search menu')"
          :placeholder="tr('What are you craving today?')" list="menu-suggestions" @change="saveSearch"
          maxlength="100"
        />
        <button v-if="query" type="button" :aria-label="tr('Clear search')" @click="query = ''">
          <X :size="18" />
        </button>
      </label>
    </div>
    <datalist v-if="scope !== 'combos'" id="menu-suggestions">
      <option v-for="term in [...new Set([...history, ...matches.slice(0, 6).map(item => localized(item))])]" :key="term" :value="term" />
    </datalist>
    <button v-if="history.length && scope !== 'combos'" class="btn" @click="history = []; savePreference('searches', [])">{{ tr('Clear History') }}</button>
    <div v-if="scope !== 'combos'" ref="filterBar" class="filters flex items-center" role="group" :aria-label="tr('Menu categories')">
      <button
        v-for="name in categories"
        :key="name"
        type="button"
        :aria-pressed="category === name"
        class="flex items-center justify-center gap-2"
        @click="category = name; trackEvent('category_selected', { category: name })"
      >
        <component v-if="icons[name]" :is="icons[name]" :size="18" />
        <Icon v-else :name="name" :size="19" />
        {{ localized(store.data.categories.find(row => row.name === name) || { name }) }}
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
      <h3>{{ tr('No dishes found') }}</h3>
      <button v-if="query || category !== 'All'" class="btn gold" @click="resetFilters">
        {{ tr("Show all items") }}
      </button>
    </div>
  </section>
</template>
