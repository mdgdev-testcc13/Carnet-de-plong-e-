import { useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { BellRing, Camera, ChevronRight, Download, FileText, FolderLock, GraduationCap, History, KeyRound, LogOut, Monitor, Moon, Sun, Trash2, Upload, Users } from 'lucide-react'
import { useAuth, useUser } from '@/hooks/useAuth'
import { useDeleteAccount, useDisplayName, useProfile, useUpdateProfile } from '@/hooks/useProfile'
import { usePassport } from '@/hooks/usePassport'
import { exportLogbookPdf } from '@/lib/pdf'
import { Modal } from '@/components/ui/Modal'
import { useDiveLog } from '@/hooks/useDives'
import { supabase } from '@/lib/supabase'
import { errorMessage } from '@/lib/errors'
import { downloadDivesCsv } from '@/lib/export'
import type { Profile } from '@/lib/types'
import { Button } from '@/components/ui/Button'
import { ChipSelect } from '@/components/ui/ChipSelect'
import { Field, Input } from '@/components/ui/Field'
import { FullPageSpinner } from '@/components/ui/Feedback'
import { PageHeader, SectionTitle } from '@/components/ui/PageHeader'
import { useToast } from '@/components/ui/Toast'
import { PasswordInput } from './auth/PasswordInput'
import { chooseLogo, useLogo } from '@/hooks/useLogo'
import { chooseTheme, useTheme } from '@/hooks/useTheme'
import type { ThemeChoice } from '@/lib/theme'
import { DEFAULT_LOGO, LOGOS, type LogoId } from '@/lib/logos'
import { cn } from '@/components/ui/cn'
import { Avatar } from '@/components/Avatar'
import { ClubPicker } from '@/components/ClubPicker'
import { useAvatarPath, useUpdateAvatar } from '@/hooks/useAvatar'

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
  const { data: passport } = usePassport()
  const [pdfBusy, setPdfBusy] = useState(false)

  async function exportPdf() {
    setPdfBusy(true)
    try {
      await exportLogbookPdf({ dives: dives.data ?? [], profile, passport: passport ?? null, displayName: name })
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setPdfBusy(false)
    }
  }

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
        <ProfilePhoto />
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
          <Field label="Club" optional hint="Choisissez votre club dans la liste ou saisissez son nom.">
            {(p) => <ClubPicker id={p.id} value={club} onChange={setClub} />}
          </Field>
          <Button type="submit" loading={update.isPending} disabled={!dirty} className="self-start">
            Enregistrer
          </Button>
        </form>

        <div className="flex flex-col gap-6">
          <AppearanceSection />

          <section>
            <SectionTitle>Raccourcis</SectionTitle>
            <div className="card divide-y divide-slate-100 overflow-hidden">
              <ShortcutLink
                to="/import"
                icon={<History className="size-5" />}
                label={profile?.prior_dives ? `Historique : ${profile.prior_dives} plongées avant ce carnet` : 'Plongées d’avant ce carnet'}
              />
              <ShortcutLink to="/import" icon={<Upload className="size-5" />} label="Importer un tableur (CSV)" />
              <ShortcutLink to="/training" icon={<GraduationCap className="size-5" />} label="Formation et prérogatives" />
              <ShortcutLink to="/buddies" icon={<Users className="size-5" />} label="Mes binômes" />
              <ShortcutLink to="/documents" icon={<FolderLock className="size-5" />} label="Mes documents officiels" />
            </div>
          </section>

          <section>
            <SectionTitle>Exporter</SectionTitle>
            <div className="card divide-y divide-slate-100 overflow-hidden">
              <ActionRow
                icon={<FileText className="size-5" />}
                label="Carnet en PDF"
                hint="Imprimable, avec les visas des moniteurs"
                onClick={exportPdf}
                disabled={!dives.data?.length || pdfBusy}
                busy={pdfBusy}
              />
              <ActionRow
                icon={<Download className="size-5" />}
                label="Carnet en CSV"
                hint="Pour Excel ou Numbers"
                onClick={() => downloadDivesCsv(dives.data ?? [])}
                disabled={!dives.data?.length}
              />
            </div>
          </section>

          <section>
            <SectionTitle>Rappels</SectionTitle>
            <label className="card flex cursor-pointer items-start gap-3 p-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-amber-50 text-amber-600">
                <BellRing className="size-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold text-slate-800">E-mails avant expiration</span>
                <span className="block text-[13px] text-slate-500">
                  Certificat médical, licence, assurance et révisions du matériel : 30 jours, 7 jours et le jour même. Rappels au calendrier : depuis
                  Documents et Matériel.
                </span>
              </span>
              <input
                type="checkbox"
                role="switch"
                className="mt-2 size-5 accent-ocean-600"
                checked={profile?.email_reminders ?? true}
                onChange={(e) =>
                  update.mutate(
                    { email_reminders: e.target.checked },
                    {
                      onSuccess: () => toast.success(e.target.checked ? 'Rappels par e-mail activés.' : 'Rappels par e-mail désactivés.'),
                      onError: (err) => toast.error(errorMessage(err)),
                    },
                  )
                }
              />
            </label>
          </section>

          <ChangePassword />

          <Button variant="secondary" size="lg" icon={<LogOut className="size-5" />} onClick={() => void signOut()}>
            Se déconnecter
          </Button>

          <DeleteAccount />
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

function ActionRow({ icon, label, hint, onClick, disabled, busy }: { icon: React.ReactNode; label: string; hint: string; onClick: () => void; disabled?: boolean; busy?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex w-full items-center gap-3 p-4 text-left transition hover:bg-slate-50 disabled:opacity-50"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-slate-100 text-slate-600">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-slate-800">{busy ? 'Création du PDF…' : label}</span>
        <span className="block text-[13px] text-slate-500">{hint}</span>
      </span>
    </button>
  )
}

/** Suppression définitive du compte (RGPD), avec confirmation explicite. */
function DeleteAccount() {
  const toast = useToast()
  const del = useDeleteAccount()
  const [open, setOpen] = useState(false)
  const [confirm, setConfirm] = useState('')
  const ok = confirm.trim().toUpperCase() === 'SUPPRIMER'

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center justify-center gap-2 self-center rounded-xl px-3 py-2 text-sm font-semibold text-rose-600 hover:bg-rose-50"
      >
        <Trash2 className="size-4" aria-hidden /> Supprimer mon compte
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Supprimer définitivement mon compte ?"
        description="Plongées, photos, tampons, documents et validations seront effacés. Cette action est irréversible."
        footer={
          <>
            <Button variant="secondary" className="flex-1" onClick={() => setOpen(false)} disabled={del.isPending}>
              Annuler
            </Button>
            <Button
              variant="danger"
              className="flex-1"
              disabled={!ok}
              loading={del.isPending}
              onClick={() =>
                del.mutate(undefined, {
                  onSuccess: () => toast.success('Compte supprimé. À bientôt sous l’eau !'),
                  onError: (err) => toast.error(errorMessage(err)),
                })
              }
            >
              Supprimer
            </Button>
          </>
        }
      >
        <p className="mb-3 text-sm text-slate-600">
          Pensez à exporter votre carnet (PDF ou CSV) avant. Pour confirmer, tapez <strong>SUPPRIMER</strong> :
        </p>
        <input className="input" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" aria-label="Confirmation" />
      </Modal>
    </>
  )
}

