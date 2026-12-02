import { attachPhotos, fetchStamp, insertDive, isNetworkError, saveProfile } from '../diveService'
import type { PassportStamp } from '../types'
import { listOutbox, photosToFiles, removeFromOutbox, updateOutbox } from './outbox'

export type SyncResult = { sent: { id: string; site: string; stamp: PassportStamp | null }[]; failed: number; offline: boolean }

let running: Promise<SyncResult> | null = null

/** Envoie les plongées en attente (une synchro à la fois). */
export function syncOutbox(userId: string): Promise<SyncResult> {
  running ??= run(userId).finally(() => {
    running = null
  })
  return running
}

async function run(userId: string): Promise<SyncResult> {
  const result: SyncResult = { sent: [], failed: 0, offline: false }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { ...result, offline: true }

  for (const entry of await listOutbox(userId)) {
    try {
      await insertDive(entry.id, entry.values)
      // Photos une par une : en cas de coupure, celles déjà envoyées ne repartent pas
      let pending = entry
      while (pending.photos.length) {
        const [photo, ...rest] = pending.photos
        await attachPhotos(userId, entry.id, photosToFiles([photo!]))
        pending = { ...pending, photos: rest }
        await updateOutbox(pending)
      }
      if (entry.profile) await saveProfile(entry.id, entry.profile).catch(() => undefined)
      await removeFromOutbox(entry.id)
      result.sent.push({ id: entry.id, site: entry.values.site_name, stamp: await fetchStamp(entry.id) })
    } catch (err) {
      if (isNetworkError(err)) {
        result.offline = true
        break
      }
      result.failed++
      await updateOutbox({
        ...entry,
        attempts: entry.attempts + 1,
        lastError: err && typeof err === 'object' && 'message' in err ? String((err as { message: unknown }).message) : 'Erreur',
      })
    }
  }
  return result
}
