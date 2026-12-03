/**
 * Edge Function « expiry-reminders » : e-mails de rappel avant l'expiration des documents
 * et avant les révisions du matériel (J-30, J-7, jour J). À appeler une fois par jour
 * (Supabase Cron) — voir le README.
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

export type DueGearReminder = {
  gear_id: string
  item_id: string
  kind: 'd30' | 'd7' | 'd0'
  due_on: string
  days_left: number
  gear_name: string
  item_label: string
  email: string
  display_name: string | null
}

export type Email = { to: string; subject: string; html: string; text: string; reminders: DueReminder[]; gear: DueGearReminder[] }

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

const dateFr = (iso: string) =>
  new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`))

export function whenLabel(r: Pick<DueReminder, 'days_left'>) {
  if (r.days_left < 0) return 'a expiré hier'
  if (r.days_left === 0) return "expire aujourd'hui"
  if (r.days_left === 1) return 'expire demain'
  return `expire dans ${r.days_left} jours`
}

export function dueLabel(r: Pick<DueGearReminder, 'days_left'>) {
  if (r.days_left < 0) return 'en retard'
  if (r.days_left === 0) return "à faire aujourd'hui"
  if (r.days_left === 1) return 'à faire demain'
  return `à faire dans ${r.days_left} jours`
}

const color = (days: number) => (days <= 0 ? '#be123c' : days <= 7 ? '#b45309' : '#475569')

const row = (title: string, detail: string, days: number) =>
  `<tr><td style="padding:10px 0;border-bottom:1px solid #e2e8f0"><strong style="color:#0b1c36">${esc(title)}</strong><br>` +
  `<span style="color:${color(days)}">${esc(detail)}</span></td></tr>`

const button = (href: string, label: string) =>
  `<a href="${esc(href)}" style="display:inline-block;background:#1d59ae;color:#fff;text-decoration:none;padding:12px 20px;border-radius:12px;font-weight:600;margin:0 8px 8px 0">${esc(label)}</a>`

function subjectFor(docs: DueReminder[], gear: DueGearReminder[]) {
  if (!gear.length) return docs.length === 1 ? `⏰ ${docs[0]!.title} ${whenLabel(docs[0]!)}` : `⏰ ${docs.length} documents de plongée à renouveler`
  if (!docs.length) {
    const g = gear[0]!
    return gear.length === 1 ? `🔧 ${g.item_label} (${g.gear_name}) ${dueLabel(g)}` : `🔧 ${gear.length} entretiens de matériel à prévoir`
  }
  return `⏰ ${docs.length + gear.length} rappels pour vos prochaines plongées`
}

/** Un seul e-mail par personne, listant ses documents puis son matériel concernés. */
export function buildEmails(reminders: DueReminder[], appUrl: string, gearReminders: DueGearReminder[] = []): Email[] {
  const byEmail = new Map<string, { docs: DueReminder[]; gear: DueGearReminder[]; name: string | null }>()
  const entry = (email: string, name: string | null) => {
    const e = byEmail.get(email) ?? { docs: [], gear: [], name }
    byEmail.set(email, e)
    return e
  }
  for (const r of reminders) entry(r.email, r.display_name).docs.push(r)
  for (const g of gearReminders) entry(g.email, g.display_name).gear.push(g)

  const base = appUrl.replace(/\/$/, '')
  return [...byEmail.entries()].map(([to, { docs, gear, name: rawName }]) => {
    docs.sort((a, b) => a.days_left - b.days_left)
    gear.sort((a, b) => a.days_left - b.days_left)
    const name = rawName?.trim() || 'plongeur'
    const subject = subjectFor(docs, gear)
    const docLink = `${base}/documents`
    const gearLink = `${base}/gear`

    const sections: string[] = []
    if (docs.length) {
      sections.push(
        `<p style="margin:0 0 8px">Pensez à renouveler ${docs.length === 1 ? 'ce document' : 'ces documents'} avant votre prochaine plongée :</p>` +
          `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${docs.map((r) => row(r.title, `${whenLabel(r)} (${dateFr(r.expires_on)})`, r.days_left)).join('')}</table>`,
      )
    }
    if (gear.length) {
      sections.push(
        `<p style="margin:${docs.length ? '20px' : '0'} 0 8px">Entretien du matériel :</p>` +
          `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${gear
            .map((g) => row(`${g.item_label} · ${g.gear_name}`, `${dueLabel(g)} (${dateFr(g.due_on)})`, g.days_left))
            .join('')}</table>`,
      )
    }
    const buttons = [docs.length ? button(docLink, 'Ouvrir mes documents') : '', gear.length ? button(gearLink, 'Voir mon matériel') : ''].join('')

    const html = `<!doctype html><html lang="fr"><body style="margin:0;background:#f2f6fa;font-family:-apple-system,Segoe UI,Roboto,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" style="max-width:520px;background:#fff;border-radius:20px;overflow:hidden">
<tr><td style="background:#0b1c36;padding:22px 24px;color:#d4b062;font-size:18px;font-weight:700;letter-spacing:.5px">CARNET DE PLONGÉE</td></tr>
<tr><td style="padding:24px;color:#334155;font-size:15px;line-height:1.5">
<p style="margin:0 0 12px">Bonjour ${esc(name)},</p>
${sections.join('\n')}
<p style="margin:24px 0 0">${buttons}</p>
<p style="margin:16px 0 0;font-size:12px;color:#94a3b8">Vous recevez ce rappel car il est activé dans votre profil. Désactivable dans Profil › Rappels.</p>
</td></tr></table></td></tr></table></body></html>`

    const text = [
      `Bonjour ${name},`,
      ...(docs.length
        ? ['', `Pensez à renouveler ${docs.length === 1 ? 'ce document' : 'ces documents'} avant votre prochaine plongée :`, ...docs.map((r) => `- ${r.title} : ${whenLabel(r)} (${dateFr(r.expires_on)})`)]
        : []),
      ...(gear.length ? ['', 'Entretien du matériel :', ...gear.map((g) => `- ${g.item_label} (${g.gear_name}) : ${dueLabel(g)} (${dateFr(g.due_on)})`)] : []),
      '',
      ...(docs.length ? [`Mes documents : ${docLink}`] : []),
      ...(gear.length ? [`Mon matériel : ${gearLink}`] : []),
    ].join('\n')
    return { to, subject, html, text, reminders: docs, gear }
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
  // Matériel : facultatif (absent si la migration 3 n'est pas encore appliquée)
  const dueGear = await fetchImpl(`${url}/rest/v1/rpc/due_gear_reminders`, { method: 'POST', headers, body: '{}' }).catch(() => null)
  const gearJson: unknown = dueGear?.ok ? await dueGear.json().catch(() => null) : null
  const gear = Array.isArray(gearJson) ? (gearJson as DueGearReminder[]) : []
  const emails = buildEmails(reminders, env('APP_URL') ?? '', gear)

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
    // Journalise : ces rappels ne repartiront plus
    if (email.reminders.length) {
      await fetchImpl(`${url}/rest/v1/document_reminders`, {
        method: 'POST',
        headers: { ...headers, Prefer: 'resolution=ignore-duplicates' },
        body: JSON.stringify(email.reminders.map((r) => ({ document_id: r.document_id, kind: r.kind, expires_on: r.expires_on }))),
      })
    }
    if (email.gear.length) {
      await fetchImpl(`${url}/rest/v1/gear_reminders`, {
        method: 'POST',
        headers: { ...headers, Prefer: 'resolution=ignore-duplicates' },
        body: JSON.stringify(email.gear.map((g) => ({ gear_id: g.gear_id, item_id: g.item_id, kind: g.kind, due_on: g.due_on }))),
      })
    }
    sent++
  }
  return Response.json({ sent, failures })
}

// Démarrage dans le runtime Deno de Supabase (ignoré lors des tests)
type DenoLike = { serve: (h: (req: Request) => Response | Promise<Response>) => void; env: { get: (k: string) => string | undefined } }
const runtime = (globalThis as { Deno?: DenoLike }).Deno
if (runtime) runtime.serve((req) => handler(req, (k) => runtime.env.get(k)))
