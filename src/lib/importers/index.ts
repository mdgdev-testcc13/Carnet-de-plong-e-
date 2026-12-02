/**
 * Import depuis un ordinateur de plongée — fonctionnalité BONUS, entièrement facultative.
 * Formats : .fit (Garmin Descent), .zip contenant un .fit (export « fichier original »
 * de Garmin Connect) et .uddf / .xml (Subsurface, Shearwater, etc.).
 */
import type { ImportedDive } from './types'

export type { ImportedDive } from './types'

export const ACCEPTED_IMPORT_TYPES = '.fit,.zip,.uddf,.xml'

export async function importDiveFile(file: File): Promise<ImportedDive[]> {
  const name = file.name.toLowerCase()
  const bytes = new Uint8Array(await file.arrayBuffer())

  if (name.endsWith('.zip') || (bytes[0] === 0x50 && bytes[1] === 0x4b)) {
    const { unzipSync } = await import('fflate')
    const entries = unzipSync(bytes, { filter: (f) => f.name.toLowerCase().endsWith('.fit') })
    const fits = Object.values(entries)
    if (!fits.length) throw new Error("L'archive ne contient aucun fichier .fit.")
    const { parseFit } = await import('./fit')
    return fits.map((b) => parseFit(b))
  }

  if (name.endsWith('.fit') || String.fromCharCode(...bytes.slice(8, 12)) === '.FIT') {
    const { parseFit } = await import('./fit')
    return [parseFit(bytes)]
  }

  if (name.endsWith('.uddf') || name.endsWith('.xml')) {
    const { parseUddf } = await import('./uddf')
    const dives = parseUddf(new TextDecoder().decode(bytes))
    if (!dives.length) throw new Error('Aucune plongée trouvée dans ce fichier.')
    return dives
  }

  throw new Error('Format non reconnu. Formats acceptés : .fit, .zip (Garmin Connect), .uddf.')
}
