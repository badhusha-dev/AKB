<script setup>
import { nextTick, ref } from 'vue'
import { ArrowLeft, ArrowRight, ShoppingBag, Trash2, Store, Bike } from 'lucide-vue-next'
import Panel from './Panel.vue'
import Quantity from './Quantity.vue'
import Icon from './Icon.vue'
import { money, restaurant } from '../menu.js'
import { checkoutUrl, validateOrder } from '../order.js'

const props = defineProps({ order: { type: Object, required: true } })
const customer = defineModel('customer', { type: Object, required: true })
defineEmits(['change', 'close', 'browse'])
const checkingOut = ref(false)
const error = ref('')
const heading = ref(null)

async function switchStep(value) {
  checkingOut.value = value
  error.value = ''
  await nextTick()
  heading.value.focus({ preventScroll: true })
  heading.value.closest('dialog').scrollTo(0, 0)
}

function placeOrder() {
  error.value = validateOrder(props.order, customer.value)
  if (error.value) return
  const url = checkoutUrl(props.order, customer.value)
  if (url) window.open(url, '_blank', 'noopener,noreferrer')
}
</script>

<template>
  <Panel :title="checkingOut ? 'checkout' : 'cart'" drawer @close="$emit('close')">
    <div class="drawer-content flex flex-col">
      <div class="drawer-head flex items-center gap-3">
        <button v-if="checkingOut" type="button" class="icon-btn" aria-label="Back to cart" @click="switchStep(false)">
          <ArrowLeft :size="20"/>
        </button>
        <h2 ref="heading" tabindex="-1">{{ checkingOut ? 'Checkout' : 'Your cart' }}</h2>
        <span v-if="!checkingOut" class="count">{{ order.count }}</span>
      </div>
      <div v-if="!order.count" class="empty-state flex flex-col items-center gap-4 text-center">
        <ShoppingBag :size="46" />
        <h3>Your cart is empty</h3>
        <button class="btn gold" @click="$emit('browse')">Explore Menu <ArrowRight :size="18" /></button>
      </div>
      <template v-else-if="!checkingOut">
        <ul class="grow">
          <li v-for="item in order.lines" :key="item.id" class="cart-line flex gap-3">
            <img :src="item.image" alt="" width="80" height="80" />
            <div class="grow">
              <h3>{{ item.name }}</h3>
              <p>{{ money(item.price) }} each</p>
              <Quantity :model-value="item.qty" :name="item.name" :min="0"
                        @update:model-value="$emit('change', item.id, $event)" />
            </div>
            <div class="flex flex-col items-end justify-between">
              <strong>{{ money(item.subtotal) }}</strong>
              <button type="button" :aria-label="'Remove ' + item.name" class="remove icon-btn"
                      @click="$emit('change', item.id, 0)"><Trash2 :size="17" /></button>
            </div>
          </li>
        </ul>
        <div class="drawer-bottom">
          <p class="total-row">Order total <strong>{{ money(order.total) }}</strong></p>
          <button class="btn gold w-full" @click="switchStep(true)">Checkout <ArrowRight :size="19" /></button>
          <button class="text-link w-full" @click="$emit('browse')">Continue shopping</button>
        </div>
      </template>
      <form v-else class="checkout" novalidate @submit.prevent="placeOrder" @input="error = ''">
        <section class="summary">
          <h3>Order summary</h3>
          <p v-for="item in order.lines" :key="item.id" class="flex items-center justify-between gap-4">
            <span>{{ item.qty }} × {{ item.name }}</span>
            <b>{{ money(item.subtotal) }}</b>
          </p>
          <p class="total-row">Order total <strong>{{ money(order.total) }}</strong></p>
        </section>
        <label>Customer name
          <input v-model="customer.name" autocomplete="name" required maxlength="80" placeholder="Your name">
        </label>
        <label>Mobile number
          <input v-model="customer.phone" autocomplete="tel" required type="tel" maxlength="18" placeholder="10-digit mobile number">
        </label>
        <fieldset>
          <legend>Order type</legend>
          <div class="order-types grid grid-cols-2 gap-2">
            <label v-for="type in ['Door Delivery', 'Self Pickup']" :key="type">
              <input v-model="customer.type" type="radio" name="type" :value="type" class="sr-only">
              <component :is="type === 'Door Delivery' ? Bike : Store" :size="18" /> {{ type }}
            </label>
          </div>
        </fieldset>
        <label v-if="customer.type === 'Door Delivery'">Delivery address
          <textarea v-model="customer.address" autocomplete="street-address" required maxlength="400" rows="2"
                    placeholder="House number, street and landmark"></textarea>
        </label>
        <p v-else class="pickup">Pick up at {{ restaurant.location }}</p>
        <label>Special instructions <span>(optional)</span>
          <textarea v-model="customer.instructions" placeholder="Any requests for the kitchen?" maxlength="300" rows="2"></textarea>
        </label>
        <p v-if="error" role="alert" class="error">{{ error }}</p>
        <button :disabled="!order.count" type="submit" class="btn whatsapp-btn w-full">
          <Icon name="whatsapp" :size="23"/> Place Order on WhatsApp
        </button>
        <p class="fine-print">Send the prefilled message in WhatsApp to request confirmation{{ customer.type === 'Door Delivery' ? ' and delivery charges' : ' and a pickup time' }}.</p>
      </form>
    </div>
  </Panel>
</template>
