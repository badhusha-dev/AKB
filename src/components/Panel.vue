<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { tr } from '../i18n.js'
import { X } from 'lucide-vue-next'

defineProps({ title: String, drawer: Boolean })
defineEmits(['close'])
const modal = ref(null)
onMounted(() => modal.value.showModal())
onBeforeUnmount(() => modal.value.close())
</script>

<template>
  <dialog
    ref="modal"
    :aria-label="title"
    class="panel"
    :class="{ drawer }"
    @cancel.prevent="$emit('close')"
    @click.self="$emit('close')"
  >
    <div class="panel-inner">
      <button
        type="button"
        class="icon-btn panel-close"
        :aria-label="tr('Close {name}', { name: title })"
        @click="$emit('close')"
      >
        <X :size="21" />
      </button>
      <slot />
    </div>
  </dialog>
</template>
