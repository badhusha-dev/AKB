import { menu, money, whatsapp } from './menu.js'

export const storageKey = 'akb-cart'

export function readCart(json) {
  const quantities = {}
  try {
    const saved = JSON.parse(json)
    for (const { id } of menu) {
      // Older carts stored snapshots of products. Always use today's menu price.
      const qty = saved?.[id]?.qty ?? saved?.[id]
      if (Number.isSafeInteger(qty) && qty > 0 && qty <= 999) quantities[id] = qty
    }
  } catch {
    // A broken entry should not prevent the menu from loading.
  }
  return quantities
}

export function summarize(quantities) {
  const lines = menu.filter(item => quantities[item.id] > 0).map(item => {
    const qty = quantities[item.id]
    return { ...item, qty, subtotal: item.price * qty }
  })
  return {
    lines,
    count: lines.reduce((sum, row) => sum + row.qty, 0),
    total: lines.reduce((sum, row) => sum + row.subtotal, 0),
  }
}

export function validateOrder(order, customer) {
  if (!order.lines.length) return 'Add an item before checking out.'
  if (!customer.name?.trim()) return 'Enter your name.'
  if (!/^(?:\+?91)?[6-9]\d{9}$/.test(customer.phone?.replace(/[\s()-]/g, '') ?? '')) {
    return 'Enter a valid 10-digit Indian mobile number.'
  }
  if (!['Door Delivery', 'Self Pickup'].includes(customer.type)) return 'Select an order type.'
  if (customer.type === 'Door Delivery' && !customer.address?.trim()) {
    return 'Enter your delivery address.'
  }
  return ''
}

export function checkoutUrl(order, customer) {
  if (validateOrder(order, customer)) return null
  const delivery = customer.type === 'Door Delivery'
  const lines = order.lines.map((row, index) =>
    `${index + 1}. ${row.name}\n   ${row.qty} × ${money(row.price)} = ${money(row.subtotal)}`
  )
  const message = [
    '🍔 *NEW ORDER – AKB SHAWARMA SPOT*',
    '',
    '━━━━━━━━━━━━━━',
    '🛒 *Order Details*',
    '',
    lines.join('\n\n'),
    '',
    '━━━━━━━━━━━━━━',
    `💰 *Total: ${money(order.total)}*`,
    '',
    '👤 Name: ' + customer.name.trim(),
    '📱 Phone: ' + customer.phone.trim(),
    '🚚 Order Type: ' + customer.type,
    ...(delivery ? ['📍 Address: ' + customer.address.trim()] : []),
    ...(customer.instructions?.trim() ? ['📝 Instructions: ' + customer.instructions.trim()] : []),
    '',
    delivery ? 'Please confirm my order and delivery charges.' : 'Please confirm my order and pickup time.',
    '',
    'Thank you!',
  ].join('\n')
  return whatsapp + '?text=' + encodeURIComponent(message)
}
