<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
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
        :aria-label="'Close ' + title"
        @click="$emit('close')"
      >
        <X :size="21" />
      </button>
      <slot />
    </div>
  </dialog>
</template>
