import { useQuery } from '@tanstack/react-query'
import { qk } from '@/lib/queryClient'
import { signedUrls } from '@/lib/storage'
import type { BucketName } from '@/lib/supabase'

/** URLs signées (1 h) pour des fichiers privés, mises en cache 50 min. */
export function useSignedUrls(bucket: BucketName, paths: (string | null | undefined)[]) {
  const clean = [...new Set(paths.filter((p): p is string => Boolean(p)))].sort()
  return useQuery({
    queryKey: qk.signed(bucket, clean),
    queryFn: () => signedUrls(bucket, clean),
    enabled: clean.length > 0,
    staleTime: 50 * 60_000,
    // Gardées hors ligne : le service worker sert alors les images déjà vues depuis son cache
    gcTime: 7 * 24 * 3600 * 1000,
    refetchOnWindowFocus: false,
  })
}

export function useSignedUrl(bucket: BucketName, path: string | null | undefined) {
  const query = useSignedUrls(bucket, [path])
  return { ...query, url: path ? query.data?.[path] : undefined }
}
