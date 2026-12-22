<script setup>
import { ref } from 'vue'
import { tr } from '../i18n.js'
import { analyticsEnabled, getConsent, updateConsent } from '../services/analytics/index.js'
const open = ref(!getConsent())
function choose(value) {
  updateConsent(value)
  open.value = false
}
</script>
<template>
  <div v-if="analyticsEnabled" class="analytics-settings">
    <button class="btn" type="button" :aria-expanded="open" @click="open = !open">{{ tr('Analytics preferences') }}</button>
    <section v-if="open" class="analytics-panel" :aria-label="tr('Analytics preferences')">
      <p>{{ tr('Optional analytics helps us improve the menu and checkout. Your order contact details stay with the restaurant.') }}</p>
      <div class="flex flex-wrap gap-2">
        <button class="btn gold" type="button" @click="choose('accepted')">{{ tr('Accept analytics') }}</button>
        <button class="btn" type="button" @click="choose('rejected')">{{ tr('Reject analytics') }}</button>
      </div>
    </section>
  </div>
</template>
<style scoped>
.analytics-settings { position: fixed; z-index: 35; left: 12px; bottom: calc(70px + env(safe-area-inset-bottom)); }
.analytics-settings > button, .analytics-panel { background: #171717; border: 1px solid #525252; }
.analytics-panel { padding: 16px; border-radius: 12px; width: min(360px, calc(100vw - 24px)); margin-top: 8px; }
.analytics-panel p { margin-bottom: 12px; }
.with-cart .analytics-settings { bottom: calc(126px + env(safe-area-inset-bottom)); }
</style>
