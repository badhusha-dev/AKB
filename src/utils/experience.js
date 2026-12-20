export function greeting(now) {
  const hour = Number(new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata', hour: 'numeric', hourCycle: 'h23',
  }).format(now))
  if (hour < 5 || hour >= 23) return 'late'
  if (hour < 12) return 'morning'
  if (hour < 17) return 'afternoon'
  return 'evening'
}
export function bestSellers(menu, rankings, limit = 6) {
  const available = menu.filter(item => !item.parts && !item.sold_out)
  const sold = new Map(rankings.map(row => [row.product_id, Number(row.quantity)]))
  return available.filter(item => sold.get(item.id) || item.featured)
    .sort((a, b) => (sold.get(b.id) || 0) - (sold.get(a.id) || 0))
    .slice(0, limit).map(item => ({ ...item, bestSeller: !!sold.get(item.id) }))
}
export function recommendations(menu, quantities, recent, rankings = []) {
  const demand = new Map(rankings.map(row => [row.product_id, Number(row.quantity)]))
  const score = item => item.parts.reduce((sum, part) =>
    sum + 100 * Math.min(quantities[part.id] || 0, part.qty) +
    10 * Number(recent.includes(part.id)) + Math.log1p(demand.get(part.id) || 0), 0)
  return menu.filter(item => item.parts && !item.sold_out && item.savings > 0)
    .sort((a, b) => Number(!!b.recommended) - Number(!!a.recommended) || score(b) - score(a) || b.savings - a.savings)
    .slice(0, 3)
}
export function replacements(combo, quantities) {
  return combo.parts.map(part => ({
    ...part, replace: Math.min(quantities[part.id] || 0, part.qty),
  }))
}
export function readPreference(key, fallback) {
  try { return JSON.parse(localStorage.getItem('akb-' + key)) ?? fallback } catch { return fallback }
}
export function savePreference(key, value) {
  try { localStorage.setItem('akb-' + key, JSON.stringify(value)) } catch {}
}
export function recordHistory(value, history, limit = 8) {
  return [value, ...history.filter(entry => entry !== value)].slice(0, limit)
}
