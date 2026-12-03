/**
 * Compression des photos côté navigateur avant envoi vers Supabase Storage :
 * redimensionnement (côté le plus long) + JPEG. Les photos de smartphone passent
 * ainsi de ~5 Mo à ~400 Ko. En cas d'échec (format non décodable comme HEIC
 * sur certains navigateurs), le fichier original est envoyé tel quel.
 */
export type PreparedImage = {
  blob: Blob
  contentType: string
  extension: string
  width: number | null
  height: number | null
}

export async function prepareImage(file: File, maxSize = 2048, quality = 0.85): Promise<PreparedImage> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas indisponible')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, width, height)
    ctx.drawImage(bitmap, 0, 0, width, height)
    bitmap.close()

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
    if (!blob) throw new Error('Encodage impossible')
    // Inutile de garder une version compressée plus lourde que l'original
    if (blob.size >= file.size && file.type === 'image/jpeg') {
      return { blob: file, contentType: file.type, extension: 'jpg', width, height }
    }
    return { blob, contentType: 'image/jpeg', extension: 'jpg', width, height }
  } catch {
    return {
      blob: file,
      contentType: file.type || guessImageType(file.name),
      extension: fileExtension(file.name) || 'jpg',
      width: null,
      height: null,
    }
  }
}

export function fileExtension(name: string): string {
  const match = /\.([a-z0-9]{1,8})$/i.exec(name)
  return match ? match[1]!.toLowerCase() : ''
}

function guessImageType(name: string): string {
  const ext = fileExtension(name)
  if (ext === 'heic' || ext === 'heif') return `image/${ext}`
  if (ext === 'png' || ext === 'webp' || ext === 'gif') return `image/${ext}`
  return 'image/jpeg'
}

/** Photo de profil : recadrage carré au centre, 512 px, JPEG. */
export async function prepareAvatar(file: File, size = 512): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const side = Math.min(bitmap.width, bitmap.height)
  const sx = (bitmap.width - side) / 2
  const sy = (bitmap.height - side) / 2
  const out = Math.min(size, side)
  const canvas = document.createElement('canvas')
  canvas.width = out
  canvas.height = out
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas indisponible')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, out, out)
  ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, out, out)
  bitmap.close()
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88))
  if (!blob) throw new Error('Format de photo non pris en charge')
  return blob
}
