import { useMutation } from '@tanstack/react-query'
import { BUCKETS, supabase } from '@/lib/supabase'
import { prepareAvatar } from '@/lib/images'
import { removeFiles, uploadFile } from '@/lib/storage'
import { useAuth } from './useAuth'
import { useSignedUrl } from './useSignedUrls'

/**
 * Photo de profil : fichier privé dans le dossier de l'utilisateur
 * ({user_id}/profil/…, bucket « dive-photos »), chemin mémorisé dans le compte.
 */
export function useAvatarPath(): string | null {
  const { user } = useAuth()
  const path = user?.user_metadata?.avatar_path
  // Garde-fou : uniquement un fichier du dossier de l'utilisateur
  return typeof path === 'string' && user && path.startsWith(`${user.id}/profil/`) ? path : null
}

export function useAvatarUrl() {
  const path = useAvatarPath()
  return { path, ...useSignedUrl(BUCKETS.divePhotos, path) }
}

export function useUpdateAvatar() {
  const { user } = useAuth()
  const previous = useAvatarPath()
  return useMutation({
    mutationFn: async (file: File | null) => {
      if (!user) throw new Error('Non connecté')
      let path: string | null = null
      if (file) {
        if (!file.type.startsWith('image/') && !/\.(jpe?g|png|webp|heic|heif|gif)$/i.test(file.name)) {
          throw new Error('Choisissez une image (JPEG, PNG, HEIC…).')
        }
        const blob = await prepareAvatar(file)
        path = `${user.id}/profil/avatar-${crypto.randomUUID()}.jpg`
        await uploadFile(BUCKETS.divePhotos, path, blob, 'image/jpeg')
      }
      const { error } = await supabase.auth.updateUser({ data: { avatar_path: path } })
      if (error) {
        if (path) await removeFiles(BUCKETS.divePhotos, [path]).catch(() => undefined)
        throw error
      }
      // L'ancienne photo n'est plus utile
      if (previous && previous !== path) await removeFiles(BUCKETS.divePhotos, [previous]).catch(() => undefined)
      return path
    },
  })
}
