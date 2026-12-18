import test from 'node:test'
import assert from 'node:assert/strict'
import { pending, statusLabel, statusOptions } from '../src/utils/orderStatus.js'
import { ordersCSV } from '../src/utils/export.js'

for (const [method, dispatch, done] of [
  ['delivery', 'Out for Delivery', 'Delivered'],
  ['pickup', 'Ready for Pickup', 'Picked Up'],
]) {
  test(method + ' follows its own order steps and retains the reporting value', () => {
    const row = { method, status: pending, order_items: [] }
    assert.equal(statusLabel(row), 'Pending')
    for (const next of ['Confirmed', 'Preparing', dispatch, 'Completed']) {
      assert.deepEqual(statusOptions(row), [row.status, next, 'Cancelled'])
      row.status = next
    }
    assert.equal(statusLabel(row), done)
    assert.ok(ordersCSV([row]).includes('"' + done + '"'))
    assert.deepEqual(statusOptions(row), ['Completed'])
    assert.deepEqual(statusOptions({ method, status: 'Cancelled' }), ['Cancelled'])
  })
}
