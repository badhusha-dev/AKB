<script setup>
import { trackItems, trackEvent } from '../../services/analytics/index.js'
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { MapPin, Phone, Clock3 } from 'lucide-vue-next'
import Discovery from '../../components/Discovery.vue'
import { localized, tr } from '../../i18n.js'
import Hero from '../../components/Hero.vue'
import Catalog from '../../components/Catalog.vue'
import MenuGallery from '../../components/MenuGallery.vue'
import Panel from '../../components/Panel.vue'
import Quantity from '../../components/Quantity.vue'
import { useCatalog } from '../../stores/catalog.js'
import { useCart } from '../../stores/cart.js'
import { weekdays, link, when, clock, localTime, callNumbers } from '../../utils/format.js'

const route = useRoute(),
  router = useRouter(),
  store = useCatalog(),
  cart = useCart()
const category = ref(route.name === 'combos' ? 'Combos' : 'All'),
  query = ref(typeof route.query.q === 'string' ? route.query.q : '')
const selected = ref(null),
  quantity = ref(1)
const detail = computed(() => store.menu.find((p) => p.id === selected.value))
const info = computed(() => store.info)
const workingDays = computed(() => store.data.hours.filter((day) => day.working))
const today = computed(() => localTime(store.now).slice(0, 10))
const specialOpenings = computed(() =>
  store.data.exceptions.filter((day) => day.working && day.day >= today.value)
    .sort((a, b) => a.day.localeCompare(b.day)),
)
const sections = computed(() => route.name === 'home'
  ? [...new Set((info.value.homepage_order ?? 'best,recommended,menu,combos,recent,gallery,contact').split(',').map(key => key.trim()))]
  : route.name === 'menu' ? ['menu', 'gallery'] : [route.name])
function showDetails(item, qty) {
  trackItems('select_item', [item])
  trackItems('view_item', [item])
  if (item.parts) trackItems('combo_viewed', [item])
  cart.view(item.id)
  selected.value = item.id
  quantity.value = qty
}
function addSelected() {
  if (cart.add(detail.value, quantity.value)) selected.value = null
}
</script>

<template>
  <div>
    <Discovery v-if="route.name === 'home'" section="welcome" />
    <Hero v-if="route.name === 'home'" @menu="trackEvent('hero_cta_click', { destination: 'menu' }); router.push('/menu')" @combos="trackEvent('hero_cta_click', { destination: 'combos' }); router.push('/combos')" />
    <template v-if="store.data">
    <section
      v-if="route.name === 'offers' || (route.name === 'home' && store.offers.length)"
      class="wrap gallery"
    >
      <h2>{{ tr("Today’s offers") }}</h2>
      <div v-if="!store.offers.length" class="empty-state">
        {{ tr("There are no active offers right now.") }}
        <RouterLink class="text-amber-400" to="/menu">{{ tr("Explore Menu") }} →</RouterLink>
      </div>
      <div class="grid md:grid-cols-2 gap-4 mt-6">
        <article v-for="offer in store.offers" :key="offer.id" class="deal">
          <img v-if="offer.image" :src="offer.image" alt="" loading="lazy" />
          <h3>{{ localized(offer, 'title') }}</h3>
          <p>{{ localized(offer, 'description') }}</p>
          <b>{{
            offer.kind === 'gift'
              ? tr('Gift on confirmation')
              : tr('{amount} off', { amount: offer.kind === 'fixed' ? store.fmt(offer.amount) : offer.amount + '%' })
          }}</b>
          <p>{{ tr('Minimum {amount}', { amount: store.fmt(offer.minimum) }) }} · {{ tr('Until {date}', { date: when(offer.ends) }) }} IST</p>
          <p v-if="offer.max_uses">{{ tr('{count} remaining', { count: offer.max_uses - offer.used }) }}</p>
          <RouterLink to="/menu" class="btn gold mt-4">{{ tr("Order Now") }}</RouterLink>
        </article>
      </div>
    </section>
    <template v-for="section in sections" :key="section">
    <Discovery v-if="section === 'recent' || (section === 'best' && info.show_bestsellers !== false) || (section === 'recommended' && info.smart_recommendations !== false)"
      :section="section" @details="showDetails" />
    <Catalog
      v-if="section === 'menu' || section === 'combos'" :scope="section === 'combos' ? 'combos' : route.name === 'home' ? 'food' : 'all'"
      v-model:category="category"
      v-model:query="query"
      @add="cart.add"
      @details="showDetails"
    />
    <MenuGallery v-if="section === 'gallery'" />
    <section v-if="section === 'contact'" id="contact" class="contact">
      <div class="wrap">
        <h2>{{ tr('Get in touch') }}</h2>
        <div class="contact-list grid gap-6 md:grid-cols-3">
          <div>
            <MapPin />
            <div>
              <b>{{ tr('Find us') }}</b>{{ info.address }}
              <a
                v-for="field in ['maps_url', 'instagram', 'facebook']"
                :key="field"
                :href="link(info[field])"
                class="block capitalize text-amber-400"
                target="_blank"
                rel="noopener noreferrer"
                >{{ link(info[field]) ? (field === 'maps_url' ? 'Google Maps' : field) : '' }}</a
              >
            </div>
          </div>
          <div>
            <Clock3 />
            <div>
              <b>{{ tr(store.status) }}</b>
              <p v-for="day in workingDays" :key="day.id">
                {{ tr(weekdays[day.id]) }} · {{ clock(day.opens) }} – {{ clock(day.closes) }}
              </p>
              <p v-for="d in specialOpenings" :key="d.id">
                {{ d.day }} · {{ d.label }} {{ clock(d.opens) }} – {{ clock(d.closes) }}
              </p>
            </div>
          </div>
          <div>
            <Phone />
            <div>
              <b>{{ tr('Call us') }}</b>
              <a v-for="n in callNumbers(info)" :key="n" class="block" :href="'tel:+' + n">
                +{{ n }}
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
    </template>
    </template>
    <Panel v-if="detail" :title="localized(detail)" @close="selected = null">
      <img class="detail-image" :src="detail.image" :alt="detail.name" width="506" height="334" />
      <div class="detail-content">
        <h2>{{ localized(detail) }}</h2>
        <p v-if="detail.description">{{ localized(detail, 'description') }}</p>
        <ul v-if="detail.parts">
          <li v-for="part in detail.parts" :key="part.name">{{ part.qty }} × {{ localized(part) }}</li>
        </ul>
        <div class="flex items-center justify-between gap-3">
          <Quantity v-model="quantity" :name="detail.name" />
          <button class="btn gold grow" :disabled="detail.sold_out" @click="addSelected">
            {{ detail.sold_out ? tr('Sold out') : tr('Add to Cart') + ' · ' + store.fmt(detail.price * quantity) }}
          </button>
        </div>
      </div>
    </Panel>
  </div>
</template>
