<script setup>
import { computed, ref } from 'vue'
import { useCatalog } from '../stores/catalog.js'
import { options } from '../views/admin/fields.js'
import { upload } from '../services/storage.js'
const props = defineProps({ field: Array })
const value = defineModel()
const emit = defineEmits(['upload'])
const type = computed(() => props.field[2])
const input = computed(
  () =>
    ({
      money: 'number',
      optionalMoney: 'number',
      optionalNumber: 'number',
      optionalDate: 'date',
      optionalTel: 'tel',
      datetime: 'datetime-local',
    })[type.value] ||
    type.value ||
    'text',
)
const store = useCatalog(),
  pending = ref(''),
  error = ref(''),
  busy = ref(false)
const choices = computed(() => {
  if (['category', 'product'].includes(type.value))
    return store.data[type.value === 'category' ? 'categories' : 'products'].map((r) => [r.id, r.name])
  return options[type.value]
})
async function send(e) {
  const file = e.target.files[0]
  if (!file) return
  busy.value = true
  emit('upload', 1)
  error.value = ''
  try {
    value.value = await upload(file)
  } catch (err) {
    error.value = err.message
  } finally {
    busy.value = false
    emit('upload', -1)
    e.target.value = ''
  }
}
function add() {
  if (pending.value) value.value = [...new Set([...value.value, pending.value])].sort()
  pending.value = ''
}
</script>
<template>
  <label v-if="type === 'check'" class="toggle"
    ><input type="checkbox" v-model="value" />{{ field[1] }}</label
  >
  <div v-else-if="type === 'image'" class="image-field">
    <label
      >{{ field[1]
      }}<input
        type="file"
        accept="image/png,image/jpeg,image/webp,image/avif"
        :disabled="busy"
        @change="send"
    /></label>
    <span v-if="busy">Uploading…</span>
    <span v-if="error" class="error">{{ error }}</span>
    <img v-if="value" :src="value" alt="Current image" />
    <button
      v-if="value && ['image', 'menu_poster', 'combo_poster'].includes(field[0])"
      type="button"
      @click="value = field[3] || null"
    >
      Reset
    </button>
  </div>
  <div v-else-if="['dates', 'times'].includes(type)" class="span-all">
    <label
      >{{ field[1] }} · leave empty for all
      <input :type="type === 'times' ? 'time' : 'date'" v-model="pending" @change="add" />
    </label>
    <div class="actions">
      <button
        v-for="entry of value"
        :key="entry"
        type="button"
        class="btn"
        @click="value = value.filter((x) => x !== entry)"
      >
        {{ entry }} ×
      </button>
    </div>
  </div>
  <label v-else
    >{{ field[1] }}
    <select v-if="choices" v-model="value" required>
      <option value="" disabled>Select…</option>
      <option v-for="[key, label] in choices" :key="key" :value="key">{{ label }}</option>
    </select>
    <textarea v-else-if="type === 'textarea'" rows="3" v-model="value"></textarea>
    <input
      v-else
      :type="input"
      :placeholder="type === 'optionalTel' ? '10 digits or include country code' : undefined"
      v-model="value"
      :step="['money', 'optionalMoney'].includes(type) ? '0.01' : undefined"
      :min="input === 'number' ? 0 : undefined"
      :pattern="input === 'url' ? 'https://.*' : undefined"
      :required="
        ![
          'url',
          'text',
          'optionalMoney',
          'optionalNumber',
          'optionalDate',
          'optionalTel',
          'datetime',
        ].includes(type)
      "
    />
  </label>
</template>
