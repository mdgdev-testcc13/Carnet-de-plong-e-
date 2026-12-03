import { describe, expect, it, vi } from 'vitest'
import { buildEmails, dueLabel, handler, whenLabel, type DueGearReminder, type DueReminder } from './index'

const r = (over: Partial<DueReminder>): DueReminder => ({
  document_id: 'doc-1',
  kind: 'd30',
  expires_on: '2027-01-01',
  days_left: 30,
  title: 'Licence 2026',
  category: 'license',
  email: 'alice@x.fr',
  display_name: 'Alice',
  ...over,
})

describe('rappels e-mail', () => {
  it('regroupe par destinataire et trie par urgence', () => {
    const emails = buildEmails(
      [r({}), r({ document_id: 'doc-2', title: 'Certificat <médical>', days_left: 0, kind: 'd0' }), r({ email: 'bob@x.fr', display_name: null })],
      'https://app.example/',
    )
    expect(emails).toHaveLength(2)
    const alice = emails.find((e) => e.to === 'alice@x.fr')!
    expect(alice.subject).toBe('⏰ 2 documents de plongée à renouveler')
    expect(alice.reminders[0]!.title).toBe('Certificat <médical>')
    expect(alice.html).toContain('Certificat &lt;médical&gt;')
    expect(alice.html).toContain('https://app.example/documents')
    expect(alice.text).toContain("expire aujourd'hui")
    expect(emails.find((e) => e.to === 'bob@x.fr')!.subject).toBe('⏰ Licence 2026 expire dans 30 jours')
  })

  it('formule les échéances', () => {
    expect(whenLabel({ days_left: 1 })).toBe('expire demain')
    expect(whenLabel({ days_left: -1 })).toBe('a expiré hier')
  })

  it('refuse un appel sans le secret, simule sans clé Resend, envoie et journalise sinon', async () => {
    const env = (extra: Record<string, string>) => (k: string) => ({ SUPABASE_URL: 'https://p.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'eyJ.x', CRON_SECRET: 's3', ...extra })[k]
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const u = String(url)
      if (u.endsWith('/rpc/due_document_reminders')) return Response.json([r({})])
      return new Response('{}', { status: 200 })
    }) as unknown as typeof fetch

    const forbidden = await handler(new Request('https://f'), env({}), fetchMock)
    expect(forbidden.status).toBe(403)

    const req = () => new Request('https://f', { method: 'POST', headers: { 'x-cron-secret': 's3' } })
    const dry = await (await handler(req(), env({}), fetchMock)).json()
    expect(dry).toEqual({ dryRun: true, emails: [{ to: 'alice@x.fr', subject: '⏰ Licence 2026 expire dans 30 jours' }] })

    const real = await (await handler(req(), env({ RESEND_API_KEY: 're_x' }), fetchMock)).json()
    expect(real).toEqual({ sent: 1, failures: [] })
    const calls = (fetchMock as unknown as ReturnType<typeof vi.fn>).mock.calls.map((c) => String(c[0]))
    expect(calls).toContain('https://api.resend.com/emails')
    expect(calls).toContain('https://p.supabase.co/rest/v1/document_reminders')
  })
})

describe('rappels matériel', () => {
  const g = (over: Partial<DueGearReminder> = {}): DueGearReminder => ({
    gear_id: 'g1',
    item_id: 'rev',
    kind: 'd7',
    due_on: '2027-01-08',
    days_left: 7,
    gear_name: 'Détendeur Mares',
    item_label: 'Révision',
    email: 'alice@x.fr',
    display_name: 'Alice',
    ...over,
  })

  it('combine documents et matériel dans un seul e-mail', () => {
    const [alice, bob] = buildEmails([r({})], 'https://app.example', [g(), g({ email: 'bob@x.fr', display_name: 'Bob', days_left: 0, kind: 'd0' })])
    expect(alice!.subject).toBe('⏰ 2 rappels pour vos prochaines plongées')
    expect(alice!.html).toContain('https://app.example/gear')
    expect(alice!.html).toContain('https://app.example/documents')
    expect(alice!.text).toContain('- Révision (Détendeur Mares) : à faire dans 7 jours')
    expect(bob!.subject).toBe("🔧 Révision (Détendeur Mares) à faire aujourd'hui")
    expect(bob!.html).not.toContain('/documents')
    expect(dueLabel({ days_left: -1 })).toBe('en retard')
  })

  it('envoie et journalise les rappels matériel', async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const u = String(url)
      if (u.endsWith('/rpc/due_document_reminders')) return Response.json([])
      if (u.endsWith('/rpc/due_gear_reminders')) return Response.json([g()])
      return new Response('{}', { status: 200 })
    }) as unknown as typeof fetch
    const env = (k: string) => ({ SUPABASE_URL: 'https://p.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'eyJ.x', RESEND_API_KEY: 're_x' })[k]
    const res = await (await handler(new Request('https://f', { method: 'POST' }), env, fetchMock)).json()
    expect(res).toEqual({ sent: 1, failures: [] })
    const calls = (fetchMock as unknown as ReturnType<typeof vi.fn>).mock.calls.map((c) => String(c[0]))
    expect(calls).toContain('https://p.supabase.co/rest/v1/gear_reminders')
    expect(calls).not.toContain('https://p.supabase.co/rest/v1/document_reminders')
  })

  it('fonctionne sans la fonction matériel (migration 3 absente)', async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const u = String(url)
      if (u.endsWith('/rpc/due_document_reminders')) return Response.json([r({})])
      if (u.endsWith('/rpc/due_gear_reminders')) return new Response('not found', { status: 404 })
      return new Response('{}', { status: 200 })
    }) as unknown as typeof fetch
    const env = (k: string) => ({ SUPABASE_URL: 'https://p.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'eyJ.x' })[k]
    const res = await (await handler(new Request('https://f', { method: 'POST' }), env, fetchMock)).json()
    expect(res.dryRun).toBe(true)
    expect(res.emails).toHaveLength(1)
  })
})
