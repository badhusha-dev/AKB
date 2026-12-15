<script setup>
import { ref } from 'vue'
import { ZoomIn, ZoomOut, Maximize2 } from 'lucide-vue-next'
import { dishes, combos, money, restaurant } from '../menu.js'
import Panel from './Panel.vue'

const posters = [
  { title: 'Food menu', image: '/images/fcshawarma.webp', original: restaurant.posters.singles, items: dishes },
  { title: 'Special combos', image: '/images/combo-2.webp', original: restaurant.posters.combos, items: combos },
]
const selected = ref(null)
const zoom = ref(false)
</script>

<template>
  <section class="gallery wrap" aria-labelledby="gallery-title">
    <h2 id="gallery-title">Menu <em>gallery</em></h2>
    <div class="grid gap-4 sm:grid-cols-2">
      <button v-for="poster in posters" :key="poster.title" type="button"
              class="poster-link flex items-center text-left" @click="selected = poster; zoom = false">
        <img :src="poster.original || poster.image" loading="lazy" alt="" />
        <span class="grow">{{ poster.title }}<small>View full poster</small></span>
        <Maximize2 :size="20"/>
      </button>
    </div>
    <Panel v-if="selected" :title="selected.title" class="poster-panel" @close="selected = null">
      <button class="icon-btn zoom" :aria-label="zoom ? 'Zoom out' : 'Zoom in'" @click="zoom = !zoom">
        <component :is="zoom ? ZoomOut : ZoomIn" :size="20"/>
      </button>
      <div class="poster-viewport" :class="{ zoomed: zoom }" @click="zoom = !zoom">
        <img v-if="selected.original" :src="selected.original" :alt="selected.title" class="poster" />
        <article v-else class="poster">
          <header class="flex items-center gap-4">
            <img src="/images/chef.webp" alt="" width="64" height="68"/>
            <div><b>AKB Shawarma Spot</b><h2>{{ selected.title }}</h2></div>
          </header>
          <ul>
            <li v-for="item of selected.items" :key="item.id">
              <div class="flex items-center justify-between gap-4"><b>{{ item.name }}</b><strong>{{ money(item.price) }}</strong></div>
              <p v-if="item.parts">{{ item.description }}</p>
            </li>
          </ul>
          <p>{{ restaurant.location }} · +{{ restaurant.phone }}</p>
        </article>
      </div>
    </Panel>
  </section>
</template>
