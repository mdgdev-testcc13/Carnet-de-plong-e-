import { useSyncExternalStore } from 'react'
import { supabase } from '@/lib/supabase'
import { getLogo, setLogo, subscribeLogo, type LogoId } from '@/lib/logos'

/** Logo choisi (mis à jour en direct partout dans l'app). */
export function useLogo(): LogoId {
  return useSyncExternalStore(subscribeLogo, getLogo, getLogo)
}

/** Enregistre le choix sur l'appareil et dans le compte (suit l'utilisateur sur ses appareils). */
export async function chooseLogo(id: LogoId) {
  setLogo(id)
  const { error } = await supabase.auth.updateUser({ data: { logo: id } })
  if (error) throw error
}
