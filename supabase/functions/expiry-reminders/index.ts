/**
 * Edge Function « expiry-reminders » : e-mails de rappel avant l'expiration des documents
 * (J-30, J-7, jour J). À appeler une fois par jour (Supabase Cron) — voir le README.
 *
 * Fichier autonome, sans dépendance : il peut être collé tel quel dans
 * Supabase › Edge Functions › Deploy a new function › Via Editor.
 *
 * Secrets à définir (Edge Functions › Secrets) :
 *   RESEND_API_KEY  clé de l'API Resend (resend.com) — sans elle : simulation, rien n'est envoyé
 *   REMINDER_FROM   expéditeur, ex. « Carnet de plongée <onboarding@resend.dev> »
 *   APP_URL         adresse de l'application, ex. https://utilisateur.github.io/depot/
 *   CRON_SECRET     (conseillé) secret attendu dans l'en-tête « x-cron-secret »
 * SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont fournis automatiquement par Supabase.
 */

export type DueReminder = {
  document_id: string
  kind: 'd30' | 'd7' | 'd0'
  expires_on: string
  days_left: number
  title: string
  category: string
  email: string
  display_name: string | null
}

export type Email = { to: string; subject: string; html: string; text: string; reminders: DueReminder[] }

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

const dateFr = (iso: string) =>
  new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`))

export function whenLabel(r: Pick<DueReminder, 'days_left'>) {
  if (r.days_left < 0) return 'a expiré hier'
  if (r.days_left === 0) return "expire aujourd'hui"
  if (r.days_left === 1) return 'expire demain'
  return `expire dans ${r.days_left} jours`
}

/** Un seul e-mail par personne, listant tous ses documents concernés. */
export function buildEmails(reminders: DueReminder[], appUrl: string): Email[] {
  const byEmail = new Map<string, DueReminder[]>()
  for (const r of reminders) byEmail.set(r.email, [...(byEmail.get(r.email) ?? []), r])

  return [...byEmail.entries()].map(([to, list]) => {
    list.sort((a, b) => a.days_left - b.days_left)
    const first = list[0]!
    const name = first.display_name?.trim() || 'plongeur'
    const subject =
      list.length === 1 ? `⏰ ${first.title} ${whenLabel(first)}` : `⏰ ${list.length} documents de plongée à renouveler`
    const link = `${appUrl.replace(/\/$/, '')}/documents`
    const rows = list
      .map(
        (r) =>
          `<tr><td style="padding:10px 0;border-bottom:1px solid #e2e8f0"><strong style="color:#0b1c36">${esc(r.title)}</strong><br>` +
          `<span style="color:${r.days_left <= 0 ? '#be123c' : r.days_left <= 7 ? '#b45309' : '#475569'}">${esc(whenLabel(r))} (${dateFr(r.expires_on)})</span></td></tr>`,
      )
      .join('')
    const html = `<!doctype html><html lang="fr"><body style="margin:0;background:#f2f6fa;font-family:-apple-system,Segoe UI,Roboto,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" style="max-width:520px;background:#fff;border-radius:20px;overflow:hidden">
<tr><td style="background:#0b1c36;padding:22px 24px;color:#d4b062;font-size:18px;font-weight:700;letter-spacing:.5px">CARNET DE PLONGÉE</td></tr>
<tr><td style="padding:24px;color:#334155;font-size:15px;line-height:1.5">
<p style="margin:0 0 12px">Bonjour ${esc(name)},</p>
<p style="margin:0 0 8px">Pensez à renouveler ${list.length === 1 ? 'ce document' : 'ces documents'} avant votre prochaine plongée :</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table>
<p style="margin:24px 0 0"><a href="${esc(link)}" style="display:inline-block;background:#1d59ae;color:#fff;text-decoration:none;padding:12px 20px;border-radius:12px;font-weight:600">Ouvrir mes documents</a></p>
<p style="margin:24px 0 0;font-size:12px;color:#94a3b8">Vous recevez ce rappel car il est activé dans votre profil. Désactivable dans Profil › Rappels.</p>
</td></tr></table></td></tr></table></body></html>`
    const text = [
      `Bonjour ${name},`,
      '',
      `Pensez à renouveler ${list.length === 1 ? 'ce document' : 'ces documents'} avant votre prochaine plongée :`,
      ...list.map((r) => `- ${r.title} : ${whenLabel(r)} (${dateFr(r.expires_on)})`),
      '',
      `Mes documents : ${link}`,
    ].join('\n')
    return { to, subject, html, text, reminders: list }
  })
}

type Env = (key: string) => string | undefined

export async function handler(req: Request, env: Env, fetchImpl: typeof fetch = fetch): Promise<Response> {
  const secret = env('CRON_SECRET')
  if (secret && req.headers.get('x-cron-secret') !== secret) return new Response('Forbidden', { status: 403 })

  const url = env('SUPABASE_URL')
  const key = env('SUPABASE_SERVICE_ROLE_KEY') ?? env('SUPABASE_SECRET_KEY')
  if (!url || !key) return Response.json({ error: 'SUPABASE_URL / clé de service manquantes' }, { status: 500 })
  const headers: Record<string, string> = { apikey: key, 'Content-Type': 'application/json' }
  if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`

  const due = await fetchImpl(`${url}/rest/v1/rpc/due_document_reminders`, { method: 'POST', headers, body: '{}' })
  if (!due.ok) return Response.json({ error: `Lecture impossible (${due.status})`, details: await due.text() }, { status: 502 })
  const reminders = (await due.json()) as DueReminder[]
  const emails = buildEmails(reminders, env('APP_URL') ?? '')

  const resendKey = env('RESEND_API_KEY')
  if (!resendKey) return Response.json({ dryRun: true, emails: emails.map((e) => ({ to: e.to, subject: e.subject })) })

  let sent = 0
  const failures: string[] = []
  for (const email of emails) {
    const res = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: env('REMINDER_FROM') ?? 'Carnet de plongée <onboarding@resend.dev>',
        to: [email.to],
        subject: email.subject,
        html: email.html,
        text: email.text,
      }),
    })
    if (!res.ok) {
      failures.push(`${email.to}: ${res.status}`)
      continue
    }
    // Journalise : ce rappel ne repartira plus
    await fetchImpl(`${url}/rest/v1/document_reminders`, {
      method: 'POST',
      headers: { ...headers, Prefer: 'resolution=ignore-duplicates' },
      body: JSON.stringify(email.reminders.map((r) => ({ document_id: r.document_id, kind: r.kind, expires_on: r.expires_on }))),
    })
    sent++
  }
  return Response.json({ sent, failures })
}

// Démarrage dans le runtime Deno de Supabase (ignoré lors des tests)
type DenoLike = { serve: (h: (req: Request) => Response | Promise<Response>) => void; env: { get: (k: string) => string | undefined } }
const runtime = (globalThis as { Deno?: DenoLike }).Deno
if (runtime) runtime.serve((req) => handler(req, (k) => runtime.env.get(k)))
