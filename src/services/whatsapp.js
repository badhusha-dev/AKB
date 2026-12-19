import { phone, money, timeRange } from '../utils/format.js'
import { deliveryNote } from '../utils/pricing.js'

export function whatsapp(receipt, customer, { desktop = false, freeAbove } = {}) {
  const fmt = (value) => money(value, receipt.currency)
  const delivery = customer.method === 'delivery'
  const note = deliveryNote(customer.method, receipt.delivery_fee, receipt.total, freeAbove)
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
    '💰 *Grand Total: ' + fmt(receipt.total) + '*',
    ...(note ? ['🚚 ' + note] : []),
    '',
    '👤 Customer: ' + customer.name,
    '📱 Mobile: ' + phone(customer.phone),
    delivery ? '🛵 Order Type: Door Delivery' : '🏪 Order Type: Self Pickup',
    ...(delivery
      ? ['📍 Address: ' + customer.address, ...(customer.landmark ? ['Landmark: ' + customer.landmark] : [])]
      : []),
    ...(customer.slot
      ? ['📅 Date: ' + customer.slot.slice(0, 10), '⏰ Preferred time range: ' + timeRange(customer.slot, customer.slotEnd) + ' IST']
      : ['⏰ Time: As soon as possible']),
    ...(customer.instructions ? ['📝 Instructions: ' + customer.instructions] : []),
    ...(receipt.gift_pending ? ['Please check gift eligibility on confirmation.'] : []),
    '',
    'Please confirm my order.',
    '',
    '🙏 Thank you for choosing ' + receipt.restaurant + '!',
  ].join('\n')
  const number = phone(receipt.whatsapp)
  const destination = desktop
    ? 'https://web.whatsapp.com/send?phone=' + number + '&text='
    : 'https://wa.me/' + number + '?text='
  return destination + encodeURIComponent(text)
}
