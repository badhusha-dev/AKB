import { defineStore } from 'pinia'
import { ref } from 'vue'
import { verify, logout } from '../services/auth.js'
import { supabase } from '../services/supabase.js'

export const useAuth = defineStore('auth', () => {
  const user = ref(null),
    error = ref(''),
    recovery = ref(false)
  supabase?.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') recovery.value = true
    if (!session) {
      user.value = null
      recovery.value = false
    }
  })
  async function check() {
    if (!supabase) return false
    try {
      user.value = await verify()
      error.value = ''
    } catch (e) {
      user.value = null
      error.value = e.message
    }
    return Boolean(user.value)
  }
  async function signOut() {
    await logout()
    user.value = null
  }
  return { user, error, recovery, check, signOut }
})
