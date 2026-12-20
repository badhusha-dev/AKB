import { phone, money, timeRange } from '../utils/format.js'
import { deliveryNote } from '../utils/pricing.js'
import { i18n } from '../i18n.js'
import { statusLabel } from '../utils/orderStatus.js'

export function useWhatsAppWeb() {
  return !/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) && !matchMedia('(pointer: coarse)').matches
}

export function deliveryContactLink(order, person, restaurant, desktop = false) {
  if (order.method !== 'delivery' || order.status === 'Cancelled' || !person?.active ||
      !person.phone || !order.delivery_person_id || person.id !== order.delivery_person_id) return ''
  const text = [
    '🍔 *' + restaurant + '*',
    'Order ID: ' + order.id,
    'Status: ' + statusLabel(order),
    '',
    '🛵 Delivery person: ' + person.name,
    '📱 Mobile: +' + phone(person.phone),
  ].join('\n')
  return messageLink(order.phone, text, desktop)
}

export function whatsapp(receipt, customer, { desktop = false, freeAbove, language = "en" } = {}) {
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
      ? ['📅 Date: ' + customer.slot.slice(0, 10), '⏰ Preferred time range: ' + timeRange(customer.slot, customer.slotEnd, language === "ta" ? "ta-IN" : "en-IN") + ' IST']
      : ['⏰ Time: As soon as possible']),
    ...(customer.instructions ? ['📝 Instructions: ' + customer.instructions] : []),
    ...(receipt.gift_pending ? ['Please check gift eligibility on confirmation.'] : []),
    '',
    'Please confirm my order.',
    '',
    '🙏 Thank you for choosing ' + receipt.restaurant + '!',
  ].join('\n')
  const translated = language === 'ta' ? text.split('\n').map(line => {
    const keys = ['NEW ORDER', 'ORDER DETAILS', 'Grand Total', 'Customer', 'Mobile', 'Order Type', 'Address',
      'Order ID', 'Please check gift eligibility on confirmation.', 'Landmark', 'Date', 'Preferred time range', 'Time', 'Instructions', 'As soon as possible',
      'Door Delivery', 'Self Pickup', 'Please confirm my order.', 'Thank you for choosing',
      'Delivery charges may apply based on distance.', 'Free delivery']
    if (/^\s*\d/.test(line)) return line
    const key = keys.find(candidate => line.replace(/^[^\p{L}]+/u, '').startsWith(candidate))
    if (!key) return line
    const translate = value => i18n.global.t('copy.' + value, {}, { locale: 'ta', default: value })
    const result = line.replace(key, translate(key))
    return key === 'Order Type' || key === 'Time'
      ? result.replace(/: (.+)$/, (_, value) => ': ' + translate(value))
      : result
  }).join('\n') : text
  return messageLink(receipt.whatsapp, translated, desktop)
}

function messageLink(recipient, text, desktop) {
  const number = phone(recipient)
  const destination = desktop
    ? 'https://web.whatsapp.com/send?phone=' + number + '&text='
    : 'https://wa.me/' + number + '?text='
  return destination + encodeURIComponent(text)
}
