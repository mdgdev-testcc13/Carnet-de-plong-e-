import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { ChevronRight, Download, FolderLock, KeyRound, LogOut, Stamp } from 'lucide-react'
import { useAuth, useUser } from '@/hooks/useAuth'
import { useDisplayName, useProfile, useUpdateProfile } from '@/hooks/useProfile'
import { useDiveLog } from '@/hooks/useDives'
import { supabase } from '@/lib/supabase'
import { errorMessage } from '@/lib/errors'
import { downloadDivesCsv } from '@/lib/export'
import { initials } from '@/lib/format'
import type { Profile } from '@/lib/types'
import { Button } from '@/components/ui/Button'
import { ChipSelect } from '@/components/ui/ChipSelect'
import { Field, Input } from '@/components/ui/Field'
import { FullPageSpinner } from '@/components/ui/Feedback'
import { PageHeader, SectionTitle } from '@/components/ui/PageHeader'
import { useToast } from '@/components/ui/Toast'
import { PasswordInput } from './auth/PasswordInput'

const LEVELS = ['Niveau 1', 'Niveau 2', 'Niveau 3', 'Niveau 4', 'Open Water', 'Advanced OW', 'Rescue', 'Moniteur']

export default function ProfilePage() {
  const { data: profile, isPending } = useProfile()
  if (isPending) return <FullPageSpinner />
  return <ProfileContent key={profile?.updated_at ?? 'none'} profile={profile ?? null} />
}

function ProfileContent({ profile }: { profile: Profile | null }) {
  const user = useUser()
  const { signOut } = useAuth()
  const toast = useToast()
  const name = useDisplayName()
  const update = useUpdateProfile()
  const dives = useDiveLog()

  const [displayName, setDisplayName] = useState(profile?.display_name ?? name)
  const [level, setLevel] = useState(profile?.certification_level ?? '')
  const [club, setClub] = useState(profile?.club ?? '')

  const dirty =
    displayName.trim() !== (profile?.display_name ?? name) ||
    level.trim() !== (profile?.certification_level ?? '') ||
    club.trim() !== (profile?.club ?? '')

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    try {
      await update.mutateAsync({
        display_name: displayName.trim() || null,
        certification_level: level.trim() || null,
        club: club.trim() || null,
      })
      toast.success('Profil mis à jour.')
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <div className="flex flex-col gap-6 animate-fade-up">
      <PageHeader title="Profil" />

      <div className="flex items-center gap-4">
        <span className="grid size-16 shrink-0 place-items-center rounded-full bg-gradient-to-br from-lagoon-400 to-ocean-600 text-xl font-extrabold text-white ring-4 ring-white">
          {initials(name)}
        </span>
        <div className="min-w-0">
          <p className="truncate text-xl font-extrabold text-slate-900">{name}</p>
          <p className="truncate text-[15px] text-slate-500">{user.email}</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <form onSubmit={onSubmit} className="card flex flex-col gap-4 p-5 sm:p-6">
          <h2 className="text-[17px] font-bold">Informations du plongeur</h2>
          <Field label="Nom affiché">
            {(p) => <Input {...p} maxLength={80} value={displayName} onChange={(e) => setDisplayName(e.target.value)} />}
          </Field>
          <Field label="Niveau / brevet principal" optional hint="Affiché sur la couverture de votre passeport.">
            {(p) => <ChipSelect id={p.id} options={LEVELS} value={level} onChange={setLevel} placeholder="ex. Guide de palanquée" />}
          </Field>
          <Field label="Club" optional>
            {(p) => <Input {...p} maxLength={120} value={club} onChange={(e) => setClub(e.target.value)} />}
          </Field>
          <Button type="submit" loading={update.isPending} disabled={!dirty} className="self-start">
            Enregistrer
          </Button>
        </form>

        <div className="flex flex-col gap-6">
          <section>
            <SectionTitle>Raccourcis</SectionTitle>
            <div className="card divide-y divide-slate-100 overflow-hidden">
              <ShortcutLink to="/documents" icon={<FolderLock className="size-5" />} label="Mes documents officiels" />
              <ShortcutLink to="/passport" icon={<Stamp className="size-5" />} label="Mon passeport" />
              <button
                type="button"
                onClick={() => downloadDivesCsv(dives.data ?? [])}
                disabled={!dives.data?.length}
                className="flex w-full items-center gap-3 p-4 text-left text-[15px] font-semibold text-slate-800 transition hover:bg-slate-50 disabled:opacity-50"
              >
                <span className="grid size-10 place-items-center rounded-2xl bg-slate-100 text-slate-600">
                  <Download className="size-5" />
                </span>
                <span className="flex-1">Exporter mon carnet (CSV)</span>
              </button>
            </div>
          </section>

          <ChangePassword />

          <Button variant="secondary" size="lg" icon={<LogOut className="size-5" />} onClick={() => void signOut()}>
            Se déconnecter
          </Button>
        </div>
      </div>
    </div>
  )
}

function ShortcutLink({ to, icon, label }: { to: string; icon: React.ReactNode; label: string }) {
  return (
    <Link to={to} className="flex items-center gap-3 p-4 text-[15px] font-semibold text-slate-800 transition hover:bg-slate-50">
      <span className="grid size-10 place-items-center rounded-2xl bg-ocean-50 text-ocean-600">{icon}</span>
      <span className="flex-1">{label}</span>
      <ChevronRight className="size-5 text-slate-300" aria-hidden />
    </Link>
  )
}

function ChangePassword() {
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (password.length < 8) return toast.error('8 caractères minimum.')
    setLoading(true)
    const { error } = await supabase.auth.updateUser({ password })
    setLoading(false)
    if (error) return toast.error(errorMessage(error))
    toast.success('Mot de passe modifié.')
    setPassword('')
    setOpen(false)
  }

  if (!open) {
    return (
      <Button variant="secondary" size="lg" icon={<KeyRound className="size-5" />} onClick={() => setOpen(true)}>
        Changer de mot de passe
      </Button>
    )
  }

  return (
    <form onSubmit={onSubmit} className="card flex flex-col gap-3 p-5">
      <Field label="Nouveau mot de passe" hint="8 caractères minimum.">
        {(p) => <PasswordInput {...p} autoComplete="new-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />}
      </Field>
      <div className="flex gap-2">
        <Button variant="secondary" className="flex-1" onClick={() => setOpen(false)}>
          Annuler
        </Button>
        <Button type="submit" className="flex-1" loading={loading}>
          Valider
        </Button>
      </div>
    </form>
  )
}
