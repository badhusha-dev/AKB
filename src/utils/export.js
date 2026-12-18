import { statusLabel } from './orderStatus.js'

export function download(name, data, csv = false) {
  const url = URL.createObjectURL(
    new Blob([csv ? '\uFEFF' + data : JSON.stringify(data, null, 2)], {
      type: csv ? 'text/csv;charset=utf-8' : 'application/json',
    }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export function ordersCSV(rows) {
  const fields = [
    'id',
    'created_at',
    'scheduled_at',
    'scheduled_until',
    'name',
    'phone',
    'method',
    'address',
    'landmark',
    'instructions',
    'status',
    'payment',
    'currency',
    'subtotal',
    'discount',
    'delivery_fee',
    'total',
    'archived',
    'items',
  ]
  function cell(value) {
    let text = String(value ?? '')
    if (/^\s*[=+@-]/.test(text)) text = "'" + text
    return '"' + text.replaceAll('"', '""') + '"'
  }
  return [
    fields.join(','),
    ...rows.map((row) =>
      fields
        .map((k) =>
          cell(
            k === 'items'
              ? row.order_items.map((i) => i.qty + ' × ' + i.name + ' @ ' + i.unit_price).join(' | ')
              : k === 'status' ? statusLabel(row) : row[k],
          ),
        )
        .join(','),
    ),
  ].join('\r\n')
}
