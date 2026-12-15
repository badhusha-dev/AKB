<script setup>
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { Check, Clock3, MapPin, Menu, Phone, ShoppingCart, ShoppingBag, X, ArrowUp } from 'lucide-vue-next'
import { money, restaurant, whatsapp } from './menu.js'
import { readCart, storageKey, summarize } from './order.js'
import Icon from './components/Icon.vue'
import Hero from './components/Hero.vue'
import Panel from './components/Panel.vue'
import Catalog from './components/Catalog.vue'
import Quantity from './components/Quantity.vue'
import Cart from './components/Cart.vue'
import MenuGallery from './components/MenuGallery.vue'

const navOpen = ref(false)
const cartOpen = ref(false)
const detail = ref(null)
const quantity = ref(1)
const category = ref('All')
const query = ref('')
const active = ref('Home')
const toast = ref('')
const customer = ref({ name: '', phone: '', type: 'Door Delivery', address: '', instructions: '' })
const phoneLabel = '+' + restaurant.phone.replace(/^(\d{2})(\d{5})(\d{5})$/, '$1 $2 $3')
let toastTimer

function loadCart() {
  try { return readCart(localStorage.getItem(storageKey)) }
  catch { return {} }
}

const cart = reactive(loadCart())
const order = computed(() => summarize(cart))
watch(cart, () => {
  try { localStorage.setItem(storageKey, JSON.stringify(cart)) }
  catch { notify('Cart saved for this visit only') }
})

function notify(text) {
  clearTimeout(toastTimer)
  toast.value = text
  toastTimer = setTimeout(() => { toast.value = '' }, 2100)
}

function change(id, qty) {
  if (qty <= 0) delete cart[id]
  else cart[id] = qty
}

function add(item, qty) {
  const next = (cart[item.id] || 0) + qty
  if (next > 999) {
    notify('Maximum of 999 per item')
    return
  }
  change(item.id, next)
  detail.value = null
  notify(`${qty} × ${item.name} added to cart`)
}

function showDetails(item, qty) {
  detail.value = item
  quantity.value = qty
}

async function browse(filter = 'All') {
  navOpen.value = cartOpen.value = false
  category.value = filter
  query.value = ''
  await nextTick()
  document.getElementById('menu').scrollIntoView()
}

function updateActive() {
  const menuY = document.getElementById('menu').getBoundingClientRect().top
  const contactY = document.getElementById('contact').getBoundingClientRect().top
  if (contactY < window.innerHeight * 0.75) active.value = 'Contact'
  else if (menuY < 130) active.value = category.value === 'Combos' ? 'Combos' : 'Menu'
  else active.value = 'Home'
}

watch(category, updateActive, { flush: 'post' })
onMounted(() => {
  updateActive()
  window.addEventListener('scroll', updateActive, { passive: true })
})
onUnmounted(() => {
  window.removeEventListener('scroll', updateActive)
  clearTimeout(toastTimer)
})
</script>

<template>
  <div id="home" :class="{ 'with-cart': order.count }">
    <div v-if="restaurant.promotion" class="offer">{{ restaurant.promotion }}</div>
    <header class="site-header" @keydown.esc="navOpen = false">
      <div class="wrap flex items-center justify-between">
        <a class="brand flex items-center" href="#home" :aria-label="restaurant.name + ' home'" @click="navOpen = false">
          <img src="/images/chef.webp" alt="" width="58" height="62" />
          <span>AKB<small>Shawarma Spot</small></span>
        </a>
        <nav id="nav" :class="{ expanded: navOpen }" aria-label="Main navigation">
          <a href="#home" :class="{ current: active === 'Home' }" @click="navOpen = false">Home</a>
          <a href="#menu" :class="{ current: active === 'Menu' }" @click.prevent="browse()">Menu</a>
          <a href="#menu" :class="{ current: active === 'Combos' }" @click.prevent="browse('Combos')">Combos</a>
          <a href="#contact" :class="{ current: active === 'Contact' }" @click="navOpen = false">Contact</a>
        </nav>
        <div class="header-actions flex items-center">
          <a href="#contact" class="location items-center gap-2"><MapPin :size="18" />{{ restaurant.location }}</a>
          <a class="whatsapp-float" :href="whatsapp" target="_blank" rel="noopener noreferrer"
             aria-label="Chat with AKB Shawarma Spot on WhatsApp"><Icon name="whatsapp" :size="32"/></a>
          <button type="button" class="btn gold cart-btn" @click="navOpen = false; cartOpen = true">
            <ShoppingCart :size="19" :stroke-width="2.3"/> Cart <span class="count">{{ order.count }}</span>
          </button>
          <button class="nav-toggle icon-btn" type="button" aria-controls="nav" :aria-expanded="navOpen"
                  :aria-label="navOpen ? 'Close navigation' : 'Open navigation'" @click="navOpen = !navOpen">
            <component :is="navOpen ? X : Menu" :size="24"/>
          </button>
        </div>
      </div>
    </header>

    <main @click="navOpen = false">
      <Hero @menu="browse()" @combos="browse('Combos')" />
      <Catalog v-model:category="category" v-model:query="query" @add="add" @details="showDetails" />
      <MenuGallery />
      <section id="contact" class="contact">
        <div class="wrap">
          <h2>Get in <em>touch</em></h2>
          <div class="contact-list grid gap-6 md:grid-cols-3">
            <div><MapPin/><p><b>Find us</b>{{ restaurant.location }}</p></div>
            <div><Clock3/><p><b>Weekend hours</b>{{ restaurant.weekendHours }}</p></div>
            <a :href="'tel:+' + restaurant.phone"><Phone/><p><b>Call us</b>{{ phoneLabel }}</p></a>
          </div>
        </div>
      </section>
    </main>
    <footer class="wrap flex items-center justify-between gap-4">
      © {{ new Date().getFullYear() }} {{ restaurant.name }}
      <a href="#home" class="flex items-center gap-2">Back to top <ArrowUp :size="16"/></a>
    </footer>

    <button v-if="order.count" class="mobile-cart btn gold" @click="cartOpen = true; navOpen = false">
      <ShoppingBag :size="19"/> {{ order.count }} {{ order.count === 1 ? 'item' : 'items' }} · {{ money(order.total) }}
      <span class="ml-auto">View Cart →</span>
    </button>
    <Transition>
      <div v-if="toast" class="toast flex items-center gap-2" role="status"><Check :size="18"/> {{ toast }}</div>
    </Transition>

    <Panel v-if="detail" :title="detail.name" @close="detail = null">
      <img class="detail-image" :src="detail.image" :alt="detail.name" width="506" height="334" />
      <div class="detail-content">
        <h2>{{ detail.name }}</h2>
        <ul v-if="detail.parts">
          <li v-for="part of detail.parts" :key="part.name">{{ part.count }} × {{ part.name }}</li>
        </ul>
        <p v-else>{{ detail.description }}</p>
        <div class="flex items-center justify-between gap-3">
          <Quantity :name="detail.name" v-model="quantity" />
          <button class="btn gold grow" @click="add(detail, quantity)">Add to Cart · {{ money(detail.price * quantity) }}</button>
        </div>
      </div>
    </Panel>
    <Cart v-if="cartOpen" :order="order" v-model:customer="customer" @change="change"
          @browse="browse(category)" @close="cartOpen = false"/>
  </div>
</template>
