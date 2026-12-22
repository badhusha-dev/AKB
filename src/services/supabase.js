import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY
function configured() {
  try {
    const host = new URL(url)
    if (host.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(host.hostname)) return false
    if (!key || key.startsWith('sb_secret_')) return false
    return (
      key.startsWith('sb_publishable_') ||
      JSON.parse(atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'anon'
    )
  } catch {
    return false
  }
}
export const supabase = typeof window !== 'undefined' && configured()
  ? createClient(url, key, {
      auth: {
        // This browser-only app handles recovery on /admin/login. Supabase's
        // default email may open in a different tab from the reset request.
        flowType: 'implicit',
        detectSessionInUrl: false,
        storage: window.sessionStorage,
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null

export async function result(request) {
  const { data, error } = await request
  if (error) throw error
  return data
}

export async function rows(table, fields = '*', sort = 'id') {
  const data = []
  for (let offset = 0; ; offset += 500) {
    const page = await result(
      supabase
        .from(table)
        .select(fields)
        .order(sort)
        .range(offset, offset + 499),
    )
    data.push(...page)
    if (page.length < 500) return data
  }
}

export function resource(table) {
  return {
    list: () => rows(table),
    save: ({ id, ...values }) =>
      result(
        (id == null ? supabase.from(table).insert(values) : supabase.from(table).update(values).eq('id', id))
          .select()
          .single(),
      ),
    remove: (id) => result(supabase.from(table).delete().eq('id', id).select('id').single()),
  }
}
