import { describe, expect, it, vi } from 'vitest'
import { buildEmails, handler, whenLabel, type DueReminder } from './index'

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
