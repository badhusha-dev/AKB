export const money = (amount, currency = 'INR') =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount)

export function localTime(value = new Date()) {
  // Asia/Kolkata, UTC+05:30 year round. Never use the browser's local zone.
  return new Date(new Date(value).getTime() + 330 * 60000).toISOString().slice(0, 16)
}
export const toUTC = (local) => (local ? new Date(local + '+05:30').toISOString() : null)
export function clock(time) {
  const [hour, minute] = time.split(':')
  return (Number(hour) % 12 || 12) + ':' + minute + (Number(hour) < 12 ? ' AM' : ' PM')
}

// Slot strings are already local restaurant time, independent of the customer device.
export function timeRange(start, end) {
  const from = clock(start.slice(11))
  return end ? from + ' – ' + clock(end.slice(11)) : from
}

export function datedRange(start, end) {
  return start.slice(0, 10) + ' · ' + timeRange(start, end)
}

export const when = (value, end) =>
  value ? datedRange(localTime(value), end && localTime(end)) : 'As soon as possible'

const dayFormat = new Intl.DateTimeFormat('en-IN', {
  weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC',
})
export function bookingDay(slot, now) {
  const date = slot.slice(0, 10)
  if (date === localTime(now).slice(0, 10)) return 'Today'
  if (date === localTime(now + 86400000).slice(0, 10)) return 'Tomorrow'
  return dayFormat.format(new Date(date))
}
export function phone(number) {
  const digits = String(number || '').replace(/\D/g, '')
  return digits.length === 10 ? '91' + digits : digits
}
export function callNumbers({ phone: primary, secondary }) {
  return [...new Set([primary, secondary].map(phone).filter(Boolean))]
}
export const link = (value) => (/^https:\/\//i.test(value || '') ? value : undefined)
export const statuses = [
  'Awaiting WhatsApp Confirmation',
  'Confirmed',
  'Preparing',
  'Ready for Pickup',
  'Out for Delivery',
  'Completed',
  'Cancelled',
]
export const payments = ['Unpaid', 'Paid', 'Refunded']
export const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
