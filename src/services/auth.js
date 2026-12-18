import { supabase, result } from './supabase.js'
export const login = (email, password) => result(supabase.auth.signInWithPassword({ email, password }))
export const logout = () => result(supabase.auth.signOut({ scope: 'local' }))
export const recover = (email) =>
  result(supabase.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/admin/login' }))
export const redeemRecovery = (token_hash) =>
  result(supabase.auth.verifyOtp({ token_hash, type: 'recovery' }))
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
