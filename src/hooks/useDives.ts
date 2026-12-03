import { useMutation, useQuery } from '@tanstack/react-query'
import { supabase, BUCKETS } from '@/lib/supabase'
import { invalidateDiveData, qk, queryClient } from '@/lib/queryClient'
import { removeFiles, removeFolder } from '@/lib/storage'
import {
  attachPhotos,
  deleteProfile,
  fetchStamp,
  insertDive,
  isNetworkError,
  saveProfile,
  updateDive,
  type ProfileInput,
} from '@/lib/diveService'
import { addToOutbox, filesToPhotos } from '@/lib/offline/outbox'
import type { DiveEntry, DiveInput, DivePhoto, DiveProfile, DiveValidation, PassportStamp, TechnicalParams } from '@/lib/types'
import type { Database } from '@/lib/database.types'
import { useUser } from './useAuth'

type DiveLogRow = Database['public']['Views']['dive_log']['Row']

/** Les colonnes de la vue sont typées nullables, mais les contraintes SQL garantissent leur présence. */
function toDiveEntry(row: DiveLogRow): DiveEntry {
  return {
    ...row,
    max_depth_m: Number(row.max_depth_m),
    technical: (row.technical ?? {}) as TechnicalParams,
    species: row.species ?? [],
    country_code: row.country_code ?? null,
  } as DiveEntry
}

/** Carnet complet, du plus récent au plus ancien. */
export function useDiveLog() {
  return useQuery({
    queryKey: qk.dives,
    queryFn: async (): Promise<DiveEntry[]> => {
      const { data, error } = await supabase
        .from('dive_log')
        .select('*')
        .order('started_at', { ascending: false })
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []).map(toDiveEntry)
    },
  })
}

export function useDive(id: string | undefined) {
  return useQuery({
    queryKey: qk.dive(id ?? ''),
    enabled: Boolean(id),
    queryFn: async (): Promise<DiveEntry | null> => {
      const { data, error } = await supabase.from('dive_log').select('*').eq('id', id!).maybeSingle()
      if (error) throw error
      return data ? toDiveEntry(data) : null
    },
    // Affiche instantanément la plongée si le carnet est déjà en cache
    initialData: () => queryClient.getQueryData<DiveEntry[]>(qk.dives)?.find((d) => d.id === id),
    initialDataUpdatedAt: () => queryClient.getQueryState(qk.dives)?.dataUpdatedAt,
  })
}

export function useDivePhotos(diveId: string | undefined) {
  return useQuery({
    queryKey: qk.divePhotos(diveId ?? ''),
    enabled: Boolean(diveId),
    queryFn: async (): Promise<DivePhoto[]> => {
      const { data, error } = await supabase
        .from('dive_photos')
        .select('*')
        .eq('dive_id', diveId!)
        .order('position')
        .order('created_at')
      if (error) throw error
      return data ?? []
    },
  })
}

export function useDiveStamp(diveId: string | undefined) {
  return useQuery({
    queryKey: [...qk.stamps, 'dive', diveId],
    enabled: Boolean(diveId),
    queryFn: async (): Promise<PassportStamp | null> => fetchStamp(diveId!),
  })
}

/** Profil importé d'un ordinateur (absent la plupart du temps : c'est facultatif). */
export function useDiveProfile(diveId: string | undefined) {
  return useQuery({
    queryKey: qk.diveProfile(diveId ?? ''),
    enabled: Boolean(diveId),
    queryFn: async (): Promise<DiveProfile | null> => {
      const { data, error } = await supabase.from('dive_profiles').select('*').eq('dive_id', diveId!).maybeSingle()
      if (error) throw error
      return data as DiveProfile | null
    },
  })
}

export function useDiveValidations(target: ValidationTarget | undefined) {
  const key = !target ? '' : 'diveId' in target ? target.diveId : `skill:${target.skillId}`
  return useQuery({
    queryKey: qk.validations(key),
    enabled: Boolean(target),
    queryFn: async (): Promise<DiveValidation[]> => {
      const column = target && 'diveId' in target ? 'dive_id' : 'skill_id'
      const value = target && 'diveId' in target ? target.diveId : target!.skillId
      const { data, error } = await supabase
        .from('dive_validations')
        .select('*')
        .eq(column, value)
        .order('created_at', { ascending: false })
      if (error) throw error
      return data ?? []
    },
  })
}

// -----------------------------------------------------------------------------
// Mutations
// -----------------------------------------------------------------------------

type SaveDiveArgs = {
  /** Absent → création */
  id?: string
  values: DiveInput
  newPhotos: File[]
  /** Profil importé à enregistrer (facultatif) */
  profile?: ProfileInput | null
  /** Supprimer le profil existant */
  removeProfile?: boolean
  onPhotoProgress?: (done: number, total: number) => void
}

export type SaveDiveResult = {
  diveId: string
  created: boolean
  /** Tampon apposé automatiquement (création en ligne uniquement) */
  stamp: PassportStamp | null
  failedPhotos: number
  /** Enregistrée sur l'appareil, sera envoyée au retour du réseau */
  offline: boolean
}

