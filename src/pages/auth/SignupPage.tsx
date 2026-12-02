import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { MailCheck } from 'lucide-react'
import { supabase, isGoogleAuthEnabled, appUrl } from '@/lib/supabase'
import { errorMessage } from '@/lib/errors'
import { Button } from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/Field'
import { AuthLayout, GoogleIcon } from './AuthLayout'
import { PasswordInput } from './PasswordInput'

export default function SignupPage() {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [sentTo, setSentTo] = useState<string | null>(null)

  const passwordTooShort = password.length > 0 && password.length < 8

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (password.length < 8) return setError('Le mot de passe doit contenir au moins 8 caractères.')
    setError(null)
    setLoading(true)
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { display_name: name.trim() },
        emailRedirectTo: appUrl('/'),
      },
    })
    setLoading(false)
    if (error) return setError(errorMessage(error))
    // Confirmation d'e-mail activée → pas de session tant que l'adresse n'est pas validée
    if (data.session) navigate('/', { replace: true })
    else setSentTo(email.trim())
  }

  if (sentTo) {
    return (
      <AuthLayout title="Vérifiez vos e-mails" subtitle={<>Un lien de confirmation a été envoyé à <strong>{sentTo}</strong>.</>}>
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="grid size-16 place-items-center rounded-3xl bg-lagoon-200/50 text-teal-700">
            <MailCheck className="size-8" />
          </div>
          <p className="text-[15px] text-slate-600">
            Cliquez sur le lien reçu pour activer votre compte, puis revenez vous connecter. Pensez à vérifier vos indésirables.
          </p>
          <Link to="/login" className="font-bold text-ocean-700 hover:underline">
            Retour à la connexion
          </Link>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      title="Créer mon carnet"
      subtitle="Gratuit, privé, et prêt en 30 secondes."
      footer={
        <>
          Déjà inscrit ?{' '}
          <Link to="/login" className="font-bold text-ocean-700 hover:underline">
            Se connecter
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <Field label="Prénom ou pseudo">
          {(p) => <Input {...p} autoComplete="given-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="ex. Camille" />}
        </Field>
        <Field label="Adresse e-mail">
          {(p) => (
            <Input {...p} type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vous@exemple.fr" />
          )}
        </Field>
        <Field label="Mot de passe" hint="8 caractères minimum." error={passwordTooShort ? 'Encore un petit effort : 8 caractères minimum.' : null}>
          {(p) => <PasswordInput {...p} autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />}
        </Field>
        {error && (
          <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" loading={loading} disabled={!email || !password}>
          Créer mon compte
        </Button>
        {isGoogleAuthEnabled && (
          <Button
            variant="secondary"
            size="lg"
            icon={<GoogleIcon />}
            onClick={() => supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: appUrl('/') } })}
          >
            S'inscrire avec Google
          </Button>
        )}
      </form>
    </AuthLayout>
  )
}
