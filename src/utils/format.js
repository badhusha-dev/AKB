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
export function clock(time, locale = 'en-IN') {
  const [hour, minute] = time.split(':')
  if (locale === 'ta-IN') {
    return new Intl.DateTimeFormat(locale, {
      timeZone: 'UTC', hour: 'numeric', minute: '2-digit', hour12: true,
    }).format(new Date(Date.UTC(2000, 0, 1, Number(hour), Number(minute))))
  }
  return (Number(hour) % 12 || 12) + ':' + minute + (Number(hour) < 12 ? ' AM' : ' PM')
}

// Slot strings are already local restaurant time, independent of the customer device.
export function timeRange(start, end, locale) {
  const from = clock(start.slice(11), locale)
  return end ? from + ' – ' + clock(end.slice(11), locale) : from
}

export function datedRange(start, end) {
  return start.slice(0, 10) + ' · ' + timeRange(start, end)
}

export const when = (value, end) =>
  value ? datedRange(localTime(value), end && localTime(end)) : 'As soon as possible'

export function bookingDay(slot, now, locale = 'en-IN') {
  const date = slot.slice(0, 10)
  if (date === localTime(now).slice(0, 10)) return 'Today'
  if (date === localTime(now + 86400000).slice(0, 10)) return 'Tomorrow'
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC',
  }).format(new Date(date))
}
export function phone(number) {
  const digits = String(number || '').replace(/\D/g, '')
  return digits.length === 10 ? '91' + digits : digits
}
export function callNumbers({ phone: primary, secondary }) {
  return [...new Set([primary, secondary].map(phone).filter(Boolean))]
}
export const link = (value) => (/^https:\/\//i.test(value || '') ? value : undefined)
export const payments = ['Unpaid', 'Paid', 'Refunded']
export const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
