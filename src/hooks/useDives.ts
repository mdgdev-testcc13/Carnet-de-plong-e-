import { useMutation, useQuery } from '@tanstack/react-query'
import { supabase, BUCKETS } from '@/lib/supabase'
import { invalidateDiveData, qk, queryClient } from '@/lib/queryClient'
import { removeFiles, removeFolder, uploadDivePhoto } from '@/lib/storage'
import type { DiveEntry, DiveInput, DivePhoto, PassportStamp, TechnicalParams } from '@/lib/types'
import type { Database } from '@/lib/database.types'
import { useUser } from './useAuth'

type DiveLogRow = Database['public']['Views']['dive_log']['Row']

/** Les colonnes de la vue sont typées nullables, mais les contraintes SQL garantissent leur présence. */
function toDiveEntry(row: DiveLogRow): DiveEntry {
  return {
    ...row,
    max_depth_m: Number(row.max_depth_m),
    technical: (row.technical ?? {}) as TechnicalParams,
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
    queryFn: async (): Promise<PassportStamp | null> => {
      const { data, error } = await supabase.from('passport_stamps').select('*').eq('dive_id', diveId!).maybeSingle()
      if (error) throw error
      return data as PassportStamp | null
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
  onPhotoProgress?: (done: number, total: number) => void
}

export type SaveDiveResult = {
  diveId: string
  created: boolean
  /** Tampon apposé automatiquement (création uniquement) */
  stamp: PassportStamp | null
  failedPhotos: number
}

export function useSaveDive() {
  const user = useUser()

  return useMutation({
    mutationFn: async ({ id, values, newPhotos, onPhotoProgress }: SaveDiveArgs): Promise<SaveDiveResult> => {
      const created = !id
      const diveId = id ?? crypto.randomUUID()

      if (created) {
        const { error } = await supabase.from('dives').insert({ id: diveId, ...values })
        if (error) throw error
      } else {
        const { error } = await supabase.from('dives').update(values).eq('id', diveId)
        if (error) throw error
      }

      // Photos : envoi séquentiel (plus fiable en 4G), puis enregistrement en base
      let failedPhotos = 0
      if (newPhotos.length > 0) {
        const { data: last } = await supabase
          .from('dive_photos')
          .select('position')
          .eq('dive_id', diveId)
          .order('position', { ascending: false })
          .limit(1)
          .maybeSingle()
        let position = (last?.position ?? -1) + 1
        const rows: Database['public']['Tables']['dive_photos']['Insert'][] = []

        for (const [index, file] of newPhotos.entries()) {
          try {
            const uploaded = await uploadDivePhoto(user.id, diveId, file)
            rows.push({
              dive_id: diveId,
              storage_path: uploaded.path,
              width: uploaded.width,
              height: uploaded.height,
              position: position++,
            })
          } catch (err) {
            console.error('Envoi photo impossible', err)
            failedPhotos++
          }
          onPhotoProgress?.(index + 1, newPhotos.length)
        }

        if (rows.length > 0) {
          const { error } = await supabase.from('dive_photos').insert(rows)
          if (error) {
            await removeFiles(BUCKETS.divePhotos, rows.map((r) => r.storage_path)).catch(() => undefined)
            failedPhotos += rows.length
          }
        }
      }

      // Le trigger SQL a apposé le tampon : on le récupère pour l'animation
      let stamp: PassportStamp | null = null
      if (created) {
        const { data } = await supabase.from('passport_stamps').select('*').eq('dive_id', diveId).maybeSingle()
        stamp = data as PassportStamp | null
      }

      return { diveId, created, stamp, failedPhotos }
    },
    onSuccess: async ({ diveId }) => {
      await Promise.all([
        invalidateDiveData(),
        queryClient.invalidateQueries({ queryKey: qk.divePhotos(diveId) }),
      ])
    },
  })
}

export function useDeleteDive() {
  const user = useUser()
  return useMutation({
    mutationFn: async (diveId: string) => {
      // 1. fichiers du dossier Storage de la plongée, 2. la plongée (photos et tampon suivent en cascade)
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
