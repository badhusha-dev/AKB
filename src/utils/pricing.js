import { phone } from './format.js'

export function catalog(categories, products, combos) {
  const sort = (a, b) =>
    Number(b.featured) - Number(a.featured) || a.position - b.position || a.name.localeCompare(b.name)
  const category = new Map(categories.filter((c) => c.active).map((c) => [c.id, c.name]))
  const dishes = products
    .filter((p) => p.active && category.has(p.category_id))
    .sort(sort)
    .map((p) => ({
      ...p,
      category: category.get(p.category_id),
      kind: 'product',
      list: p.price,
      price: p.sale_price ?? p.price,
    }))
  const byId = new Map(dishes.map((p) => [p.id, p]))
  const deals = combos
    .filter((c) => c.active)
    .sort(sort)
    .map((c) => {
      const parts = c.combo_items.map(({ product_id, qty }) => ({ product: byId.get(product_id), qty }))
      const available = parts.length && parts.every((x) => x.product && !x.product.sold_out)
      const combined = parts.reduce((n, x) => n + (x.product?.price || 0) * x.qty, 0)
      const price = c.sale_price ?? c.price
      return {
        ...c,
        kind: 'combo',
        category: 'Combos',
        price,
        list: c.price,
        sold_out: c.sold_out || !available,
        savings: available ? Math.max(0, combined - price) : 0,
        parts: parts.map((x) => ({ id: x.product?.id, name_ta: x.product?.name_ta, qty: x.qty, name: x.product?.name || 'Unavailable item' })),
      }
    })
  return [...dishes, ...deals]
}

export function readCart(raw) {
  try {
    return Object.fromEntries(
      Object.entries(JSON.parse(raw) || {}).flatMap(([id, q]) => {
        const qty = q?.qty ?? q
        return /^[a-z0-9-]{1,60}$/.test(id) && Number.isInteger(qty) && qty > 0 && qty <= 99
          ? [[id, qty]]
          : []
      }),
    )
  } catch {
    return {}
  }
}

const cents = (value) => Math.round(100 * value)
export function summarize(quantities, menu, settings, promos, method) {
  const lines = Object.entries(quantities).map(([id, qty]) => {
    const item = menu.find((p) => p.id === id) || {
      id,
      name: 'Unavailable item',
      price: 0,
      list: 0,
      sold_out: true,
      image: '/images/chef.webp',
    }
    return { ...item, qty, subtotal: (cents(item.price) * qty) / 100 }
  })
  const count = lines.reduce((n, r) => n + r.qty, 0)
  const subtotal = lines.reduce((n, r) => n + cents(r.list) * r.qty, 0)
  const net = lines.reduce((n, r) => n + cents(r.price) * r.qty, 0)
  const eligible = promos.filter((p) => cents(p.minimum) <= net)
  const reduction = Math.min(
    net,
    Math.max(
      0,
      ...eligible.map((p) =>
        p.kind === 'fixed'
          ? cents(p.amount)
          : p.kind === 'percent'
            ? Math.round((net * cents(p.amount)) / 10000)
            : 0,
      ),
    ),
  )
  const fee =
    count && method === 'delivery' && (!settings.free_above || net - reduction < cents(settings.free_above))
      ? cents(settings.delivery_fee)
      : 0
  return {
    lines,
    count,
    subtotal: subtotal / 100,
    discount: (subtotal - net + reduction) / 100,
    fee: fee / 100,
    total: (net - reduction + fee) / 100,
    minimum: net < cents(settings.minimum),
    unavailable: lines.some((r) => r.sold_out),
    gift: eligible.find((p) => p.kind === 'gift'),
  }
}

export function deliveryNote(method, fee, total, freeAbove) {
  if (method !== 'delivery' || Number(fee) > 0) return ''
  if (freeAbove && Number(total) >= Number(freeAbove)) return 'Free delivery'
  return 'Delivery charges may apply based on distance.'
}

export function checkoutData(order, customer, currency) {
  const delivery = customer.method === 'delivery'
  return {
    name: customer.name.trim(),
    phone: phone(customer.phone),
    method: customer.method,
    address: delivery ? customer.address.trim() : '',
    landmark: delivery ? customer.landmark.trim() : '',
    instructions: customer.instructions.trim(),
    slot: customer.slot || null,
    lines: order.lines.map(({ id, kind, qty, price }) => ({ id, kind, qty, price })),
    total: order.total,
    currency,
  }
}

export function validate(payload, schedule) {
  if (!payload.lines.length) return 'Your cart is empty.'
  if (!payload.name) return 'Enter your name.'
  if (!/^91[6-9]\d{9}$/.test(payload.phone)) return 'Enter a valid 10-digit Indian mobile number.'
  if (payload.method === 'delivery' && !payload.address) return 'Enter a delivery address.'
  if (!schedule || !(payload.slot ? schedule.slots.includes(payload.slot) : schedule.now))
    return 'Select an available time range.'
  return ''
}
