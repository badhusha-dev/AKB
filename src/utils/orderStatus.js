// Keep the stored Supabase values for confirmation, gifts and revenue reporting.
export const pending = 'Awaiting WhatsApp Confirmation'
const delivery = [pending, 'Confirmed', 'Preparing', 'Out for Delivery', 'Completed']
const pickup = [pending, 'Confirmed', 'Preparing', 'Ready for Pickup', 'Completed']

export function statusLabel({ status, method }) {
  if (status === pending) return 'Pending'
  if (status === 'Completed') return method === 'pickup' ? 'Picked Up' : 'Delivered'
  return status
}

export const statusLabels = [
  'Pending', 'Confirmed', 'Preparing', 'Out for Delivery', 'Ready for Pickup',
  'Delivered', 'Picked Up', 'Cancelled',
]

export function statusOptions({ status, method }) {
  if (status === 'Cancelled' || status === 'Completed') return [status]
  const steps = method === 'pickup' ? pickup : delivery
  const index = steps.indexOf(status)
  // Older orders could be assigned the other method's dispatch step.
  return [status, index < 0 ? 'Completed' : steps[index + 1], 'Cancelled']
}