export function useSaveDive() {
  const user = useUser()

  return useMutation({
    // La mutation gère elle-même l'absence de réseau (file d'attente)
    networkMode: 'always',
    mutationFn: async ({ id, values, newPhotos, profile, removeProfile, onPhotoProgress }: SaveDiveArgs): Promise<SaveDiveResult> => {
      const created = !id
      const diveId = id ?? crypto.randomUUID()

      const queueOffline = async (photos: File[]) => {
        await addToOutbox({ id: diveId, userId: user.id, values, photos: filesToPhotos(photos), profile: profile ?? null })
        return { diveId, created, stamp: null, failedPhotos: 0, offline: true }
      }

      if (!created && !navigator.onLine) {
        throw new Error('Pas de réseau : la modification d’une plongée nécessite une connexion.')
      }
      if (created && !navigator.onLine) return queueOffline(newPhotos)

      try {
        if (created) await insertDive(diveId, values)
        else await updateDive(diveId, values)
      } catch (err) {
        if (created && isNetworkError(err)) return queueOffline(newPhotos)
        throw err
      }

      // Photos une par une ; si le réseau tombe, le reste part dans la file d'attente
      let failedPhotos = 0
      for (const [index, file] of newPhotos.entries()) {
        try {
          failedPhotos += await attachPhotos(user.id, diveId, [file])
        } catch (err) {
          if (created && isNetworkError(err)) return queueOffline(newPhotos.slice(index))
          failedPhotos++
        }
        onPhotoProgress?.(index + 1, newPhotos.length)
      }

      if (profile) await saveProfile(diveId, profile).catch((e) => console.error('Profil non enregistré', e))
      else if (removeProfile) await deleteProfile(diveId).catch(() => undefined)

      return { diveId, created, stamp: created ? await fetchStamp(diveId) : null, failedPhotos, offline: false }
    },
    onSuccess: async ({ diveId, offline }) => {
      if (offline) {
        await queryClient.invalidateQueries({ queryKey: qk.outbox })
        return
      }
      await Promise.all([
        invalidateDiveData(),
        queryClient.invalidateQueries({ queryKey: qk.divePhotos(diveId) }),
        queryClient.invalidateQueries({ queryKey: qk.diveProfile(diveId) }),
      ])
    },
  })
}

export function useDeleteDive() {
  const user = useUser()
  return useMutation({
    mutationFn: async (diveId: string) => {
      // 1. fichiers du dossier Storage de la plongée, 2. la plongée (photos, tampon, profil… suivent en cascade)
      await removeFolder(BUCKETS.divePhotos, `${user.id}/${diveId}`)
      const { error } = await supabase.from('dives').delete().eq('id', diveId)
      if (error) throw error
      return diveId
    },
    onSuccess: async (diveId) => {
      queryClient.removeQueries({ queryKey: qk.dive(diveId) })
      queryClient.removeQueries({ queryKey: qk.divePhotos(diveId) })
      await invalidateDiveData()
    },
  })
}

export function useDeleteDivePhoto() {
  return useMutation({
    mutationFn: async (photo: DivePhoto) => {
      const { error } = await supabase.from('dive_photos').delete().eq('id', photo.id)
      if (error) throw error
      await removeFiles(BUCKETS.divePhotos, [photo.storage_path]).catch(() => undefined)
      return photo
    },
    onSuccess: async (photo) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: qk.divePhotos(photo.dive_id) }),
        queryClient.invalidateQueries({ queryKey: qk.dives }),
      ])
    },
  })
}

// -----------------------------------------------------------------------------
// Validation par un moniteur
// -----------------------------------------------------------------------------

export type ValidationTarget = { diveId: string } | { skillId: string }

const invalidateValidation = (v: DiveValidation) =>
  Promise.all([
    v.dive_id && queryClient.invalidateQueries({ queryKey: qk.validations(v.dive_id) }),
    v.skill_id && queryClient.invalidateQueries({ queryKey: qk.validations(`skill:${v.skill_id}`) }),
    v.skill_id && queryClient.invalidateQueries({ queryKey: qk.skills }),
  ])

/** Demande de validation (QR code) pour une plongée ou un objectif de formation */
export function useCreateValidation() {
  return useMutation({
    mutationFn: async (target: ValidationTarget): Promise<DiveValidation> => {
      const row: Database['public']['Tables']['dive_validations']['Insert'] =
        'diveId' in target ? { dive_id: target.diveId } : { skill_id: target.skillId }
      const { data, error } = await supabase.from('dive_validations').insert(row).select('*').single()
      if (error) throw error
      return data
    },
    onSuccess: invalidateValidation,
  })
}

export function useDeleteValidation() {
  return useMutation({
    mutationFn: async (v: DiveValidation) => {
      const { error } = await supabase.from('dive_validations').delete().eq('id', v.id)
      if (error) throw error
      return v
    },
    onSuccess: invalidateValidation,
  })
}
