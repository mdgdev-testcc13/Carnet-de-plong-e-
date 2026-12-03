import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { BadgeCheck, ChevronDown, Circle, GraduationCap, Pencil, Plus, Trash2 } from 'lucide-react'
import { useProfile } from '@/hooks/useProfile'
import { useAddSkills, useDeleteSkills, useRenameSkill, useSkills } from '@/hooks/useTraining'
import { errorMessage } from '@/lib/errors'
import { formatInstant } from '@/lib/format'
import { ALL_PREROGATIVES, DEFAULT_OBJECTIVES, nextTrainingLevel, prerogativeFor, PREROGATIVES_DISCLAIMER, TRAINING_LEVELS } from '@/lib/prerogatives'
import type { TrainingSkill } from '@/lib/types'
import { SignatureView } from '@/components/SignaturePad'
import { ValidationSection } from '@/components/ValidationSection'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { ErrorState, Skeleton } from '@/components/ui/Feedback'
import { Input } from '@/components/ui/Field'
import { PageHeader, SectionTitle } from '@/components/ui/PageHeader'
import { useToast } from '@/components/ui/Toast'
import { cn } from '@/components/ui/cn'

export default function TrainingPage() {
  return (
    <div className="flex flex-col gap-6 animate-fade-up">
      <PageHeader back title="Formation" subtitle="Prérogatives et objectifs validés par vos moniteurs" />
      <Prerogatives />
      <Objectives />
    </div>
  )
}

