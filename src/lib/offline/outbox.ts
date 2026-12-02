/**
 * File d'attente hors ligne (IndexedDB) : les plongées créées sans réseau y sont
 * conservées avec leurs photos et leur profil, puis envoyées au retour du réseau.
 */
import { createStore, del, entries, set } from 'idb-keyval'
import type { DiveInput } from '../types'
import type { ProfileInput } from '../diveService'

export type OutboxPhoto = { name: string; type: string; blob: Blob }

export type OutboxEntry = {
  id: string
  userId: string
  createdAt: number
  values: DiveInput
  photos: OutboxPhoto[]
  profile: ProfileInput | null
  attempts: number
  lastError: string | null
}

const store = typeof indexedDB !== 'undefined' ? createStore('carnet-outbox', 'dives') : undefined

export async function addToOutbox(entry: Omit<OutboxEntry, 'createdAt' | 'attempts' | 'lastError'>) {
  const full: OutboxEntry = { ...entry, createdAt: Date.now(), attempts: 0, lastError: null }
  await set(entry.id, full, store)
  return full
}

export async function listOutbox(userId: string): Promise<OutboxEntry[]> {
  if (!store) return []
  const all = await entries<string, OutboxEntry>(store)
  return all
    .map(([, v]) => v)
    .filter((e) => e.userId === userId)
    .sort((a, b) => a.createdAt - b.createdAt)
}

export async function updateOutbox(entry: OutboxEntry) {
  await set(entry.id, entry, store)
}

export async function removeFromOutbox(id: string) {
  await del(id, store)
}

export function photosToFiles(photos: OutboxPhoto[]): File[] {
  return photos.map((p) => new File([p.blob], p.name, { type: p.type }))
}

export function filesToPhotos(files: File[]): OutboxPhoto[] {
  return files.map((f) => ({ name: f.name, type: f.type, blob: f }))
}
