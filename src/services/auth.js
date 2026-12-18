import { supabase, result } from './supabase.js'
export const login = (email, password) => result(supabase.auth.signInWithPassword({ email, password }))
export const logout = () => result(supabase.auth.signOut({ scope: 'local' }))
export const recover = (email) =>
  result(supabase.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/admin/login' }))
export async function redeemRecovery(hash) {
  // Custom SMTP templates can send a one-time hash. The hosted default
  // template redirects with a recovery session in the URL fragment.
  if (hash.has('recovery')) {
    return result(supabase.auth.verifyOtp({ token_hash: hash.get('recovery'), type: 'recovery' }))
  }
  const access_token = hash.get('access_token')
  const refresh_token = hash.get('refresh_token')
  if (hash.get('type') !== 'recovery' || !access_token || !refresh_token) {
    throw new Error('Invalid password reset link.')
  }
  return result(supabase.auth.setSession({ access_token, refresh_token }))
}
export const updatePassword = (password) => result(supabase.auth.updateUser({ password }))
export async function verify() {
  const { session } = await result(supabase.auth.getSession())
  if (!session) return null
  const { user } = await result(supabase.auth.getUser())
  if (!(await result(supabase.rpc('is_admin')))) {
    await logout()
    throw new Error('Administrator access required.')
  }
  return user
}
