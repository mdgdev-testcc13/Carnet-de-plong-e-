import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { supabase } from '@/lib/supabase'
import { errorMessage } from '@/lib/errors'
import { useAuth } from '@/hooks/useAuth'
import { Button } from '@/components/ui/Button'
import { Field } from '@/components/ui/Field'
import { FullPageSpinner } from '@/components/ui/Feedback'
import { useToast } from '@/components/ui/Toast'
import { AuthLayout } from './AuthLayout'
import { PasswordInput } from './PasswordInput'

/** Page atteinte via le lien « mot de passe oublié » reçu par e-mail. */
export default function ResetPasswordPage() {
  const { session, loading: authLoading, clearPasswordRecovery } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  if (authLoading) return <FullPageSpinner />

  if (!session) {
    return (
      <AuthLayout title="Lien expiré" subtitle="Ce lien n'est plus valide ou a déjà été utilisé.">
        <Link to="/forgot-password" className="font-bold text-ocean-700 hover:underline">
          Demander un nouveau lien
        </Link>
      </AuthLayout>
    )
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (password.length < 8) return setError('8 caractères minimum.')
    if (password !== confirm) return setError('Les deux mots de passe ne correspondent pas.')
    setLoading(true)
    const { error } = await supabase.auth.updateUser({ password })
    setLoading(false)
    if (error) return setError(errorMessage(error))
    clearPasswordRecovery()
    toast.success('Mot de passe mis à jour.')
    navigate('/', { replace: true })
  }

  return (
    <AuthLayout title="Nouveau mot de passe" subtitle="Choisissez un mot de passe d'au moins 8 caractères.">
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <Field label="Nouveau mot de passe">
          {(p) => <PasswordInput {...p} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />}
        </Field>
        <Field label="Confirmation">
          {(p) => <PasswordInput {...p} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />}
        </Field>
        {error && (
          <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" loading={loading}>
          Enregistrer
        </Button>
      </form>
    </AuthLayout>
  )
}
