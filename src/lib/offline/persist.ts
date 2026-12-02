/**
 * Persistance du cache des données (IndexedDB) : le carnet, le passeport et les
 * documents restent consultables sans réseau, même après fermeture de l'app.
 */
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister'
import { createStore, del, get, set } from 'idb-keyval'
import type { Query } from '@tanstack/react-query'

const store = typeof indexedDB !== 'undefined' ? createStore('carnet-cache', 'queries') : undefined

export const persister = createAsyncStoragePersister({
  storage: {
    getItem: (key: string) => get<string>(key, store).then((v) => v ?? null),
    setItem: (key: string, value: string) => set(key, value, store),
    removeItem: (key: string) => del(key, store),
  },
  key: 'carnet-query-cache',
  throttleTime: 1500,
})

export const PERSIST_MAX_AGE = 7 * 24 * 3600 * 1000

/** Ne garde que les requêtes réussies (et jamais la file d'attente, déjà dans IndexedDB). */
export function shouldPersistQuery(query: Query) {
  return query.state.status === 'success' && query.queryKey[0] !== 'outbox'
}

const OWNER_KEY = 'carnet-cache-owner'

/** Vide le cache persistant s'il appartient à un autre compte. Renvoie vrai si vidé. */
export function claimCache(userId: string | null): boolean {
  try {
    const owner = localStorage.getItem(OWNER_KEY)
    if (userId && owner !== userId) {
      localStorage.setItem(OWNER_KEY, userId)
      return owner !== null
    }
    if (!userId) localStorage.removeItem(OWNER_KEY)
  } catch {
    /* stockage indisponible : rien à faire */
  }
  return false
}

export async function clearPersistedCache() {
  await persister.removeClient()
}
