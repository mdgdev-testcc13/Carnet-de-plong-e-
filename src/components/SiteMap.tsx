import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

export type MapSite = {
  key: string
  name: string
  lat: number
  lng: number
  count: number
  lastDate: string
  href: string
  maxDepth: number
}

type Props = { sites: MapSite[]; onOpen: (href: string) => void; className?: string }

/** Carte OpenStreetMap des sites plongés (une épingle par site). */
export function SiteMap({ sites, onOpen, className }: Props) {
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const layer = useRef<L.LayerGroup | null>(null)

  useEffect(() => {
    if (!el.current || map.current) return
    map.current = L.map(el.current, { zoomControl: true, attributionControl: true, worldCopyJump: true }).setView([30, 10], 2)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map.current)
    layer.current = L.layerGroup().addTo(map.current)
    return () => {
      map.current?.remove()
      map.current = null
    }
  }, [])

  useEffect(() => {
    const m = map.current
    const group = layer.current
    if (!m || !group) return
    group.clearLayers()
    for (const s of sites) {
      const size = Math.min(44, 26 + s.count * 3)
      const icon = L.divIcon({
        className: '',
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        html: `<div style="width:${size}px;height:${size}px" class="grid place-items-center rounded-full bg-ocean-700 text-[12px] font-bold text-white shadow-lg ring-4 ring-white/80">${s.count}</div>`,
      })
      const marker = L.marker([s.lat, s.lng], { icon, title: s.name, keyboard: true })
      const popup = document.createElement('div')
      popup.className = 'min-w-40'
      const title = document.createElement('p')
      title.className = 'text-[15px] font-bold text-slate-900'
      title.textContent = s.name
      const meta = document.createElement('p')
      meta.className = 'text-xs text-slate-500'
      meta.textContent = `${s.count} plongée${s.count > 1 ? 's' : ''} · max ${String(s.maxDepth).replace('.', ',')} m`
      const btn = document.createElement('button')
      btn.className = 'mt-2 text-sm font-bold text-ocean-700'
      btn.textContent = s.count > 1 ? 'Voir la dernière plongée →' : 'Voir la plongée →'
      btn.onclick = () => onOpen(s.href)
      popup.append(title, meta, btn)
      marker.bindPopup(popup)
      group.addLayer(marker)
    }
    if (sites.length === 1) m.setView([sites[0]!.lat, sites[0]!.lng], 11)
    else if (sites.length > 1) m.fitBounds(L.latLngBounds(sites.map((s) => [s.lat, s.lng] as [number, number])), { padding: [40, 40], maxZoom: 12 })
  }, [sites, onOpen])

  return <div ref={el} className={className} role="region" aria-label="Carte des sites de plongée" />
}
