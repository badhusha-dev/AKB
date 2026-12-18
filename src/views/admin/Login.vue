<script setup>
import { ref, watch, onMounted } from 'vue'
import { Eye, EyeOff } from 'lucide-vue-next'
import { useRouter } from 'vue-router'
import { login, recover, redeemRecovery, updatePassword } from '../../services/auth.js'
import { useAuth } from '../../stores/auth.js'
const auth = useAuth(),
  router = useRouter()
const email = ref(''),
  password = ref(''),
  show = ref(false),
  forgot = ref(false),
  busy = ref(false),
  message = ref('')
watch(
  () => auth.recovery,
  () => {
    forgot.value = false
  },
)
onMounted(async () => {
  // The email may open in a different tab from the original reset request.
  const hash = new URLSearchParams(location.hash.slice(1))
  if (!hash.has('recovery') && !hash.has('access_token') && !hash.has('error')) return
  busy.value = true
  await router.replace('/admin/login')
  try {
    await redeemRecovery(hash)
    auth.recovery = await auth.check()
  } catch {
    auth.recovery = false
    auth.error = 'This reset link is invalid or expired. Request a new one.'
  } finally {
    busy.value = false
  }
})
async function submit() {
  busy.value = true
  message.value = auth.error = ''
  try {
    if (forgot.value) {
      await recover(email.value.trim())
      message.value = 'Check your email for a link to choose a new password.'
      return
    }
    if (auth.recovery) {
      await updatePassword(password.value)
      auth.recovery = false
    } else await login(email.value.trim(), password.value)
    if (await auth.check()) await router.replace('/admin/dashboard')
  } catch (e) {
    auth.error = e.message
  } finally {
    busy.value = false
  }
}
function toggleRecovery() {
  forgot.value = !forgot.value
  password.value = ''
  message.value = ''
  auth.error = ''
}
</script>
<template>
  <main class="setup">
    <section>
      <img src="/images/chef.webp" width="64" alt="" />
      <p class="eyelabel">Restaurant management</p>
      <h1>{{ auth.recovery ? 'New password' : forgot ? 'Reset access' : 'Admin login' }}</h1>
      <form class="checkout" @submit.prevent="submit">
        <label v-if="!auth.recovery"
          >Email<input v-model="email" required type="email" autocomplete="username"
        /></label>
        <label v-if="!forgot" class="password"
          >Password
          <input
            v-model="password"
            :type="show ? 'text' : 'password'"
            required
            :autocomplete="auth.recovery ? 'new-password' : 'current-password'"
          />
          <button type="button" :aria-label="show ? 'Hide password' : 'Show password'" @click="show = !show">
            <component :is="show ? EyeOff : Eye" :size="20" />
          </button>
        </label>
        <p v-if="auth.error" role="alert" class="error">{{ auth.error }}</p>
        <p v-if="message">{{ message }}</p>
        <button class="btn gold" :disabled="busy">
          {{
            busy ? 'Please wait…' : auth.recovery ? 'Update password' : forgot ? 'Send reset link' : 'Sign in'
          }}
        </button>
        <button v-if="!auth.recovery" type="button" @click="toggleRecovery">
          {{ forgot ? 'Back to sign in' : 'Forgot password?' }}
        </button>
        <RouterLink class="text-center text-amber-400" to="/">Storefront</RouterLink>
      </form>
    </section>
  </main>
</template>
