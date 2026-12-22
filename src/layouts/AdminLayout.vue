<script setup>
import { ref, onUnmounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  PanelLeft,
  LayoutDashboard,
  Utensils,
  Tags,
  Layers,
  ClipboardList,
  Clock,
  CalendarDays,
  TicketPercent,
  Settings,
  Download,
  LogOut,
  Sun,
  Moon,
  ExternalLink,
} from 'lucide-vue-next'
import { useAuth } from '../stores/auth.js'
import { useOrders } from '../stores/orders.js'
import { useCatalog } from '../stores/catalog.js'
import { useCart } from '../stores/cart.js'
import '../admin.css'
const auth = useAuth(),
  orders = useOrders(),
  catalog = useCatalog(),
  cart = useCart(),
  router = useRouter()
const nav = [
  ['dashboard', 'Dashboard', LayoutDashboard],
  ['analytics', 'Analytics', LayoutDashboard],
  ['products', 'Products', Utensils],
  ['categories', 'Categories', Tags],
  ['combos', 'Combos', Layers],
  ['orders', 'All Orders', ClipboardList],
  ['schedule', 'Business Hours', Clock],
  ['bookings', 'Booking Management', CalendarDays],
  ['offers', 'Offers & Promotions', TicketPercent],
  ['settings', 'Website Settings', Settings],
  ['backup', 'Backup & Export', Download],
]
const toggled = ref(false),
  light = ref(false)
try {
  light.value = localStorage.getItem('admin-theme') === 'light'
} catch {}
function theme() {
  light.value = !light.value
  try {
    localStorage.setItem('admin-theme', light.value ? 'light' : 'dark')
  } catch {}
}
async function signOut() {
  try {
    await auth.signOut()
  } catch (e) {
    cart.notify(e.message)
  }
}
watch(
  () => auth.user,
  (user) => {
    if (!user) router.replace('/admin/login')
  },
)
catalog.refresh()
onUnmounted(orders.subscribe())
onUnmounted(() => catalog.refresh())
</script>
<template>
  <div class="admin" :class="{ toggled, light }">
    <button v-if="toggled" class="shade" aria-label="Close sidebar" @click="toggled = false"></button>
    <aside>
      <RouterLink class="admin-brand" to="/"
        ><img :src="catalog.info.logo" alt="" /><span
          >{{ catalog.info.name }}<small>Management</small></span
        ></RouterLink
      >
      <nav>
        <RouterLink
          v-for="[slug, title, icon] in nav"
          :key="slug"
          :title="title"
          :to="'/admin/' + slug"
          @click="toggled = false"
        >
          <component :is="icon" :size="19" /><span>{{ title }}</span>
        </RouterLink>
      </nav>
      <button title="Logout" class="signout" @click="signOut">
        <LogOut :size="19" /><span>Logout</span>
      </button>
    </aside>
    <main>
      <header>
        <button
          class="icon-btn"
          title="Toggle sidebar"
          aria-label="Toggle sidebar"
          @click="toggled = !toggled"
        >
          <PanelLeft :size="21" />
        </button>
        <span>{{ nav.find((n) => $route.path.endsWith('/' + n[0]))?.[1] }}</span>
        <small class="ml-auto" :class="{ live: orders.live }">{{ orders.live ? '● Live' : 'Syncing' }}</small>
        <RouterLink to="/" class="icon-btn" title="View storefront"><ExternalLink :size="18" /></RouterLink>
        <button @click="theme" class="icon-btn" aria-label="Switch theme">
          <component :is="light ? Moon : Sun" :size="19" />
        </button>
      </header>
      <div class="admin-body">
        <button v-if="orders.error" class="error" @click="orders.refresh()">Orders unavailable. Retry</button>
        <RouterView :key="$route.path" />
      </div>
    </main>
  </div>
</template>
