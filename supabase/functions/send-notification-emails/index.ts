// Delivers pending notification emails. Called fire-and-forget by signed-in clients after
// actions (and optionally on a schedule). Core booking operations never depend on it.
//
// Secrets (server-side only):  RESEND_API_KEY, EMAIL_FROM, APP_URL
// Provided automatically:      SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
import { createClient } from 'npm:@supabase/supabase-js@2'
import { getEmailProvider, renderNotificationEmail } from '../_shared/email.ts'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const url = Deno.env.get('SUPABASE_URL')!
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const appUrl = (Deno.env.get('APP_URL') ?? '').replace(/\/$/, '')
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } })

  // Require a signed-in caller (the gateway also verifies the JWT).
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  const { data: caller } = await admin.auth.getUser(token ?? '')
  if (!caller?.user) return json({ error: 'Unauthorized' }, 401)

  const provider = getEmailProvider()
  const { data: batch, error } = await admin.rpc('claim_pending_emails', { p_limit: 25 })
  if (error) return json({ error: 'Could not load pending emails' }, 500)

  let sent = 0, failed = 0, skipped = 0
  for (const n of batch ?? []) {
    if (!provider.configured || !appUrl) {
      await admin.from('notifications').update({ email_status: 'skipped' }).eq('id', n.id)
      skipped++
      continue
    }
    try {
      const { data: u } = await admin.auth.admin.getUserById(n.user_id)
      const to = u?.user?.email
      if (!to || !u.user.email_confirmed_at) throw new Error('no confirmed email')
      const { html, text } = renderNotificationEmail({ title: n.title, body: n.body, url: appUrl + (n.link ?? '/app/notifications') })
      await provider.send({ to, subject: `Sahaja: ${n.title}`, html, text })
      await admin.from('notifications').update({ email_status: 'sent' }).eq('id', n.id)
      sent++
    } catch (e) {
      // Never log addresses or message bodies; record only the outcome.
      console.error('email delivery failed', n.id, (e as Error).message)
      await admin.from('notifications').update({ email_status: 'failed' }).eq('id', n.id)
      failed++
    }
  }
  return json({ enabled: provider.configured && !!appUrl, provider: provider.name, sent, failed, skipped })
})
