import { result, rows, supabase } from './supabase.js'
export const combos = {
  list: () => rows('combos', '*,combo_items(product_id,qty)'),
  save: ({ combo_items, ...item }) => result(supabase.rpc('save_combo', { item, parts: combo_items })),
}
