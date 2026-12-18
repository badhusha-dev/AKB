<script setup>
import {
  Home,
  Utensils,
  Flame,
  BadgePercent,
  Phone,
  ShoppingCart,
  ShoppingBag,
  MapPin,
  ArrowUp,
} from 'lucide-vue-next'
import { computed } from 'vue'
import { useCatalog } from '../stores/catalog.js'
import { useCart } from '../stores/cart.js'
import Icon from '../components/Icon.vue'
import Cart from '../components/Cart.vue'
const store = useCatalog(),
  cart = useCart()
const info = computed(() => store.info)
const navigation = [
  ['/', 'Home', Home],
  ['/menu', 'Menu', Utensils],
  ['/combos', 'Special Combos', Flame],
  ['/offers', 'Offers', BadgePercent],
  ['/contact', 'Contact', Phone],
]
const up = () => window.scrollTo({ top: 0, behavior: 'smooth' })
</script>

<template>
  <div id="home" :class="{ 'with-cart': cart.order.count }">
    <RouterLink v-if="store.offers.length" to="/offers" class="offer block"
      >{{ store.offers[0].title }} →</RouterLink
    >
    <header class="site-header">
      <div class="wrap flex items-center justify-between">
        <RouterLink class="brand flex items-center" to="/" :aria-label="info.name + ' home'">
          <img :src="info.logo" alt="" width="58" height="62" />
          <span
            >{{ info.name.split(' ')[0] }}<small>{{ info.name.split(' ').slice(1).join(' ') }}</small></span
          >
        </RouterLink>
        <nav aria-label="Main navigation">
          <RouterLink
            v-for="[path, title] in navigation"
            :key="path"
            :to="path"
            exact-active-class="current"
            >{{ title }}</RouterLink
          >
        </nav>
        <div class="header-actions flex items-center">
          <RouterLink to="/contact" class="location items-center gap-2"
            ><MapPin :size="18" />{{ info.address }}</RouterLink
          >
          <a
            class="whatsapp-float"
            :href="'https://wa.me/' + info.whatsapp"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="WhatsApp"
          >
            <Icon name="whatsapp" :size="32" />
          </a>
          <button class="btn gold cart-btn" @click="cart.drawer = true">
            <ShoppingCart :size="19" /> Cart <span class="count">{{ cart.order.count }}</span>
          </button>
        </div>
      </div>
    </header>
    <main>
      <RouterView v-slot="{ Component }">
        <Transition name="page" mode="out-in"><component :is="Component" :key="$route.path" /></Transition>
      </RouterView>
    </main>
    <footer class="wrap flex items-center justify-between gap-4">
      © {{ new Date().getFullYear() }} {{ info.footer }}
      <button class="flex items-center gap-2" @click="up">Back to top <ArrowUp :size="16" /></button>
    </footer>
    <nav class="bottom-nav" aria-label="Mobile navigation">
      <RouterLink v-for="[path, title, icon] in navigation" :key="path" :to="path">
        <component :is="icon" :size="19" />{{ title.replace('Special ', '') }}
      </RouterLink>
    </nav>
    <RouterLink
      v-if="cart.order.count && !['/cart', '/checkout'].includes($route.path)"
      class="mobile-cart btn gold"
      to="/cart"
    >
      <ShoppingBag :size="19" /> {{ cart.order.count }} items · {{ store.fmt(cart.order.total) }}
      <span class="ml-auto">View Cart →</span>
    </RouterLink>
    <Cart v-if="cart.drawer" drawer @close="cart.drawer = false" />
  </div>
</template>
