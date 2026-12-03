import { useEffect, useState } from 'react'
import { BadgeCheck, Copy, QrCode, Share2, X } from 'lucide-react'
import { useCreateValidation, useDeleteValidation, useDiveValidations, type ValidationTarget } from '@/hooks/useDives'
import { appUrl, supabase } from '@/lib/supabase'
import { qk, queryClient } from '@/lib/queryClient'
import { errorMessage } from '@/lib/errors'
import { formatInstant } from '@/lib/format'
import type { DiveValidation } from '@/lib/types'
import { SignatureView } from './SignaturePad'
import { Button } from './ui/Button'
import { Skeleton } from './ui/Feedback'
import { useToast } from './ui/Toast'

/**
 * Validation de la plongée par un moniteur / directeur de plongée :
 * un QR code (ou un lien) ouvre une page de signature, sans compte.
 */
export function ValidationSection({
  target,
  compact,
}: {
  target: ValidationTarget
  /** Version courte (liste d'objectifs de formation) */
  compact?: boolean
}) {
  const toast = useToast()
  const { data: validations, isPending } = useDiveValidations(target)
  const column = 'diveId' in target ? 'dive_id' : 'skill_id'
  const targetId = 'diveId' in target ? target.diveId : target.skillId
  const cacheKey = 'diveId' in target ? target.diveId : `skill:${target.skillId}`
  const create = useCreateValidation()
  const remove = useDeleteValidation()

  // La signature apparaît en direct sur le téléphone du plongeur
  useEffect(() => {
    const channel = supabase
      .channel(`validations:${cacheKey}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'dive_validations', filter: `${column}=eq.${targetId}` }, () => {
        void queryClient.invalidateQueries({ queryKey: qk.validations(cacheKey) })
        void queryClient.invalidateQueries({ queryKey: qk.skills })
      })
      .subscribe()
    return () => {
      void supabase.removeChannel(channel)
    }
  }, [cacheKey, column, targetId])

  if (isPending) return <Skeleton className="h-24" />

  const signed = validations?.find((v) => v.signed_at)
  const pending = validations?.find((v) => !v.signed_at && new Date(v.expires_at) > new Date())

  const isSkill = 'skillId' in target
  if (signed) return <SignedCard v={signed} title={isSkill ? 'Objectif validé' : 'Plongée validée'} />

  if (pending) {
    return (
      <PendingCard
        v={pending}
        shareText={isSkill ? 'Pouvez-vous valider mon objectif de formation ?' : 'Pouvez-vous valider ma plongée ?'}
        onCancel={() => remove.mutate(pending, { onError: (e) => toast.error(errorMessage(e)) })}
        cancelling={remove.isPending}
      />
    )
  }

  if (compact) {
    return (
      <Button
        variant="secondary"
        size="sm"
        icon={<QrCode className="size-4" />}
        loading={create.isPending}
        onClick={() =>
          create.mutate(target, {
            onError: (e) => toast.error(navigator.onLine ? errorMessage(e) : 'Connexion requise pour créer le QR code.'),
          })
        }
      >
        Générer le QR code
      </Button>
    )
  }

  return (
    <div className="card p-4">
      <p className="text-[15px] font-bold text-slate-900">Faire valider par un moniteur</p>
      <p className="mt-1 text-[13px] text-slate-500">
        Utile en formation : le directeur de plongée scanne un QR code et signe sur son téléphone, sans créer de compte.
      </p>
      <Button
        className="mt-3 w-full"
        icon={<QrCode className="size-5" />}
        loading={create.isPending}
        onClick={() =>
          create.mutate(target, {
            onError: (e) => toast.error(navigator.onLine ? errorMessage(e) : 'Connexion requise pour créer le QR code.'),
          })
        }
      >
        Générer le QR code
      </Button>
    </div>
  )
}

function SignedCard({ v, title }: { v: DiveValidation; title: string }) {
  return (
    <div className="card overflow-hidden">
      <div className="flex items-center gap-2 bg-emerald-50 px-4 py-2.5 text-sm font-bold text-emerald-800">
        <BadgeCheck className="size-5" aria-hidden />
        {title}
      </div>
      <div className="p-4">
        <p className="font-bold text-slate-900">{v.signer_name}</p>
        <p className="text-[13px] text-slate-500">
          {[v.signer_qualification, v.signer_licence && `Licence ${v.signer_licence}`].filter(Boolean).join(' · ') || 'Moniteur'}
          {v.signed_at && ` · le ${formatInstant(v.signed_at)}`}
        </p>
        {v.signer_comment && <p className="mt-2 rounded-xl bg-slate-50 p-3 text-sm text-slate-700 italic">« {v.signer_comment} »</p>}
        {v.signature_svg && <SignatureView path={v.signature_svg} className="mt-2 h-20 w-full" />}
      </div>
    </div>
  )
}

function PendingCard({ v, onCancel, cancelling, shareText }: { v: DiveValidation; onCancel: () => void; cancelling: boolean; shareText: string }) {
  const toast = useToast()
  const url = appUrl(`/validate/${v.token}`)
  const [qr, setQr] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    import('qrcode')
      .then((QR) => QR.toDataURL(url, { margin: 1, width: 480, errorCorrectionLevel: 'M', color: { dark: '#0b1c36', light: '#ffffff' } }))
      .then((data) => alive && setQr(data))
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [url])

  async function share() {
    if (navigator.share) {
      await navigator.share({ title: 'Validation', text: shareText, url }).catch(() => undefined)
    } else {
      await navigator.clipboard.writeText(url)
      toast.success('Lien copié.')
    }
  }

  return (
    <div className="card p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[15px] font-bold text-slate-900">En attente de signature</p>
          <p className="text-[13px] text-slate-500">À faire scanner au moniteur · valable jusqu'au {formatInstant(v.expires_at)}</p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          disabled={cancelling}
          className="grid size-9 shrink-0 place-items-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          aria-label="Annuler la demande"
          title="Annuler la demande"
        >
          <X className="size-4" />
        </button>
      </div>
      <div className="mx-auto mt-3 aspect-square w-full max-w-60 rounded-2xl bg-white p-2 ring-1 ring-slate-200">
        {qr ? <img src={qr} alt="QR code de validation" className="h-full w-full" /> : <Skeleton className="h-full w-full" />}
      </div>
      <div className="mt-3 flex gap-2">
        <Button variant="secondary" size="sm" className="flex-1" icon={<Copy className="size-4" />} onClick={() => navigator.clipboard.writeText(url).then(() => toast.success('Lien copié.'))}>
          Copier le lien
        </Button>
        <Button variant="secondary" size="sm" className="flex-1" icon={<Share2 className="size-4" />} onClick={share}>
          Partager
        </Button>
      </div>
    </div>
  )
}
