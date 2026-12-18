<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { MapPin, Phone, Clock3 } from 'lucide-vue-next'
import Hero from '../../components/Hero.vue'
import Catalog from '../../components/Catalog.vue'
import MenuGallery from '../../components/MenuGallery.vue'
import Panel from '../../components/Panel.vue'
import Quantity from '../../components/Quantity.vue'
import { useCatalog } from '../../stores/catalog.js'
import { useCart } from '../../stores/cart.js'
import { weekdays, link, when } from '../../utils/format.js'

const route = useRoute(),
  router = useRouter(),
  store = useCatalog(),
  cart = useCart()
const category = ref(route.name === 'combos' ? 'Combos' : 'All'),
  query = ref('')
const selected = ref(null),
  quantity = ref(1)
const detail = computed(() => store.menu.find((p) => p.id === selected.value))
const info = computed(() => store.info)
function showDetails(item, qty) {
  selected.value = item.id
  quantity.value = qty
}
function addSelected() {
  if (cart.add(detail.value, quantity.value)) selected.value = null
}
</script>

<template>
  <div>
    <Hero v-if="route.name === 'home'" @menu="router.push('/menu')" @combos="router.push('/combos')" />
    <section
      v-if="route.name === 'offers' || (route.name === 'home' && store.offers.length)"
      class="wrap gallery"
    >
      <h2>Today's <em>offers</em></h2>
      <div v-if="!store.offers.length" class="empty-state">
        There are no active offers right now.
        <RouterLink class="text-amber-400" to="/menu">Explore menu →</RouterLink>
      </div>
      <div class="grid md:grid-cols-2 gap-4 mt-6">
        <article v-for="offer in store.offers" :key="offer.id" class="deal">
          <img v-if="offer.image" :src="offer.image" alt="" loading="lazy" />
          <h3>{{ offer.title }}</h3>
          <p>{{ offer.description }}</p>
          <b>{{
            offer.kind === 'gift'
              ? 'Gift on confirmation'
              : (offer.kind === 'fixed' ? store.fmt(offer.amount) : offer.amount + '%') + ' off'
          }}</b>
          <p>Minimum {{ store.fmt(offer.minimum) }} · Until {{ when(offer.ends) }} IST</p>
          <p v-if="offer.max_uses">{{ offer.max_uses - offer.used }} remaining</p>
          <RouterLink to="/menu" class="btn gold mt-4">Order Now</RouterLink>
        </article>
      </div>
    </section>
    <Catalog
      v-if="['home', 'menu', 'combos'].includes(route.name)"
      v-model:category="category"
      v-model:query="query"
      @add="cart.add"
      @details="showDetails"
    />
    <MenuGallery v-if="['home', 'menu'].includes(route.name)" />
    <section v-if="['home', 'contact'].includes(route.name)" id="contact" class="contact">
      <div class="wrap">
        <h2>Get in <em>touch</em></h2>
        <div class="contact-list grid gap-6 md:grid-cols-3">
          <div>
            <MapPin />
            <div>
              <b>Find us</b>{{ info.address }}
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
              <b>{{ store.status }}</b>
              <p v-for="day in store.data.hours" :key="day.id">
                {{ weekdays[day.id] }} ·
                {{ day.working ? day.opens.slice(0, 5) + ' – ' + day.closes.slice(0, 5) : 'Closed' }}
              </p>
              <p
                v-for="d in store.data.exceptions.filter((x) => x.day >= when(new Date()).slice(0, 10))"
                :key="d.id"
              >
                {{ d.day }} · {{ d.label }}
                {{ d.working ? d.opens.slice(0, 5) + ' – ' + d.closes.slice(0, 5) : 'Closed' }}
              </p>
            </div>
          </div>
          <div>
            <Phone />
            <div>
              <b>Call us</b
              ><a
                v-for="n in [info.phone, info.secondary].filter(Boolean)"
                :key="n"
                class="block"
                :href="'tel:+' + n"
                >+{{ n }}</a
              >
            </div>
          </div>
        </div>
      </div>
    </section>
    <Panel v-if="detail" :title="detail.name" @close="selected = null">
      <img class="detail-image" :src="detail.image" :alt="detail.name" width="506" height="334" />
      <div class="detail-content">
        <h2>{{ detail.name }}</h2>
        <p v-if="detail.description">{{ detail.description }}</p>
        <ul v-if="detail.parts">
          <li v-for="part in detail.parts" :key="part.name">{{ part.qty }} × {{ part.name }}</li>
        </ul>
        <div class="flex items-center justify-between gap-3">
          <Quantity v-model="quantity" :name="detail.name" />
          <button class="btn gold grow" :disabled="detail.sold_out" @click="addSelected">
            {{ detail.sold_out ? 'Sold out' : 'Add to Cart · ' + store.fmt(detail.price * quantity) }}
          </button>
        </div>
      </div>
    </Panel>
  </div>
</template>
