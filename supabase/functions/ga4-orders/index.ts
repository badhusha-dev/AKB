import { createClient } from 'npm:@supabase/supabase-js@2'

Deno.serve(async request => {
  const secret = Deno.env.get('GA_WORKER_TOKEN')
  if (request.method !== 'POST' || !secret || request.headers.get('authorization') !== 'Bearer ' + secret)
    return new Response(null, { status: 403 })
  const id = Deno.env.get('GA_MEASUREMENT_ID')
  const apiSecret = Deno.env.get('GA_API_SECRET')
  if (!id || !/^G-[A-Z0-9]+$/.test(id) || !apiSecret)
    return Response.json({ error: 'Measurement Protocol is not configured' }, { status: 503 })
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const { data, error } = await db.rpc('lease_order_analytics')
  if (error) return Response.json({ error: 'Queue unavailable' }, { status: 503 })
  const destination = new URL('https://www.google-analytics.com/mp/collect')
  destination.searchParams.set('measurement_id', id)
  destination.searchParams.set('api_secret', apiSecret)
  let sent = 0
  for (const row of data ?? []) {
    try {
      const params = {
        transaction_id: row.order_id,
        currency: row.currency,
        value: row.value,
        shipping: row.shipping,
        items: row.items,
        ...(row.session_id ? { session_id: row.session_id } : {}),
      }
      const response = await fetch(destination, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        signal: AbortSignal.timeout(5000),
        body: JSON.stringify({
          client_id: row.client_id,
          timestamp_micros: row.timestamp_micros,
          events: [{ name: row.event, params }],
        }),
      })
      if (!response.ok) continue
      const marked = await db.rpc('mark_order_analytics', { target_order: row.order_id, target_event: row.event })
      if (!marked.error) sent++
    } catch { /* Leave failed attempts leased until the next retry. */ }
  }
  return Response.json({ sent, leased: data?.length ?? 0 })
})