const THEMES: { id: ThemeChoice; label: string; icon: React.ReactNode }[] = [
  { id: 'light', label: 'Clair', icon: <Sun className="size-5" /> },
  { id: 'dark', label: 'Sombre', icon: <Moon className="size-5" /> },
  { id: 'auto', label: 'Auto', icon: <Monitor className="size-5" /> },
]

/** Thème clair / sombre / comme le téléphone */
function ThemePicker() {
  const theme = useTheme()
  return (
    <div className="mb-5">
      <p className="text-[15px] font-semibold text-slate-800">Thème</p>
      <div role="radiogroup" aria-label="Thème" className="mt-2 grid grid-cols-3 gap-2 rounded-2xl bg-slate-100 p-1">
        {THEMES.map((t) => (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={theme === t.id}
            onClick={() => void chooseTheme(t.id).catch(() => undefined)}
            className={cn(
              'flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition',
              theme === t.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800',
            )}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-xs text-slate-500">« Auto » suit le réglage clair / sombre du téléphone.</p>
    </div>
  )
}

/** Choix du logo de l'application (enregistré dans le compte). */
function AppearanceSection() {
  const current = useLogo()
  const toast = useToast()
  const [saving, setSaving] = useState<LogoId | null>(null)

  async function pick(id: LogoId) {
    if (id === current) return
    setSaving(id)
    try {
      await chooseLogo(id)
      toast.success('Logo mis à jour.')
    } catch {
      toast.info('Logo changé sur cet appareil. Il sera enregistré dans votre compte au prochain essai avec du réseau.')
    } finally {
      setSaving(null)
    }
  }

  return (
    <section>
      <SectionTitle>Apparence</SectionTitle>
      <div className="card p-4">
        <ThemePicker />
        <p className="text-[15px] font-semibold text-slate-800">Logo de l'application</p>
        <div role="radiogroup" aria-label="Logo de l'application" className="mt-3 grid grid-cols-3 gap-2.5">
          {LOGOS.map((logo) => {
            const selected = current === logo.id
            return (
              <button
                key={logo.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => void pick(logo.id)}
                disabled={saving !== null}
                className={cn(
                  'relative flex flex-col items-center gap-2 rounded-2xl border-2 p-2.5 pb-3 text-center transition',
                  selected ? 'border-ocean-500 bg-ocean-50' : 'border-transparent bg-slate-50 hover:bg-slate-100',
                )}
              >
                <img src={logo.src} alt="" className="size-16 drop-shadow-sm sm:size-20" draggable={false} />
                <span className={cn('text-[13px] leading-tight font-semibold', selected ? 'text-ocean-800' : 'text-slate-700')}>{logo.label}</span>
                {logo.id === DEFAULT_LOGO && <span className="text-[10px] font-medium text-slate-400">par défaut</span>}
                {selected && (
                  <span className="absolute top-1.5 right-1.5 grid size-5 place-items-center rounded-full bg-ocean-600 text-[11px] font-bold text-white" aria-hidden>
                    ✓
                  </span>
                )}
              </button>
            )
          })}
        </div>
        <p className="mt-3 text-xs leading-relaxed text-slate-500">
          Le logo change aussitôt dans l'app et suit votre compte sur tous vos appareils. Sur iPhone, l'icône de l'écran d'accueil est fixée au moment
          où l'app y est ajoutée : pour la changer, supprimez l'icône puis rajoutez l'app (Partager › Sur l'écran d'accueil).
        </p>
      </div>
    </section>
  )
}

/** Photo de profil : appareil photo / galerie, recadrée en carré. */
function ProfilePhoto() {
  const toast = useToast()
  const input = useRef<HTMLInputElement>(null)
  const hasPhoto = Boolean(useAvatarPath())
  const update = useUpdateAvatar()

  const run = (file: File | null) =>
    update.mutate(file, {
      onSuccess: (path) => toast.success(path ? 'Photo de profil mise à jour.' : 'Photo de profil retirée.'),
      onError: (err) => toast.error(navigator.onLine ? errorMessage(err) : 'Connexion requise pour changer la photo.'),
    })

  return (
    <div className="flex shrink-0 flex-col items-center gap-1">
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={update.isPending}
        className="group relative rounded-full ring-4 ring-white"
        aria-label={hasPhoto ? 'Changer la photo de profil' : 'Ajouter une photo de profil'}
      >
        <Avatar className={cn('size-20 text-2xl font-extrabold', update.isPending && 'opacity-60')} />
        <span className="absolute -right-1 -bottom-1 grid size-8 place-items-center rounded-full bg-ocean-600 text-white shadow-md ring-2 ring-white transition group-hover:bg-ocean-700">
          <Camera className="size-4" aria-hidden />
        </span>
      </button>
      {hasPhoto && (
        <button type="button" onClick={() => run(null)} disabled={update.isPending} className="text-xs font-semibold text-slate-400 hover:text-rose-600">
          Retirer
        </button>
      )}
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) run(f)
        }}
      />
    </div>
  )
}
