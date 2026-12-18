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
export const when = (value) => (value ? localTime(value).replace('T', ' ') : 'As soon as possible')
export function phone(number) {
  const digits = String(number || '').replace(/\D/g, '')
  return digits.length === 10 ? '91' + digits : digits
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
