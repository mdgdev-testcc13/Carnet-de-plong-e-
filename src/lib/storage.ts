import { BUCKETS, supabase, type BucketName } from './supabase'
import { fileExtension, prepareImage } from './images'

/** Arborescence Storage : {bucket}/{user_id}/… (imposée par les politiques RLS). */
export function divePhotoPath(userId: string, diveId: string, extension: string) {
  return `${userId}/${diveId}/${crypto.randomUUID()}.${extension}`
}

export function documentPath(userId: string, fileName: string) {
  const ext = fileExtension(fileName) || 'bin'
  return `${userId}/${crypto.randomUUID()}.${ext}`
}

export async function uploadFile(bucket: BucketName, path: string, body: Blob, contentType: string) {
  const { error } = await supabase.storage.from(bucket).upload(path, body, {
    contentType,
    cacheControl: '3600',
    upsert: false,
  })
  if (error) throw error
}

export async function removeFiles(bucket: BucketName, paths: string[]) {
  if (paths.length === 0) return
  const { error } = await supabase.storage.from(bucket).remove(paths)
  if (error) throw error
}

/** Supprime tout le contenu d'un dossier (ex. les photos d'une plongée). */
export async function removeFolder(bucket: BucketName, folder: string) {
  const { data, error } = await supabase.storage.from(bucket).list(folder, { limit: 1000 })
  if (error) throw error
  await removeFiles(
    bucket,
    (data ?? []).map((f) => `${folder}/${f.name}`),
  )
}

/** Compresse puis envoie une photo de plongée. */
export async function uploadDivePhoto(userId: string, diveId: string, file: File) {
  const prepared = await prepareImage(file)
  const path = divePhotoPath(userId, diveId, prepared.extension)
  await uploadFile(BUCKETS.divePhotos, path, prepared.blob, prepared.contentType)
  return { path, width: prepared.width, height: prepared.height }
}

/** Envoie un document officiel (PDF tel quel, images légèrement compressées). */
export async function uploadDocumentFile(userId: string, file: File) {
  if (file.type.startsWith('image/')) {
    const prepared = await prepareImage(file, 2600, 0.9)
    const name = prepared.blob === file ? file.name : file.name.replace(/\.[^.]+$/, '') + '.jpg'
    const path = documentPath(userId, name)
    await uploadFile(BUCKETS.documents, path, prepared.blob, prepared.contentType)
    return { path, fileName: name, mimeType: prepared.contentType, size: prepared.blob.size }
  }
  const path = documentPath(userId, file.name)
  const mimeType = file.type || 'application/pdf'
  await uploadFile(BUCKETS.documents, path, file, mimeType)
  return { path, fileName: file.name, mimeType, size: file.size }
}

/** URL temporaire (1 h) pour afficher ou télécharger un fichier privé. */
export async function signedUrl(bucket: BucketName, path: string, download?: string) {
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(path, 3600, download ? { download } : undefined)
  if (error) throw error
  return data.signedUrl
}

export async function signedUrls(bucket: BucketName, paths: string[]): Promise<Record<string, string>> {
  if (paths.length === 0) return {}
  const { data, error } = await supabase.storage.from(bucket).createSignedUrls(paths, 3600)
  if (error) throw error
  const map: Record<string, string> = {}
  for (const item of data ?? []) {
    if (item.path && item.signedUrl) map[item.path] = item.signedUrl
  }
  return map
}

/** Supprime tous les fichiers d'un utilisateur (photos de plongée + documents). */
export async function removeAllUserFiles(userId: string) {
  // dive-photos/{user}/{dive}/{fichier}
  const { data: folders, error } = await supabase.storage.from(BUCKETS.divePhotos).list(userId, { limit: 10000 })
  if (error) throw error
  const photoPaths: string[] = []
  for (const entry of folders ?? []) {
    if (entry.id) {
      photoPaths.push(`${userId}/${entry.name}`)
      continue
    }
    const { data: files, error: e2 } = await supabase.storage.from(BUCKETS.divePhotos).list(`${userId}/${entry.name}`, { limit: 1000 })
    if (e2) throw e2
    for (const f of files ?? []) photoPaths.push(`${userId}/${entry.name}/${f.name}`)
  }
  const { data: docs, error: e3 } = await supabase.storage.from(BUCKETS.documents).list(userId, { limit: 10000 })
  if (e3) throw e3
  const docPaths = (docs ?? []).map((f) => `${userId}/${f.name}`)

  for (let i = 0; i < photoPaths.length; i += 100) await removeFiles(BUCKETS.divePhotos, photoPaths.slice(i, i + 100))
  for (let i = 0; i < docPaths.length; i += 100) await removeFiles(BUCKETS.documents, docPaths.slice(i, i + 100))
}
