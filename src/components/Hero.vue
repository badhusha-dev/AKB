<script setup>
import { ChevronDown, ShoppingBag } from 'lucide-vue-next'
import { tr, localized } from '../i18n.js'
import { computed } from 'vue'
import { useCatalog } from '../stores/catalog.js'
const store = useCatalog()
const lowestComboPrice = computed(() =>
  Math.min(...store.menu.filter((p) => p.parts && !p.sold_out).map((p) => p.price)),
)
const headline = computed(() => localized(store.info, "headline").split(/(?<=\.)\s+|\n/))
import Icon from './Icon.vue'
import { datedRange } from '../utils/format.js'
defineEmits(['menu', 'combos'])
</script>

<template>
  <section class="hero" aria-labelledby="headline">
    <div class="hero-stage">
      <div class="feast">
        <picture>
          <source
            v-if="store.info.hero === '/images/hero.webp'"
            media="(max-width: 840px)"
            type="image/avif"
            srcset="/images/hero-mobile.avif"
          />
          <source
            v-if="store.info.hero === '/images/hero.webp'"
            media="(max-width: 840px)"
            srcset="/images/hero-mobile.webp"
          />
          <img
            fetchpriority="high"
            :src="store.info.hero"
            width="1536"
            height="1024"
            alt="Grilled shawarma wraps, a crispy fried chicken burger and loaded fries"
          />
        </picture>
        <a
          v-if="Number.isFinite(lowestComboPrice)"
          class="price-stamp"
          href="/combos"
          @click.prevent="$emit('combos')"
          :aria-label="'View combos from ' + store.fmt(lowestComboPrice)"
        >
          <svg class="stamp-shape" viewBox="0 0 150 150" fill="none" aria-hidden="true">
            <defs>
              <filter id="paint">
                <feTurbulence baseFrequency=".33" numOctaves="3" result="noise" />
                <feDisplacementMap
                  in="SourceGraphic"
                  in2="noise"
                  scale="6"
                  xChannelSelector="R"
                  yChannelSelector="B"
                />
              </filter>
            </defs>
            <g filter="url(#paint)">
              <circle cx="75" cy="75" r="66" fill="#e73320" />
              <path
                d="M15 93A61 61 0 0 1 86 9M90 8a68 68 0 0 1 51 73M137 98A68 68 0 0 1 16 112"
                stroke="#ed3924"
                stroke-width="6"
              />
              <path
                d="M5 72Q8 18 60 5M64 4q42-4 66 29M133 35q37 69-28 102M71 146q-39-1-60-44"
                stroke="#f53a23"
                stroke-width="2.5"
              />
            </g>
          </svg>
          <span>{{ tr("Combos from") }}</span>
          <strong
            ><small>{{ store.fmt(lowestComboPrice) }}</small></strong
          >
        </a>
      </div>
      <div class="hero-inner wrap">
        <div class="hero-copy">
          <p class="tagline">{{ tr(store.info.tagline) }}<Icon name="rays" :size="24" /></p>
          <h1 id="headline">
            <span v-for="(part, i) in headline" :key="i">{{ part }}</span>
            <svg class="swash" viewBox="0 0 320 23" preserveAspectRatio="none" aria-hidden="true">
              <path
                fill="currentColor"
                d="M2 18Q95 0 269 2l-15 1 32 1-10 1 40 4-11 1 15 2-29-1 6 2c-66-5-186-5-292 9l24-6-27 4Z"
              />
              <path fill="currentColor" d="M47 22Q187 1 313 15q-129-10-266 7M8 15q48-9 106-12L65 9Z" />
            </svg>
          </h1>
          <p class="hero-sub">{{ localized(store.info, 'description') }}</p>
          <div class="hero-actions flex items-center gap-3">
            <a href="#menu" class="btn gold" @click.prevent="$emit('menu')">
              <ShoppingBag :size="19" :stroke-width="2.3" /> {{ tr('Order Now') }}
            </a>
            <a href="#menu" class="btn outline-btn" @click.prevent="$emit('menu')">
              {{ tr('Explore Menu') }} <ChevronDown :size="18" />
            </a>
          </div>
          <p v-if="store.schedule" class="delivery flex items-center gap-2">
            <span>{{ tr(store.status) }}</span>
            <template v-if="store.info.delivery && !store.schedule.paused"
              ><Icon name="delivery" :size="25" /> {{ tr("Door Delivery Available") }}</template
            >
          </p>
          <p
            v-if="store.status !== 'Open Now' && store.schedule?.next && !store.schedule.paused"
            class="text-sm mt-1 text-zinc-300"
          >
            {{ tr("Opens At") }} {{ datedRange(store.schedule.next) }} IST
          </p>
        </div>
      </div>
    </div>
  </section>
</template>
