<script setup>
import { ChevronDown, ShoppingBag } from 'lucide-vue-next'
import { lowestComboPrice } from '../menu.js'
import Icon from './Icon.vue'
defineEmits(['menu', 'combos'])
</script>

<template>
  <section class="hero" aria-labelledby="headline">
    <div class="hero-stage">
      <div class="feast">
        <picture>
          <source media="(max-width: 840px)" srcset="/images/hero-small.webp">
          <img fetchpriority="high" src="/images/hero.webp" width="1536" height="1024"
               alt="Grilled shawarma wraps, a crispy fried chicken burger and loaded fries">
        </picture>
        <a class="price-stamp" href="#menu" @click.prevent="$emit('combos')" :aria-label="'View combos from ₹' + lowestComboPrice">
          <svg class="stamp-shape" viewBox="0 0 150 150" fill="none" aria-hidden="true">
            <defs>
              <filter id="paint"><feTurbulence baseFrequency=".33" numOctaves="3" result="noise" />
                <feDisplacementMap in="SourceGraphic" in2="noise" scale="6" xChannelSelector="R" yChannelSelector="B" />
              </filter>
            </defs>
            <g filter="url(#paint)">
              <circle cx="75" cy="75" r="66" fill="#e73320" />
              <path d="M15 93A61 61 0 0 1 86 9M90 8a68 68 0 0 1 51 73M137 98A68 68 0 0 1 16 112" stroke="#ed3924" stroke-width="6"/>
              <path d="M5 72Q8 18 60 5M64 4q42-4 66 29M133 35q37 69-28 102M71 146q-39-1-60-44" stroke="#f53a23" stroke-width="2.5"/>
            </g>
          </svg>
          <span>Combos<br>from</span>
          <strong><small>₹</small>{{ lowestComboPrice }}</strong>
        </a>
      </div>
      <div class="hero-inner wrap">
        <div class="hero-copy">
          <p class="tagline">Taste The Real Combo!<Icon name="rays" :size="24"/></p>
          <h1 id="headline">
            <span>Big Flavours.</span>
            <span>Bigger Combos.</span>
            <svg class="swash" viewBox="0 0 320 23" preserveAspectRatio="none" aria-hidden="true">
              <path fill="currentColor" d="M2 18Q95 0 269 2l-15 1 32 1-10 1 40 4-11 1 15 2-29-1 6 2c-66-5-186-5-292 9l24-6-27 4Z"/>
              <path fill="currentColor" d="M47 22Q187 1 313 15q-129-10-266 7M8 15q48-9 106-12L65 9Z"/>
            </svg>
          </h1>
          <p class="hero-sub">Delicious shawarma, crispy chicken and irresistible combos delivered to your doorstep.</p>
          <div class="hero-actions flex items-center gap-3">
            <a href="#menu" class="btn gold" @click.prevent="$emit('menu')">
              <ShoppingBag :size="19" :stroke-width="2.3" /> Order Now
            </a>
            <a href="#menu" class="btn outline-btn" @click.prevent="$emit('menu')">
              Explore Menu <ChevronDown :size="18" />
            </a>
          </div>
          <p class="delivery flex items-center gap-2">
            <Icon name="delivery" :size="25"/> Door Delivery Available
          </p>
        </div>
      </div>
    </div>
  </section>
</template>
