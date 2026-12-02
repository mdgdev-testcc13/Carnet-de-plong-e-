import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { supabase, isGoogleAuthEnabled, appUrl } from '@/lib/supabase'
import { errorMessage } from '@/lib/errors'
import { Button } from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/Field'
import { AuthLayout, GoogleIcon } from './AuthLayout'
import { PasswordInput } from './PasswordInput'

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setLoading(false)
    if (error) return setError(errorMessage(error))
    navigate(from, { replace: true })
  }

  async function signInWithGoogle() {
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: appUrl('/') } })
    if (error) setError(errorMessage(error))
  }

  return (
    <AuthLayout
      title="Bon retour à bord"
      subtitle="Connectez-vous pour retrouver votre carnet."
      footer={
        <>
          Pas encore de compte ?{' '}
          <Link to="/signup" className="font-bold text-ocean-700 hover:underline">
            Créer un compte
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <Field label="Adresse e-mail">
          {(p) => (
            <Input {...p} type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vous@exemple.fr" />
          )}
        </Field>
        <Field label="Mot de passe">
          {(p) => (
            <PasswordInput {...p} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          )}
        </Field>
        <div className="-mt-1 text-right">
          <Link to="/forgot-password" className="text-sm font-semibold text-ocean-700 hover:underline">
            Mot de passe oublié ?
          </Link>
        </div>
        {error && (
          <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" loading={loading} disabled={!email || !password}>
          Se connecter
        </Button>
        {isGoogleAuthEnabled && (
          <>
            <div className="flex items-center gap-3 text-xs font-semibold text-slate-400 uppercase">
              <span className="h-px flex-1 bg-slate-200" /> ou <span className="h-px flex-1 bg-slate-200" />
            </div>
            <Button variant="secondary" size="lg" icon={<GoogleIcon />} onClick={signInWithGoogle}>
              Continuer avec Google
            </Button>
          </>
        )}
      </form>
    </AuthLayout>
  )
}
