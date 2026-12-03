import { useEffect, useState, type FormEvent } from 'react'
import { Check, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { useUser } from '@/hooks/useAuth'
import { useProfile, useUpdateProfile } from '@/hooks/useProfile'
import { errorMessage } from '@/lib/errors'
import type { Json } from '@/lib/database.types'
import type { PackingItem } from '@/lib/types'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Feedback'
import { Input } from '@/components/ui/Field'
import { PageHeader } from '@/components/ui/PageHeader'
import { useToast } from '@/components/ui/Toast'
import { cn } from '@/components/ui/cn'

const DEFAULT_ITEMS = [
  'Carte de niveau / brevet',
  'Licence et certificat médical',
  'Carnet de plongée (cette app !)',
  'Masque (+ antibuée)',
  'Tuba',
  'Palmes',
  'Chaussons',
  'Combinaison',
  'Cagoule / gants',
  'Détendeur et octopus',
  'Stab / gilet',
  'Ordinateur de plongée',
  'Plombs / lestage',
  'Parachute de palier',
  'Lampe',
  'Couteau / coupe-fil',
  'Serviette, crème solaire',
  'Eau et en-cas',
]

const id = () => crypto.randomUUID().slice(0, 8)

/** Cases cochées : sur l'appareil seulement (on prépare son sac à un endroit). */
function useChecks(userId: string) {
  const key = `carnet-checklist-${userId}`
  const [checked, setChecked] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? '[]') as string[]
    } catch {
      return []
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(checked))
    } catch {
      /* stockage indisponible */
    }
  }, [key, checked])
  return [checked, setChecked] as const
}

export default function ChecklistPage() {
  const user = useUser()
  const toast = useToast()
  const { data: profile, isPending } = useProfile()
  const update = useUpdateProfile()
  const [checked, setChecked] = useChecks(user.id)
  const [editing, setEditing] = useState(false)
  const [label, setLabel] = useState('')

  const stored = (profile?.packing_list ?? []) as unknown as PackingItem[]
  const items: PackingItem[] = stored.length ? stored : DEFAULT_ITEMS.map((l, i) => ({ id: `d${i}`, label: l }))
  const done = items.filter((i) => checked.includes(i.id)).length

  const saveList = (list: PackingItem[]) =>
    update.mutate({ packing_list: list as unknown as Json }, { onError: (e) => toast.error(errorMessage(e)) })

  function onAdd(e: FormEvent) {
    e.preventDefault()
    if (!label.trim() || items.length >= 100) return
    saveList([...items, { id: id(), label: label.trim().slice(0, 60) }])
    setLabel('')
  }

  const toggle = (itemId: string) => setChecked((c) => (c.includes(itemId) ? c.filter((x) => x !== itemId) : [...c, itemId]))

  return (
    <div className="flex flex-col gap-5 animate-fade-up">
      <PageHeader
        back
        title="Sac de plongée"
        subtitle={isPending ? ' ' : done === items.length ? 'Tout est prêt, bonne plongée !' : `${done} / ${items.length} dans le sac`}
        actions={
          <>
            <Button variant="ghost" size="icon" icon={<RotateCcw className="size-5" />} onClick={() => setChecked([])} aria-label="Tout décocher" title="Tout décocher" />
            <Button
              variant={editing ? 'primary' : 'secondary'}
              size="icon"
              icon={<Pencil className="size-5" />}
              onClick={() => setEditing((e) => !e)}
              aria-pressed={editing}
              aria-label="Modifier la liste"
              title="Modifier la liste"
            />
          </>
        }
      />

      <div className="h-2 overflow-hidden rounded-full bg-slate-200/70" aria-hidden>
        <div className="h-full rounded-full bg-gradient-to-r from-lagoon-400 to-ocean-500 transition-all" style={{ width: `${items.length ? (done / items.length) * 100 : 0}%` }} />
      </div>

      {isPending ? (
        <Skeleton className="h-80" />
      ) : (
        <ul className="card divide-y divide-slate-100 overflow-hidden">
          {items.map((item) => {
            const on = checked.includes(item.id)
            return (
              <li key={item.id} className="flex items-center">
                <button
                  type="button"
                  onClick={() => toggle(item.id)}
                  role="checkbox"
                  aria-checked={on}
                  className="flex min-h-14 flex-1 items-center gap-3 px-4 py-2 text-left transition hover:bg-slate-50"
                >
                  <span
                    className={cn(
                      'grid size-7 shrink-0 place-items-center rounded-lg border-2 transition',
                      on ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-slate-300',
                    )}
                  >
                    {on && <Check className="size-4" strokeWidth={3} aria-hidden />}
                  </span>
                  <span className={cn('text-[15px] font-medium transition', on ? 'text-slate-400 line-through' : 'text-slate-800')}>{item.label}</span>
                </button>
                {editing && (
                  <button
                    type="button"
                    onClick={() => saveList(items.filter((i) => i.id !== item.id))}
                    className="mr-2 grid size-10 place-items-center rounded-2xl text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label={`Retirer « ${item.label} »`}
                  >
                    <Trash2 className="size-4" />
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {editing && (
        <form onSubmit={onAdd} className="flex gap-2">
          <Input aria-label="Nouvel élément" maxLength={60} placeholder="Ajouter un élément" value={label} onChange={(e) => setLabel(e.target.value)} />
          <Button type="submit" size="icon" aria-label="Ajouter" loading={update.isPending} icon={<Plus className="size-5" />} />
        </form>
      )}
      <p className="text-xs text-slate-400">La liste suit votre compte ; les cases cochées restent sur cet appareil.</p>
    </div>
  )
}
