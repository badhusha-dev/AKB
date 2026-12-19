import { rows, supabase, result, resource } from './supabase.js'
export const team = resource('delivery_people')
export const submit = (payload) => result(supabase.rpc('place_order', { payload }))
export const listOrders = () =>
  rows(
    'orders',
    'id,name,phone,method,delivery_person_id,address,landmark,instructions,scheduled_at,scheduled_until,status,payment,subtotal,discount,delivery_fee,total,currency,archived,created_at,gift_id,gift_awarded,order_items(*)',
  )
export function amend(id, patch, expected) {
  let query = supabase.from('orders').update(patch).eq('id', id).eq('status', expected.status)
  if ('delivery_person_id' in patch) {
    query = expected.delivery_person_id
      ? query.eq('delivery_person_id', expected.delivery_person_id)
      : query.is('delivery_person_id', null)
  }
  return result(query.select('id').maybeSingle())
}
