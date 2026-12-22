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
import { tr, localized, i18n, setLanguage } from '../i18n.js'
import AnalyticsConsent from '../components/AnalyticsConsent.vue'
import { trackEvent } from '../services/analytics/index.js'
import { computed, watch } from 'vue'
import { useCatalog } from '../stores/catalog.js'
import { useCart } from '../stores/cart.js'
import Icon from '../components/Icon.vue'
import Cart from '../components/Cart.vue'
const store = useCatalog(),
  cart = useCart()
const info = computed(() => store.info)
const promo = computed(() => store.offers[0])
watch(() => promo.value?.id, id => {
  if (id) trackEvent('view_promotion', { promotion_id: String(id) })
}, { immediate: true })
const navigation = [
  ['/', 'Home', Home],
  ['/menu', 'Menu', Utensils],
  ['/combos', 'Special Combos', Flame],
  ['/offers', 'Offers', BadgePercent],
  ['/contact', 'Contact', Phone],
]
const mobileNav = [...navigation.slice(0, 3), ['/cart', 'Cart', ShoppingCart], navigation[4]]
const up = () => window.scrollTo({ top: 0, behavior: 'smooth' })
function toggleLanguage() {
  setLanguage(i18n.global.locale.value === 'en' ? 'ta' : 'en')
  trackEvent('language_change')
}
</script>

<template>
  <div id="home" :class="{ 'with-cart': cart.order.count }">
    <RouterLink v-if="promo" to="/offers" class="offer block"
      @click="trackEvent('select_promotion', { promotion_id: String(promo.id) })"
      >{{ localized(store.offers[0], 'title') }} →</RouterLink
    >
    <header class="site-header">
      <div class="wrap flex items-center justify-between">
        <RouterLink class="brand flex items-center" to="/" :aria-label="info.name + ' home'">
          <img :src="info.logo" alt="" width="58" height="62" />
          <span
            >{{ info.name.split(' ')[0] }}<small>{{ info.name.split(' ').slice(1).join(' ') }}</small></span
          >
        </RouterLink>
        <nav :aria-label="tr('Main navigation')">
          <RouterLink
            v-for="[path, title] in navigation"
            :key="path"
            :to="path"
            exact-active-class="current"
            >{{ tr(title) }}</RouterLink
          >
        </nav>
        <div class="header-actions flex items-center">
          <button class="language-switch" aria-label="English / தமிழ்" @click="toggleLanguage">{{ i18n.global.locale.value === 'en' ? 'தமிழ்' : 'English' }}</button>
          <RouterLink to="/contact" class="location items-center gap-2"
            ><MapPin :size="18" />{{ info.address }}</RouterLink
          >
          <a
            class="whatsapp-float"
            :href="'https://wa.me/' + info.whatsapp"
            target="_blank"
            rel="noopener noreferrer"
            :aria-label="tr('WhatsApp')"
          >
            <Icon name="whatsapp" :size="32" />
          </a>
          <button class="btn gold cart-btn" @click="cart.drawer = true">
            <ShoppingCart :size="19" /> {{ tr('Cart') }} <span class="count">{{ cart.order.count }}</span>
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
      <a href="/privacy.html">{{ tr('Privacy') }}</a>
      <button class="flex items-center gap-2" @click="up">{{ tr("Back to top") }} <ArrowUp :size="16" /></button>
    </footer>
    <nav class="bottom-nav" :aria-label="tr('Mobile navigation')">
      <RouterLink v-for="[path, title, icon] in mobileNav" :key="path" :to="path" exact-active-class="current">
        <component :is="icon" :size="19" />{{ tr(title === 'Special Combos' ? 'Combos' : title) }}<span v-if="path === '/cart' && cart.order.count">{{ cart.order.count }}</span>
      </RouterLink>
    </nav>
    <RouterLink
      v-if="cart.order.count && !['/cart', '/checkout'].includes($route.path)"
      class="mobile-cart btn gold"
      to="/cart"
    >
      <ShoppingBag :size="19" /> {{ tr('{count} items', { count: cart.order.count }) }} · {{ store.fmt(cart.order.total) }}
      <span class="ml-auto">{{ tr("View Cart") }} →</span>
    </RouterLink>
    <AnalyticsConsent />
    <Cart v-if="cart.drawer" drawer @close="cart.drawer = false" />
  </div>
</template>
