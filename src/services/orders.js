import { rows, supabase, result } from './supabase.js'
export const submit = (payload) => result(supabase.rpc('place_order', { payload }))
export const listOrders = () =>
  rows(
    'orders',
    'id,name,phone,method,address,landmark,instructions,scheduled_at,scheduled_until,status,payment,subtotal,discount,delivery_fee,total,currency,archived,created_at,gift_id,gift_awarded,order_items(*)',
  )
export const amend = (id, patch, expectedStatus) =>
  result(supabase.from('orders').update(patch).eq('id', id).eq('status', expectedStatus).select('id').maybeSingle())
