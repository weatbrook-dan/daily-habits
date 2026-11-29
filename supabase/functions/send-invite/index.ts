// Supabase Edge Function "send-invite": emails someone an invitation to try
// Daily Habits. Runs on Supabase's servers so the Resend key stays secret.
// It only sends for invites the signed-in person just recorded, and at most
// 20 a day per person, so it can't be used to send spam.
import { createClient } from 'npm:@supabase/supabase-js@2'

const SITE = Deno.env.get('SITE_URL') ?? 'https://habits.weatbrookprayers.com'
const FROM = 'Daily Habits <habits@weatbrookprayers.com>'
const DAILY_LIMIT = 20
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  })

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const { email } = await req.json()
    const to = String(email ?? '').trim().toLowerCase()

    // Act as the signed-in person, so the database's privacy rules apply.
    const key = Deno.env.get('SUPABASE_ANON_KEY') ?? req.headers.get('apikey') ?? ''
    const db = createClient(Deno.env.get('SUPABASE_URL')!, key, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    })
    const { data: auth } = await db.auth.getUser()
    const me = auth?.user
    if (!me) return reply({ error: 'Please sign in.' }, 401)

    // Only send for an invite this person recorded in the last 10 minutes.
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString()
    const { data: invite } = await db
      .from('invites')
      .select('id')
      .eq('invited_by', me.id)
      .eq('email', to)
      .gte('created_at', tenMinutesAgo)
      .limit(1)
      .maybeSingle()
    if (!invite) return reply({ error: 'Invite not found.' }, 404)

    const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
    const { count } = await db
      .from('invites')
      .select('id', { count: 'exact', head: true })
      .eq('invited_by', me.id)
      .gte('created_at', dayAgo)
    if ((count ?? 0) > DAILY_LIMIT) {
      return reply({ error: `You can send up to ${DAILY_LIMIT} invites a day.` }, 429)
    }

    const from = escape(me.email ?? 'Someone')
    const html = `
      <h2>You're invited to Daily Habits</h2>
      <p>${from} has been using Daily Habits to build small, steady habits and thought you might like it too.</p>
      <p>Go to <a href="${SITE}">${SITE.replace('https://', '')}</a>
         and sign in with this email address (${escape(to)}).
         You'll get a sign-in code by email; just type it in.
         Your habits are private to you.</p>
      <p><a href="${SITE}" style="display:inline-block;padding:10px 18px;background:#2f5d7c;color:#fff;border-radius:8px;text-decoration:none;font-weight:bold;">Open Daily Habits</a></p>
      <p style="color:#666;font-size:14px;">On a phone, you can add it to your home screen so it opens like an app.</p>
      <hr style="border:none;border-top:1px solid #ddd;margin:24px 0 12px;">
      <p style="color:#666;font-size:14px;">Questions? Just reply to this email to reach ${from}.</p>`

    const sent = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${Deno.env.get('RESEND_API_KEY')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: FROM,
        to: [to],
        reply_to: me.email,
        subject: `${me.email} invited you to Daily Habits`,
        html,
      }),
    })
    if (!sent.ok) return reply({ error: `Email service error: ${await sent.text()}` }, 502)
    return reply({ ok: true })
  } catch (err) {
    return reply({ error: String(err) }, 500)
  }
})
