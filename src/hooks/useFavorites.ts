import { useMutation, useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { qk, queryClient } from '@/lib/queryClient'
import type { FavoriteSite } from '@/lib/types'

export const siteKey = (name: string) => name.trim().toLowerCase()

export function useFavorites() {
  return useQuery({
    queryKey: qk.favorites,
    queryFn: async (): Promise<FavoriteSite[]> => {
      const { data, error } = await supabase.from('favorite_sites').select('*').order('site_name')
      if (error) throw error
      return data ?? []
    },
  })
}

/** Favori correspondant à un nom de site (insensible à la casse) */
export function useFavorite(siteName: string | null | undefined) {
  const { data } = useFavorites()
  return siteName ? (data?.find((f) => siteKey(f.site_name) === siteKey(siteName)) ?? null) : null
}

const refresh = () => queryClient.invalidateQueries({ queryKey: qk.favorites })

export function useToggleFavorite() {
  return useMutation({
    mutationFn: async ({ siteName, favorite }: { siteName: string; favorite: FavoriteSite | null }) => {
      if (favorite) {
        const { error } = await supabase.from('favorite_sites').delete().eq('id', favorite.id)
        if (error) throw error
        return false
      }
      const { error } = await supabase.from('favorite_sites').insert({ site_name: siteName.trim().slice(0, 120) })
      if (error && error.code !== '23505') throw error
      return true
    },
    onSuccess: refresh,
  })
}

export function useSaveFavoriteNotes() {
  return useMutation({
    mutationFn: async ({ id, notes }: { id: string; notes: string }) => {
      const { error } = await supabase.from('favorite_sites').update({ notes: notes.trim().slice(0, 2000) || null }).eq('id', id)
      if (error) throw error
    },
    onSuccess: refresh,
  })
}
