import { trackPageView } from '../services/analytics/index.js'
import { createRouter, createWebHistory } from 'vue-router'
import { useAuth } from '../stores/auth.js'
import { supabase } from '../services/supabase.js'
import CustomerLayout from '../layouts/CustomerLayout.vue'
import Browse from '../views/customer/Browse.vue'
import Cart from '../components/Cart.vue'

const editor = () => import('../views/admin/Editor.vue')
const routes = [
  {
    path: '/',
    component: CustomerLayout,
    children: [
      ...['', 'menu', 'combos', 'contact', 'offers'].map((path) => ({
        path,
        name: path || 'home',
        component: Browse,
      })),
      { path: 'cart', component: Cart },
      { path: 'checkout', component: () => import('../views/customer/Checkout.vue') },
      { path: 'order-success', component: () => import('../views/customer/Success.vue') },
    ],
  },
  { path: '/admin/login', component: () => import('../views/admin/Login.vue') },
  {
    path: '/admin',
    component: () => import('../layouts/AdminLayout.vue'),
    meta: { admin: true },
    children: [
      { path: '', redirect: '/admin/dashboard' },
      { path: 'dashboard', component: () => import('../views/admin/Dashboard.vue') },
      { path: 'analytics', component: () => import('../views/admin/Analytics.vue') },
      ...['products', 'categories', 'combos', 'schedule', 'bookings', 'offers', 'settings'].map((path) => ({
        path,
        component: editor,
        props: { section: path },
      })),
      { path: 'orders', component: () => import('../views/admin/Orders.vue') },
      { path: 'backup', component: () => import('../views/admin/Backup.vue') },
    ],
  },
  { path: '/:pathMatch(.*)*', component: () => import('../views/NotFound.vue') },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, from, saved) {
    return saved || (/^#[a-z][\w-]*$/i.test(to.hash) ? { el: to.hash } : { top: 0 })
  },
})
router.beforeEach(async (to) => {
  if (to.meta.admin && (!supabase || !(await useAuth().check()))) return '/admin/login'
})
router.afterEach((to, _from, failure) => { if (!failure) trackPageView(to.path) })
export default router
