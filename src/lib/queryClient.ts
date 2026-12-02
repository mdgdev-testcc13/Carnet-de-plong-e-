import { QueryClient } from '@tanstack/react-query'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: true,
    },
    mutations: {
      retry: 0,
    },
  },
})

/** Clés de cache centralisées */
export const qk = {
  profile: ['profile'] as const,
  dives: ['dives'] as const,
  dive: (id: string) => ['dives', 'detail', id] as const,
  divePhotos: (id: string) => ['dives', 'photos', id] as const,
  stats: ['stats'] as const,
  passport: ['passport'] as const,
  stamps: ['stamps'] as const,
  documents: ['documents'] as const,
  signed: (bucket: string, paths: string[]) => ['signed', bucket, ...paths] as const,
}

/** Tout ce qui dépend des plongées (carnet, stats, tampons) */
export function invalidateDiveData() {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: qk.dives }),
    queryClient.invalidateQueries({ queryKey: qk.stats }),
    queryClient.invalidateQueries({ queryKey: qk.stamps }),
    queryClient.invalidateQueries({ queryKey: qk.passport }),
  ])
}
