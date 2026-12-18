<script setup>
import { computed, ref } from 'vue'
import { ZoomIn, ZoomOut, Maximize2 } from 'lucide-vue-next'
import { useCatalog } from '../stores/catalog.js'
const store = useCatalog()
import Panel from './Panel.vue'

const posters = computed(() => [
  {
    title: 'Food menu',
    image: '/images/fcshawarma.webp',
    original: store.info.menu_poster,
    items: store.menu.filter((p) => !p.parts),
  },
  {
    title: 'Special combos',
    image: '/images/combo-2.webp',
    original: store.info.combo_poster,
    items: store.menu.filter((p) => p.parts),
  },
])
const selected = ref(null)
const zoom = ref(false)
function openPoster(poster) {
  selected.value = poster
  zoom.value = false
}
</script>

<template>
  <section class="gallery wrap" aria-labelledby="gallery-title">
    <h2 id="gallery-title">Menu <em>gallery</em></h2>
    <div class="grid gap-4 sm:grid-cols-2">
      <button
        v-for="poster in posters"
        :key="poster.title"
        type="button"
        class="poster-link flex items-center text-left"
        @click="openPoster(poster)"
      >
        <img :src="poster.original || poster.image" loading="lazy" alt="" />
        <span class="grow">{{ poster.title }}<small>View full poster</small></span>
        <Maximize2 :size="20" />
      </button>
    </div>
    <Panel v-if="selected" :title="selected.title" class="poster-panel" @close="selected = null">
      <button class="icon-btn zoom" :aria-label="zoom ? 'Zoom out' : 'Zoom in'" @click="zoom = !zoom">
        <component :is="zoom ? ZoomOut : ZoomIn" :size="20" />
      </button>
      <div class="poster-viewport" :class="{ zoomed: zoom }" @click="zoom = !zoom">
        <img v-if="selected.original" :src="selected.original" :alt="selected.title" class="poster" />
        <article v-else class="poster">
          <header class="flex items-center gap-4">
            <img :src="store.info.logo" alt="" width="64" height="68" />
            <div>
              <b>{{ store.info.name }}</b>
              <h2>{{ selected.title }}</h2>
            </div>
          </header>
          <ul>
            <li v-for="item of selected.items" :key="item.id">
              <div class="flex items-center justify-between gap-4">
                <b>{{ item.name }}</b><strong>{{ store.fmt(item.price) }}</strong>
              </div>
              <p v-if="item.parts">{{ item.parts.map((p) => p.qty + ' × ' + p.name).join(' · ') }}</p>
            </li>
          </ul>
          <p>{{ store.info.address }} · +{{ store.info.phone }}</p>
        </article>
      </div>
    </Panel>
  </section>
</template>
