// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { Encoder, Profile } from '@garmin/fitsdk'
import { parseFit } from './fit'
import { parseUddf } from './uddf'
import { downsample, gasLabel } from './types'

const FIT_EPOCH_S = 631065600

/** Fabrique un .fit de plongée « Garmin Descent » de 42 min, comme une vraie montre. */
function buildDescentFit() {
  const enc = new Encoder()
  // Les types du SDK sont stricts : on passe des objets simples, comme le ferait le décodeur
  const put = (mesgNum: number, mesg: Record<string, unknown>) => enc.onMesg(mesgNum, mesg as never)
  const start = new Date('2026-08-17T07:15:00Z') // 09:15 heure locale (UTC+2)
  const end = new Date(start.getTime() + 42 * 60_000)
  const fitSeconds = (d: Date) => Math.round(d.getTime() / 1000) - FIT_EPOCH_S

  put(Profile.MesgNum.FILE_ID, { type: 'activity', manufacturer: 'garmin', product: 4223, timeCreated: start, serialNumber: 1234 })
  put(Profile.MesgNum.DEVICE_INFO, { timestamp: start, deviceIndex: 'creator', manufacturer: 'garmin', product: 4223, productName: 'Mk3i' })
  put(Profile.MesgNum.DIVE_GAS, { messageIndex: 0, oxygenContent: 32, heliumContent: 0, status: 'enabled' })
  for (let s = 0; s <= 42 * 60; s += 2) {
    // descente 3 min → 31,5 m, fond, remontée, palier à 5 m
    const depth = s < 180 ? (s / 180) * 31.5 : s < 1500 ? 28 + 3.5 * Math.cos(s / 200) : s < 2220 ? Math.max(5, 28 - ((s - 1500) / 720) * 23) : Math.max(0, 5 - ((s - 2220) / 300) * 5)
    put(Profile.MesgNum.RECORD, { timestamp: new Date(start.getTime() + s * 1000), depth, temperature: 27 - Math.min(2, depth / 15) })
  }
  put(Profile.MesgNum.TANK_SUMMARY, { timestamp: end, sensor: 1, startPressure: 205, endPressure: 70 })
  put(Profile.MesgNum.SESSION, {
    timestamp: end, startTime: start, totalElapsedTime: 42 * 60, totalTimerTime: 42 * 60, sport: 'diving', subSport: 'singleGasDiving',
    maxDepth: 31.5, avgDepth: 19.4, minTemperature: 25,
    startPositionLat: Math.round((27.8136 * 2 ** 31) / 180), startPositionLong: Math.round((33.9206 * 2 ** 31) / 180),
  })
  put(Profile.MesgNum.DIVE_SUMMARY, { timestamp: end, referenceMesg: 'session', referenceIndex: 0, maxDepth: 31.5, avgDepth: 19.4, bottomTime: 42 * 60 })
  put(Profile.MesgNum.ACTIVITY, { timestamp: end, localTimestamp: fitSeconds(end) + 2 * 3600, totalTimerTime: 42 * 60, numSessions: 1, type: 'manual' })
  return enc.close()
}

describe('import .fit (Garmin Descent)', () => {
  it('lit date locale, durée, profondeurs, gaz, pressions, GPS et profil', () => {
    const dive = parseFit(buildDescentFit())
    expect(dive.startedAt).toBe('2026-08-17T09:15:00')
    expect(dive.durationMin).toBe(42)
    expect(dive.maxDepth).toBeCloseTo(31.5, 1)
    expect(dive.avgDepth).toBeCloseTo(19.4, 1)
    expect(dive.minTemp).toBe(25)
    expect(dive.gasMix).toBe('Nitrox 32 %')
    expect([dive.pressureStart, dive.pressureEnd]).toEqual([205, 70])
    expect(dive.latitude).toBeCloseTo(27.8136, 4)
    expect(dive.longitude).toBeCloseTo(33.9206, 4)
    expect(dive.computer).toBe('Garmin Descent')
    expect(dive.source).toContain('Mk3i')
    expect(dive.samples.length).toBeLessThanOrEqual(600)
    expect(Math.max(...dive.samples.map((s) => s[1]))).toBeCloseTo(31.5, 0)
  })

  it('refuse un fichier qui n’est pas un .fit', () => {
    expect(() => parseFit(new TextEncoder().encode('bonjour'))).toThrow()
  })
})

describe('import UDDF', () => {
  const uddf = `<?xml version="1.0" encoding="utf-8"?>
<uddf xmlns="http://www.streit.cc/uddf/3.2/" version="3.2.0">
  <generator><name>Subsurface</name></generator>
  <gasdefinitions><mix id="ean32"><name>EAN32</name><o2>0.32</o2><he>0.0</he></mix></gasdefinitions>
  <profiledata><repetitiongroup><dive id="d1">
    <informationbeforedive><datetime>2026-06-10T09:30:00</datetime></informationbeforedive>
    <samples>
      <waypoint><depth>0</depth><divetime>0</divetime><switchmix ref="ean32"/><tankpressure>20000000</tankpressure><temperature>291.15</temperature></waypoint>
      <waypoint><depth>18.5</depth><divetime>600</divetime><temperature>289.15</temperature></waypoint>
      <waypoint><depth>12</depth><divetime>1800</divetime><tankpressure>9000000</tankpressure></waypoint>
      <waypoint><depth>0</depth><divetime>2700</divetime><tankpressure>6000000</tankpressure></waypoint>
    </samples>
    <informationafterdive><greatestdepth>18.5</greatestdepth><diveduration>2700</diveduration></informationafterdive>
  </dive></repetitiongroup></profiledata>
</uddf>`

  it('lit une plongée Subsurface', () => {
    const [dive] = parseUddf(uddf)
    expect(dive).toMatchObject({
      startedAt: '2026-06-10T09:30:00',
      durationMin: 45,
      maxDepth: 18.5,
      minTemp: 16,
      gasMix: 'Nitrox 32 %',
      pressureStart: 200,
      pressureEnd: 60,
      source: 'Subsurface (UDDF)',
    })
    expect(dive!.samples).toHaveLength(4)
  })
})

describe('outils', () => {
  it('réduit un profil en gardant la profondeur max', () => {
    const big = Array.from({ length: 5000 }, (_, i) => [i, i === 3210 ? 40 : 10, null] as [number, number, null])
    const small = downsample(big)
    expect(small.length).toBe(600)
    expect(Math.max(...small.map((s) => s[1]))).toBe(40)
  })
  it('nomme les mélanges', () => {
    expect(gasLabel(21, 0)).toBe('Air')
    expect(gasLabel(36, 0)).toBe('Nitrox 36 %')
    expect(gasLabel(18, 45)).toBe('Trimix 18/45')
  })
})
