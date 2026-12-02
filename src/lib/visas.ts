import { countryFlag, countryName } from './countries'

export type Visa = {
  code: string
  name: string
  flag: string
  firstDate: string
  lastDate: string
  count: number
  sites: string[]
  firstDiveId: string
}

/** Un visa par pays plongé, dans l'ordre de la première entrée. */
export function computeVisas(dives: { id: string; started_at: string; site_name: string; country_code: string | null }[]): Visa[] {
  const map = new Map<string, Visa>()
  for (const d of [...dives].sort((a, b) => a.started_at.localeCompare(b.started_at))) {
    if (!d.country_code) continue
    const v = map.get(d.country_code)
    if (v) {
      v.count++
      v.lastDate = d.started_at
      if (!v.sites.includes(d.site_name)) v.sites.push(d.site_name)
    } else {
      map.set(d.country_code, {
        code: d.country_code,
        name: countryName(d.country_code),
        flag: countryFlag(d.country_code),
        firstDate: d.started_at,
        lastDate: d.started_at,
        count: 1,
        sites: [d.site_name],
        firstDiveId: d.id,
      })
    }
  }
  return [...map.values()]
}