function Prerogatives() {
  const { data: profile } = useProfile()
  const [open, setOpen] = useState(false)
  const p = prerogativeFor(profile?.certification_level)

  return (
    <section>
      <SectionTitle>Mes prérogatives</SectionTitle>
      <div className="card overflow-hidden">
        <div className="bg-gradient-to-br from-ocean-950 via-ocean-800 to-[#1a6fa8] p-5 text-white">
          <p className="flex items-center gap-2 text-sm font-semibold text-lagoon-300">
            <GraduationCap className="size-4" aria-hidden />
            {profile?.certification_level || 'Niveau non renseigné'}
          </p>
          {p ? (
            <>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <Depth label="Encadré" value={p.guided} />
                <Depth label="Autonome" value={p.autonomous} />
              </div>
              <p className="mt-3 text-sm text-white/80">{p.description}</p>
            </>
          ) : (
            <p className="mt-2 text-sm text-white/80">
              Indiquez votre niveau dans le{' '}
              <Link to="/profile" className="font-bold text-white underline">
                profil
              </Link>{' '}
              pour afficher vos profondeurs autorisées.
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="flex w-full items-center justify-between gap-2 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Tous les niveaux
          <ChevronDown className={cn('size-4 transition', open && 'rotate-180')} aria-hidden />
        </button>
        {open && (
          <div className="overflow-x-auto border-t border-slate-100">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-2 font-semibold">Niveau</th>
                  <th className="px-2 py-2 text-right font-semibold">Encadré</th>
                  <th className="px-4 py-2 text-right font-semibold">Autonome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ALL_PREROGATIVES.map((x) => (
                  <tr key={x.id} className={cn(x.id === p?.id && 'bg-ocean-50 font-bold')}>
                    <td className="px-4 py-2 text-slate-800">
                      {x.label} <span className="text-xs font-normal text-slate-400">{x.short}</span>
                    </td>
                    <td className="px-2 py-2 text-right tabular-nums text-slate-700">{x.guided} m</td>
                    <td className="px-4 py-2 text-right tabular-nums text-slate-700">{x.autonomous ? `${x.autonomous} m` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="border-t border-slate-100 px-4 py-3 text-xs text-slate-400">{PREROGATIVES_DISCLAIMER}</p>
      </div>
    </section>
  )
}

function Depth({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="rounded-2xl bg-white/10 p-3">
      <p className="text-xs font-semibold text-ocean-100">{label}</p>
      <p className="text-3xl font-extrabold tabular-nums">{value ? `${value} m` : '—'}</p>
    </div>
  )
}

function Objectives() {
  const toast = useToast()
  const { data: profile } = useProfile()
  const skills = useSkills()
  const add = useAddSkills()
  const [picking, setPicking] = useState(false)

  const levels = useMemo(() => {
    const map = new Map<string, TrainingSkill[]>()
    for (const s of skills.data ?? []) map.set(s.level, [...(map.get(s.level) ?? []), s])
    return [...map.entries()]
  }, [skills.data])
  const suggested = nextTrainingLevel(profile?.certification_level)
  const available = TRAINING_LEVELS.filter((l) => !levels.some(([lvl]) => lvl === l))

  const start = (level: string) =>
    add.mutate(
      { level, labels: DEFAULT_OBJECTIVES[level] ?? [] },
      {
        onSuccess: () => {
          setPicking(false)
          toast.success(`Objectifs du ${level} ajoutés. Faites-les valider au fil des plongées.`)
        },
        onError: (e) => toast.error(errorMessage(e)),
      },
    )

  return (
    <section>
      <SectionTitle
        action={
          levels.length > 0 && available.length > 0 ? (
            <button type="button" onClick={() => setPicking((p) => !p)} className="text-sm font-bold text-ocean-700 hover:underline">
              + Un autre niveau
            </button>
          ) : null
        }
      >
        Objectifs de formation
      </SectionTitle>

      {skills.isPending ? (
        <Skeleton className="h-40" />
      ) : skills.isError ? (
        <ErrorState error={skills.error} onRetry={() => skills.refetch()} />
      ) : (
        <div className="flex flex-col gap-4">
          {(levels.length === 0 || picking) && (
            <div className="card p-4">
              {levels.length === 0 && (
                <p className="mb-3 text-sm text-slate-600">
                  Suivez votre progression : chaque objectif est validé par votre moniteur, qui scanne un QR code et signe sur son téléphone.
                </p>
              )}
              <p className="mb-2 text-sm font-semibold text-slate-700">Quel niveau préparez-vous ?</p>
              <div className="flex flex-wrap gap-2">
                {available.map((l) => (
                  <button
                    key={l}
                    type="button"
                    disabled={add.isPending}
                    onClick={() => start(l)}
                    className={cn(
                      'h-10 rounded-full px-4 text-sm font-semibold transition disabled:opacity-50',
                      l === suggested ? 'bg-ocean-600 text-white hover:bg-ocean-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200',
                    )}
                  >
                    {l}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-slate-400">Une liste d’objectifs vous est proposée, modifiable à volonté.</p>
            </div>
          )}
          {levels.map(([level, list]) => (
            <LevelCard key={level} level={level} skills={list} />
          ))}
        </div>
      )}
    </section>
  )
}

function LevelCard({ level, skills }: { level: string; skills: TrainingSkill[] }) {
  const toast = useToast()
  const add = useAddSkills()
  const remove = useDeleteSkills()
  const [editing, setEditing] = useState(false)
  const [label, setLabel] = useState('')
  const [confirm, setConfirm] = useState(false)
  const done = skills.filter((s) => s.validated_at).length
  const pct = skills.length ? Math.round((done / skills.length) * 100) : 0

  function onAdd(e: FormEvent) {
    e.preventDefault()
    if (!label.trim()) return
    add.mutate(
      { level, labels: [label], start: Math.max(0, ...skills.map((s) => s.position)) + 1 },
      { onSuccess: () => setLabel(''), onError: (err) => toast.error(errorMessage(err)) },
    )
  }

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center gap-3 p-4">
        <div className="min-w-0 flex-1">
          <p className="text-[17px] font-extrabold text-slate-900">{level}</p>
          <p className="text-sm text-slate-500">
            {done} / {skills.length} objectifs validés
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditing((e) => !e)}
          className={cn('grid size-10 place-items-center rounded-2xl transition', editing ? 'bg-ocean-600 text-white' : 'text-slate-500 hover:bg-slate-100')}
          aria-pressed={editing}
          aria-label="Modifier la liste"
          title="Modifier la liste"
        >
          <Pencil className="size-4" />
        </button>
      </div>
      <div className="mx-4 mb-3 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Progression ${level}`}>
        <div className="h-full rounded-full bg-gradient-to-r from-lagoon-400 to-ocean-500 transition-all" style={{ width: `${pct}%` }} />
      </div>
      <ul className="divide-y divide-slate-100 border-t border-slate-100">
        {skills.map((s) => (
          <SkillRow key={s.id} skill={s} editing={editing} />
        ))}
      </ul>
      {editing && (
        <div className="flex flex-col gap-3 border-t border-slate-100 p-4">
          <form onSubmit={onAdd} className="flex gap-2">
            <Input aria-label="Nouvel objectif" maxLength={160} placeholder="Ajouter un objectif" value={label} onChange={(e) => setLabel(e.target.value)} />
            <Button type="submit" size="icon" aria-label="Ajouter" loading={add.isPending} icon={<Plus className="size-5" />} />
          </form>
          <Button variant="ghost" size="sm" className="self-start text-rose-600" icon={<Trash2 className="size-4" />} onClick={() => setConfirm(true)}>
            Retirer le niveau {level}
          </Button>
        </div>
      )}
      <ConfirmDialog
        open={confirm}
        title={`Retirer le ${level} ?`}
        description="Les objectifs et leurs validations seront supprimés de votre carnet."
        loading={remove.isPending}
        onCancel={() => setConfirm(false)}
        onConfirm={() => remove.mutate(skills.map((s) => s.id), { onSuccess: () => setConfirm(false), onError: (e) => toast.error(errorMessage(e)) })}
      />
    </div>
  )
}

function SkillRow({ skill, editing }: { skill: TrainingSkill; editing: boolean }) {
  const toast = useToast()
  const rename = useRenameSkill()
  const remove = useDeleteSkills()
  const [label, setLabel] = useState(skill.label)
  const [open, setOpen] = useState(false)
  const validated = Boolean(skill.validated_at)

  if (editing) {
    return (
      <li className="flex items-center gap-2 px-4 py-2.5">
        <Input
          aria-label="Objectif"
          maxLength={160}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          onBlur={() => label.trim() && label !== skill.label && rename.mutate({ id: skill.id, label }, { onError: (e) => toast.error(errorMessage(e)) })}
          disabled={validated}
        />
        <button
          type="button"
          onClick={() => remove.mutate([skill.id], { onError: (e) => toast.error(errorMessage(e)) })}
          className="grid size-11 shrink-0 place-items-center rounded-2xl text-slate-400 hover:bg-rose-50 hover:text-rose-600"
          aria-label={`Supprimer « ${skill.label} »`}
        >
          <Trash2 className="size-4" />
        </button>
      </li>
    )
  }

  return (
    <li className="px-4 py-3">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-start gap-3 text-left">
        {validated ? (
          <BadgeCheck className="mt-0.5 size-5 shrink-0 text-emerald-600" aria-label="Validé" />
        ) : (
          <Circle className="mt-0.5 size-5 shrink-0 text-slate-300" aria-label="À valider" />
        )}
        <span className="min-w-0 flex-1">
          <span className={cn('block text-[15px] font-semibold', validated ? 'text-slate-900' : 'text-slate-700')}>{skill.label}</span>
          {validated ? (
            <span className="block text-xs text-slate-500">
              Validé par {skill.validator_name}
              {skill.validator_qualification ? ` (${skill.validator_qualification})` : ''} le {formatInstant(skill.validated_at!)}
            </span>
          ) : (
            <span className="block text-xs text-ocean-700">{open ? 'Fermer' : 'Faire valider'}</span>
          )}
        </span>
      </button>
      {open && (
        <div className="mt-3 pl-8">
          {validated ? (
            <>
              {skill.validation_comment && <p className="mb-2 rounded-xl bg-slate-50 p-3 text-sm text-slate-700 italic">« {skill.validation_comment} »</p>}
              {skill.signature_svg && <SignatureView path={skill.signature_svg} className="h-16 w-full max-w-xs" />}
            </>
          ) : (
            <ValidationSection target={{ skillId: skill.id }} compact />
          )}
        </div>
      )}
    </li>
  )
}
