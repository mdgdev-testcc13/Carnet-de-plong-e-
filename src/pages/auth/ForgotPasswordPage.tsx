import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { supabase, appUrl } from '@/lib/supabase'
import { errorMessage } from '@/lib/errors'
import { Button } from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/Field'
import { AuthLayout } from './AuthLayout'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: appUrl('/reset-password') })
    setLoading(false)
    if (error) return setError(errorMessage(error))
    setSent(true)
  }

  return (
    <AuthLayout
      title="Mot de passe oublié"
      subtitle={sent ? 'Si un compte existe, un e-mail vient de vous être envoyé.' : 'Recevez un lien pour en choisir un nouveau.'}
      footer={
        <Link to="/login" className="font-bold text-ocean-700 hover:underline">
          Retour à la connexion
        </Link>
      }
    >
      {sent ? (
        <p className="rounded-2xl bg-lagoon-200/40 px-4 py-3 text-[15px] text-teal-900">
          Ouvrez le lien reçu à <strong>{email}</strong> depuis cet appareil pour définir un nouveau mot de passe.
        </p>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
          <Field label="Adresse e-mail">
            {(p) => <Input {...p} type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} />}
          </Field>
          {error && (
            <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
              {error}
            </p>
          )}
          <Button type="submit" size="lg" loading={loading} disabled={!email}>
            Envoyer le lien
          </Button>
        </form>
      )}
    </AuthLayout>
  )
}
