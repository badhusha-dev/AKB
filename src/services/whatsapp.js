import { phone, money, timeRange } from '../utils/format.js'

export function whatsapp(receipt, customer) {
  const fmt = (value) => money(value, receipt.currency)
  const delivery = customer.method === 'delivery'
  const text = [
    '🍔 *' + receipt.restaurant.toUpperCase() + '*',
    '',
    '🆕 *NEW ORDER*',
    'Order ID: ' + receipt.id,
    '━━━━━━━━━━━━━━━━',
    '🛒 *ORDER DETAILS*',
    '',
    ...receipt.lines.map((row, i) =>
      [
        i + 1 + '. ' + row.name,
        ...(row.contents ? [row.contents.map((p) => p.qty + ' × ' + p.name).join(', ')] : []),
        '   ' + row.qty + ' × ' + fmt(row.price) + ' = ' + fmt(row.subtotal),
        '',
      ].join('\n'),
    ),
    '━━━━━━━━━━━━━━━━',
    'Subtotal: ' + fmt(receipt.subtotal),
    'Delivery charge: ' + fmt(receipt.delivery_fee),
    'Discount: ' + fmt(receipt.discount),
    '💰 *Grand Total: ' + fmt(receipt.total) + '*',
    '',
    '👤 Customer: ' + customer.name,
    '📱 Mobile: ' + phone(customer.phone),
    '🚚 Order Type: ' + (delivery ? 'Door Delivery' : 'Self Pickup'),
    ...(delivery
      ? ['📍 Address: ' + customer.address, ...(customer.landmark ? ['Landmark: ' + customer.landmark] : [])]
      : []),
    ...(customer.slot
      ? ['📅 Date: ' + customer.slot.slice(0, 10), '⏰ Preferred time range: ' + timeRange(customer.slot, customer.slotEnd) + ' IST']
      : ['Time: As soon as possible']),
    ...(customer.instructions ? ['📝 Instructions: ' + customer.instructions] : []),
    ...(receipt.gift_pending ? ['Please check gift eligibility on confirmation.'] : []),
    '',
    'Please confirm my order.',
    '',
    'Thank you for choosing ' + receipt.restaurant + '!',
  ].join('\n')
  return 'https://wa.me/' + phone(receipt.whatsapp) + '?text=' + encodeURIComponent(text)
}
