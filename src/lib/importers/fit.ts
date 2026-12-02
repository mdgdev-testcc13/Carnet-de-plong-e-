/**
 * Lecture des fichiers .fit des ordinateurs Garmin Descent (kit officiel Garmin FIT SDK).
 * Ce module est chargé à la demande : il n'alourdit pas l'application.
 */
import { Decoder, Stream } from '@garmin/fitsdk'
import type { ProfileSample } from '../types'
import { downsample, gasLabel, stats, wallClock, type ImportedDive } from './types'

const FIT_EPOCH_S = 631065600 // 1989-12-31T00:00:00Z
const SEMICIRCLE_TO_DEG = 180 / 2 ** 31

type AnyMesg = Record<string, unknown>

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const date = (v: unknown): Date | null => (v instanceof Date && !Number.isNaN(v.getTime()) ? v : null)

export function parseFit(bytes: Uint8Array): ImportedDive {
  const stream = Stream.fromByteArray(Array.from(bytes))
  if (!Decoder.isFIT(stream)) throw new Error("Ce fichier n'est pas un fichier .fit valide.")
  const decoder = new Decoder(stream)
  const { messages, errors } = decoder.read({ mergeHeartRates: false })
  const m = messages as unknown as Record<string, AnyMesg[] | undefined>

  const session = m.sessionMesgs?.[0] ?? {}
  const summary = m.diveSummaryMesgs?.find((s) => s.referenceMesg === 'session') ?? m.diveSummaryMesgs?.[0] ?? {}
  const activity = m.activityMesgs?.[0] ?? {}
  const records = m.recordMesgs ?? []

  if (!records.some((r) => num(r.depth) !== null) && num(session.maxDepth) === null && num(summary.maxDepth) === null) {
    if (errors?.length) throw new Error('Fichier .fit illisible.')
    throw new Error("Ce fichier .fit ne contient pas de plongée (aucune profondeur enregistrée).")
  }

  // Heure locale : décalage = horodatage local − horodatage UTC de l'activité
  const start = date(session.startTime) ?? date(records[0]?.timestamp) ?? null
  let offsetS = 0
  const actTs = date(activity.timestamp)
  const localTs = num(activity.localTimestamp)
  if (actTs && localTs !== null) offsetS = Math.round(localTs - (actTs.getTime() / 1000 - FIT_EPOCH_S))
  const startedAt = start ? wallClock(new Date(start.getTime() + offsetS * 1000)) : null

  // Profil
  const t0 = start?.getTime() ?? date(records[0]?.timestamp)?.getTime() ?? 0
  const samples: ProfileSample[] = []
  for (const r of records) {
    const ts = date(r.timestamp)
    const depth = num(r.depth)
    if (!ts || depth === null) continue
    samples.push([(ts.getTime() - t0) / 1000, depth, num(r.temperature)])
  }
  const profile = downsample(samples)
  const computed = stats(samples)

  // Gaz : premier mélange activé
  const gases = (m.diveGasMesgs ?? []).filter((g) => g.status !== 'disabled')
  const gas = gases[0]
  const tank = m.tankSummaryMesgs?.[0] ?? {}

  // Appareil
  const fileId = m.fileIdMesgs?.[0] ?? {}
  const device = (m.deviceInfoMesgs ?? []).find((d) => d.deviceIndex === 'creator' || d.deviceIndex === 0) ?? {}
  const productName = (device.productName as string) || (fileId.productName as string) || ''
  const manufacturer = String(fileId.manufacturer ?? device.manufacturer ?? '')
  const brand = manufacturer.toLowerCase() === 'garmin' ? 'Garmin Descent' : manufacturer ? manufacturer.charAt(0).toUpperCase() + manufacturer.slice(1) : null
  const computer = productName ? `${brand ?? ''} ${productName}`.trim() : brand

  const elapsed = num(session.totalElapsedTime)
  const lat = num(session.startPositionLat)
  const lon = num(session.startPositionLong)

  return {
    source: `${computer ?? 'Ordinateur'} (.fit)`,
    startedAt,
    durationMin: elapsed !== null ? Math.max(1, Math.round(elapsed / 60)) : computed.durationMin,
    maxDepth: num(summary.maxDepth) ?? num(session.maxDepth) ?? computed.maxDepth,
    avgDepth: num(summary.avgDepth) ?? num(session.avgDepth) ?? computed.avgDepth,
    minTemp: num(session.minTemperature) ?? computed.minTemp,
    gasMix: gas ? gasLabel(num(gas.oxygenContent), num(gas.heliumContent)) : null,
    pressureStart: num(tank.startPressure),
    pressureEnd: num(tank.endPressure),
    latitude: lat !== null ? Math.round(lat * SEMICIRCLE_TO_DEG * 1e6) / 1e6 : null,
    longitude: lon !== null ? Math.round(lon * SEMICIRCLE_TO_DEG * 1e6) / 1e6 : null,
    computer: brand,
    samples: profile,
  }
}
