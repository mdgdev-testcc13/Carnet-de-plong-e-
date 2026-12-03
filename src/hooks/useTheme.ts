import { useSyncExternalStore } from 'react'
import { supabase } from '@/lib/supabase'
import { getTheme, setTheme, subscribeTheme, type ThemeChoice } from '@/lib/theme'

export function useTheme(): ThemeChoice {
  return useSyncExternalStore(subscribeTheme, getTheme, getTheme)
}

/** Change le thème tout de suite, puis l'enregistre dans le compte. */
export async function chooseTheme(choice: ThemeChoice) {
  setTheme(choice)
  const { error } = await supabase.auth.updateUser({ data: { theme: choice } })
  if (error) throw error
}
