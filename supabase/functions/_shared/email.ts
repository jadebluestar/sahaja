// Email provider adapter. Add new providers here without touching callers.
export type EmailMessage = { to: string; subject: string; html: string; text: string }
export interface EmailProvider {
  name: string
  configured: boolean
  send(msg: EmailMessage): Promise<void>
}

class ResendProvider implements EmailProvider {
  name = 'resend'
  configured: boolean
  constructor(private apiKey: string | undefined, private from: string | undefined) {
    this.configured = Boolean(apiKey && from)
  }
  async send(msg: EmailMessage) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: this.from, to: [msg.to], subject: msg.subject, html: msg.html, text: msg.text }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!res.ok) throw new Error(`Resend responded ${res.status}`)
  }
}

export function getEmailProvider(): EmailProvider {
  return new ResendProvider(Deno.env.get('RESEND_API_KEY'), Deno.env.get('EMAIL_FROM'))
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

/** Simple branded template: off-white background, blush accent, charcoal text. */
export function renderNotificationEmail(opts: { title: string; body: string | null; url: string }): { html: string; text: string } {
  const html = `<!doctype html><html><body style="margin:0;background:#fbfaf9;font-family:'Source Sans 3',Segoe UI,Roboto,Arial,sans-serif;color:#2a2629">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" style="max-width:520px;background:#ffffff;border:1px solid #ece7e8;border-radius:8px">
<tr><td style="padding:24px 28px 8px"><span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:#b3476c;vertical-align:middle"></span>
<strong style="font-size:18px;margin-left:8px;vertical-align:middle">sahaja</strong></td></tr>
<tr><td style="padding:8px 28px 4px"><h1 style="font-size:20px;margin:0 0 8px">${esc(opts.title)}</h1>
<p style="font-size:15px;line-height:1.55;color:#4a4548;margin:0 0 20px">${esc(opts.body ?? '')}</p>
<a href="${esc(opts.url)}" style="display:inline-block;background:#b3476c;color:#ffffff;text-decoration:none;font-weight:600;padding:10px 18px;border-radius:6px">Open in Sahaja</a></td></tr>
<tr><td style="padding:24px 28px;font-size:12px;color:#6e676b;border-top:1px solid #ece7e8;margin-top:24px">
You're receiving this because you have a Sahaja account. Payments are arranged directly between users during the pilot. In an emergency call 112.</td></tr>
</table></td></tr></table></body></html>`
  const text = `${opts.title}\n\n${opts.body ?? ''}\n\nOpen in Sahaja: ${opts.url}\n`
  return { html, text }
}
