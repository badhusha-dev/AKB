<script setup>
import { tr, localized } from "./i18n.js"
import { onErrorCaptured, onUnmounted, ref, watchEffect } from 'vue'
import { AlertTriangle, CircleCheck } from 'lucide-vue-next'
import { useRoute } from 'vue-router'
import { useCatalog } from './stores/catalog.js'
import { useCart } from './stores/cart.js'
import { useAuth } from './stores/auth.js'
import { supabase } from './services/supabase.js'
import './interface.css'

const route = useRoute(),
  store = useCatalog(),
  cart = useCart()
const fatal = ref(false)
onErrorCaptured(() => {
  fatal.value = true
  return false
})
const retry = () => window.location.reload()
if (supabase) {
  useAuth()
  store.refresh()
  onUnmounted(store.listen())
}
watchEffect(() => {
  const info = store.info
  if (!info) return
  document.title =
    info.name + ' | ' + (route.path === '/' ? info.tagline : route.path.split('/').pop().replaceAll('-', ' '))
  document.querySelector('link[rel="icon"]').href = info.logo
  document.querySelector('meta[name="description"]').content = info.description
})
</script>

<template>
  <main v-if="!supabase || fatal || (!store.data && store.error && !store.busy)" class="setup">
    <section>
      <img src="/images/chef.webp" width="76" height="76" alt="" />
      <p class="eyelabel">AKB Shawarma Spot</p>
      <template v-if="!supabase">
        <h1>Setup <em>required</em></h1>
        <p>
          Connect Supabase to load the menu and enable ordering. The owner needs to run the database setup and
          configure both public environment variables.
        </p>
        <code>VITE_SUPABASE_URL<br />VITE_SUPABASE_ANON_KEY</code>
      </template>
      <template v-else>
        <h1>{{ tr("Unable to load") }}</h1>
        <p>
          {{
            fatal
              ? 'Something went wrong loading this page.'
              : 'Check the Supabase connection and database setup.'
          }}
        </p>
        <button class="btn gold" @click="retry">{{ tr("Try again") }}</button>
      </template>
    </section>
  </main>
  <div
    v-else-if="!store.data && route.path !== '/admin/login' && !(route.name === 'home' && store.info)"
    class="wrap loading"
    :aria-label="tr('Loading restaurant')"
    role="status"
  >
    <div class="food-photo"></div>
    <div class="food-grid grid"><div v-for="n in 4" :key="n" class="food-photo"></div></div>
  </div>
  <template v-else>
    <button v-if="store.error" class="offer w-full" @click="store.refresh">
      <AlertTriangle class="inline" :size="18" /> {{ tr("Live data unavailable. Tap to retry.") }}
    </button>
    <RouterView />
    <Transition
      ><div v-if="cart.notice" class="toast flex items-center gap-2" role="status">
        <CircleCheck :size="18" />{{ cart.notice }}
      </div></Transition
    >
  </template>
</template>
