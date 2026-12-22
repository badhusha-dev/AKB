<script setup>
import { trackItems } from '../services/analytics/index.js'
import { computed, ref } from 'vue'
import { CircleCheck, Clock3, Bike, Search } from 'lucide-vue-next'
import { useRouter } from 'vue-router'
import { useCart } from '../stores/cart.js'
import { useCatalog } from '../stores/catalog.js'
import { greeting, bestSellers, recommendations, replacements } from '../utils/experience.js'
import { tr, localized, i18n, customerLocale } from '../i18n.js'
import { clock, localTime } from '../utils/format.js'
import FoodCard from './FoodCard.vue'
import Panel from './Panel.vue'
const props = defineProps({ section: String })
defineEmits(['details'])
const cart = useCart()
const store = useCatalog()
const router = useRouter()
const search = ref('')
const upgrade = ref(null)
const best = computed(() => bestSellers(store.menu, store.rankings))
const recent = computed(() => cart.recent.map(id => store.menu.find(item => item.id === id)).filter(Boolean))
const combos = computed(() => recommendations(store.menu, cart.quantities, cart.recent, store.rankings))
const hours = computed(() => {
  if (!store.data) return ''
  const date = localTime(store.now).slice(0, 10)
  const today = store.data.exceptions.find(row => row.day === date) ||
    store.data.hours.find(row => row.id === new Date(date).getUTCDay())
  return today?.working ? clock(today.opens, customerLocale()) + ' – ' + clock(today.closes, customerLocale()) : tr('Closed')
})
const welcome = computed(() => {
  if (store.info.personalized !== false && cart.rememberedName)
    return tr(greeting(store.now), { name: cart.rememberedName })
  return (i18n.global.locale.value === 'ta' ? store.info.welcome_ta : store.info.welcome_en)
    || tr('Welcome to AKB Shawarma Spot!')
})
function select(item, qty, emit) {
  const event = { recommended: 'recommendation_click', best: 'best_seller_click', recent: 'recently_viewed_click' }[props.section]
  if (event) trackItems(event, [item])
  emit('details', item, qty)
}
function applyUpgrade() {
  if (!cart.upgrade(upgrade.value)) return
  trackItems('combo_upgrade_click', [upgrade.value])
  upgrade.value = null
}
const changes = computed(() => upgrade.value ? replacements(upgrade.value, cart.quantities) : [])
</script>
<template>
  <section v-if="section === 'welcome'" class="wrap welcome-panel">
    <div class="service-strip">
      <span v-if="store.schedule"><CircleCheck :size="16" />{{ tr(store.status) }}</span>
      <span v-if="hours"><Clock3 :size="16" />{{ tr('Today’s hours') }} · {{ hours }}</span>
      <span v-if="store.info.delivery"><Bike :size="16" />{{ tr('Door Delivery') }}</span>
    </div>
    <h1>{{ welcome }}</h1>
    <button v-if="cart.rememberedName" class="forget-name" @click="cart.remember('')">{{ tr('Forget my name') }}</button>
    <form class="experience-search" @submit.prevent="router.push({ name: 'menu', query: { q: search } })">
      <Search :size="20" />
      <input v-model="search" :placeholder="tr('What are you craving today?')" :aria-label="tr('What are you craving today?')" maxlength="100" />
      <button class="btn gold">{{ tr('Menu') }}</button>
    </form>
  </section>
  <section v-else-if="section === 'best' && best.length" class="wrap discovery">
    <h2>🔥 {{ tr('Most Loved by Our Customers') }}</h2>
    <div class="food-grid grid">
      <FoodCard v-for="item in best" :key="item.id" :item="item" @add="cart.add" @details="(item, qty) => select(item, qty, $emit)" />
    </div>
  </section>
  <section v-else-if="section === 'recent' && recent.length" class="wrap discovery">
    <div class="discovery-heading">
      <h2>👀 {{ tr('Recently Viewed') }}</h2>
      <button class="btn" @click="cart.view()">{{ tr('Clear History') }}</button>
    </div>
    <div class="food-grid grid">
      <FoodCard v-for="item in recent" :key="item.id" :item="item" @add="cart.add" @details="(item, qty) => select(item, qty, $emit)" />
    </div>
  </section>
  <section v-else-if="section === 'recommended' && combos.length" class="wrap discovery">
    <h2>⚡ {{ tr('Better Together. Save More!') }}</h2>
    <div class="food-grid grid">
      <div v-for="item in combos" :key="item.id" class="recommendation">
        <FoodCard :item="item" @add="cart.add" @details="(item, qty) => select(item, qty, $emit)" />
        <p><del>{{ store.fmt(item.price + item.savings) }}</del> · {{ store.fmt(item.price) }}</p>
        <button class="btn" @click="upgrade = item">{{ tr('Upgrade to Combo') }}</button>
      </div>
    </div>
    <Panel v-if="upgrade" :title="tr('Upgrade to Combo')" @close="upgrade = null">
      <div class="detail-content">
        <h2>{{ localized(upgrade) }}</h2>
        <ul>
          <li v-for="part in changes" :key="part.id">
            {{ part.qty }} × {{ localized(part) }} · {{ part.replace }} {{ tr('from your cart') }}, {{ part.qty - part.replace }} {{ tr('additional') }}
          </li>
        </ul>
        <button class="btn gold" @click="applyUpgrade()">
          {{ tr('Upgrade to Combo') }} · {{ store.fmt(upgrade.price) }}
        </button>
      </div>
    </Panel>
  </section>
</template>
