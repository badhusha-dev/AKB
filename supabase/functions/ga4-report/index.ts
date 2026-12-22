import { createClient } from 'npm:@supabase/supabase-js@2'
import { GoogleAuth } from 'npm:google-auth-library@10'

const cache = new Map<string, { expires: number; report: unknown }>()
const day = /^\d{4}-\d{2}-\d{2}$/

Deno.serve(async request => {
  const origin = request.headers.get('origin')
  const allowed = (Deno.env.get('GA_REPORT_ORIGINS') || '').split(',').map(value => value.trim())
  if (origin && !allowed.includes(origin)) return new Response(null, { status: 403 })
  const headers = {
    'Access-Control-Allow-Origin': origin || 'null',
    'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  }
  const json = (value: unknown, status = 200) => Response.json(value, { status, headers })
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  const authorization = request.headers.get('authorization')
  if (!authorization?.startsWith('Bearer ')) return json({ error: 'Sign in required' }, 401)
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { authorization } },
  })
  const { data: admin, error } = await db.rpc('is_admin')
  if (error || admin !== true) return json({ error: 'Admin access required' }, 403)
  const property = Deno.env.get('GA_PROPERTY_ID')
  const credentials = Deno.env.get('GA_REPORT_CREDENTIALS')
  if (!property || !/^\d+$/.test(property) || !credentials) return json({ configured: false })
  const body = await request.json().catch(() => ({}))
  const start = body?.from
  const end = body?.through
  const range = Date.parse(end) - Date.parse(start)
  if (typeof start !== 'string' || typeof end !== 'string' || !day.test(start) || !day.test(end) ||
      !Number.isFinite(range) || range < 0 || range > 366 * 86400000)
    return json({ error: 'Choose a valid date range of up to 366 days' }, 400)
  const key = start + '/' + end
  const existing = cache.get(key)
  if (existing && existing.expires > Date.now()) return json(existing.report)
  try {
    const auth = new GoogleAuth({
      credentials: JSON.parse(credentials),
      scopes: ['https://www.googleapis.com/auth/analytics.readonly'],
    })
    const client = await auth.getClient()
    const response = await client.request({
      url: 'https://analyticsdata.googleapis.com/v1beta/properties/' + property + ':runReport',
      method: 'POST',
      data: {
        dateRanges: [{ startDate: start, endDate: end }],
        metrics: ['totalUsers','newUsers','activeUsers','sessions','screenPageViews','engagementRate',
          'userEngagementDuration'].map(name => ({ name })),
        limit: 1,
      },
    })
    const report = { configured: true, refreshedAt: new Date().toISOString(), data: response.data }
    if (cache.size >= 30) cache.delete(cache.keys().next().value!)
    cache.set(key, { expires: Date.now() + 300000, report })
    return json(report)
  } catch {
    return json({ error: 'Google Analytics report unavailable' }, 502)
  }
})
