/**
 * Enregistrement d'une plongée et de ses pièces jointes (photos, profil).
 * Utilisé par le formulaire (en ligne) ET par la synchronisation hors ligne.
 */
import { BUCKETS, supabase } from './supabase'
import { removeFiles, uploadDivePhoto } from './storage'
import type { Database, Json } from './database.types'
import type { DiveInput, PassportStamp, ProfileSample } from './types'

export type ProfileInput = { source: string; samples: ProfileSample[] }

/** Vrai si l'erreur vient d'une absence de réseau (et non d'un refus du serveur). */
export function isNetworkError(error: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true
  const message =
    error && typeof error === 'object' && 'message' in error ? String((error as { message: unknown }).message) : String(error ?? '')
  return /failed to fetch|load failed|networkerror|network request failed|fetch failed|err_internet|timeout/i.test(message)
}

export async function insertDive(diveId: string, values: DiveInput) {
  const { error } = await supabase.from('dives').insert({ id: diveId, ...values })
  // 23505 : déjà insérée lors d'une tentative précédente (synchro interrompue) → on continue
  if (error && error.code !== '23505') throw error
}

export async function updateDive(diveId: string, values: DiveInput) {
  const { error } = await supabase.from('dives').update(values).eq('id', diveId)
  if (error) throw error
}

/** Envoie les photos une à une ; renvoie le nombre d'échecs. */
export async function attachPhotos(
  userId: string,
  diveId: string,
  files: File[],
  onProgress?: (done: number, total: number) => void,
): Promise<number> {
  if (files.length === 0) return 0
  const { data: last } = await supabase
    .from('dive_photos')
    .select('position')
    .eq('dive_id', diveId)
    .order('position', { ascending: false })
    .limit(1)
    .maybeSingle()
  let position = (last?.position ?? -1) + 1
  const rows: Database['public']['Tables']['dive_photos']['Insert'][] = []
  let failed = 0

  for (const [index, file] of files.entries()) {
    try {
      const uploaded = await uploadDivePhoto(userId, diveId, file)
      rows.push({ dive_id: diveId, storage_path: uploaded.path, width: uploaded.width, height: uploaded.height, position: position++ })
    } catch (err) {
      if (isNetworkError(err)) throw err
      console.error('Envoi photo impossible', err)
      failed++
    }
    onProgress?.(index + 1, files.length)
  }

  if (rows.length > 0) {
    const { error } = await supabase.from('dive_photos').insert(rows)
    if (error) {
      await removeFiles(BUCKETS.divePhotos, rows.map((r) => r.storage_path)).catch(() => undefined)
      if (isNetworkError(error)) throw error
      failed += rows.length
    }
  }
  return failed
}

export async function saveProfile(diveId: string, profile: ProfileInput) {
  const { error } = await supabase
    .from('dive_profiles')
    .upsert({ dive_id: diveId, source: profile.source.slice(0, 120), samples: profile.samples as unknown as Json })
  if (error) throw error
}

export async function deleteProfile(diveId: string) {
  const { error } = await supabase.from('dive_profiles').delete().eq('dive_id', diveId)
  if (error) throw error
}

/** Tampon apposé par le trigger SQL lors de l'insertion */
export async function fetchStamp(diveId: string): Promise<PassportStamp | null> {
  const { data } = await supabase.from('passport_stamps').select('*').eq('dive_id', diveId).maybeSingle()
  return data ? ({ ...data, max_depth_m: Number(data.max_depth_m) } as PassportStamp) : null
}
