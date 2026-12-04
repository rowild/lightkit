/** One background map the user can pick. */
export interface Basemap {
  id: string
  name: string
  /** `{key}` is filled in by `basemapUrl` for a map that needs a key. */
  url: string
  attribution: string
  /** A map that draws only with the user's own key. */
  needsKey?: 'carto'
}

// Tile styles. URL templates use OpenLayers' {x}/{y}/{z} placeholders; {a-d} is
// OL's subdomain syntax, replacing Leaflet's {s}. The service worker matches on
// hostname, so cached tiles keep working across the library change.
// Ordered as they are read: the two that show the ground first, then the two
// that show the map. `basemaps[0]` is therefore also the default.
// Attributions carry a literal © rather than the `&copy;` entity: the same
// string is now read by a human out of a dialog, not parsed as HTML by
// OpenLayers' attribution control, which this map no longer draws.
//
// Carto: since 25 September 2026 its raster tiles need `?key=`. Without one,
// every tile is a grey "API KEY REQUIRED" picture, so these two maps are only
// offered once the user has saved a Carto key in Settings. The address form is
// the one in Carto's own docs (docs.carto.com/faqs/carto-basemaps).
export const basemaps: Basemap[] = [
  { id: 'satellite', name: 'World', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', attribution: 'Tiles © Esri' },
  { id: 'terrain', name: 'Terrain', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', attribution: '© OpenStreetMap' },
  { id: 'dark', name: 'Night', url: 'https://basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}.png?key={key}', attribution: '© OpenStreetMap contributors © CARTO', needsKey: 'carto' },
  { id: 'light', name: 'Day', url: 'https://basemaps.cartocdn.com/rastertiles/light_all/{z}/{x}/{y}.png?key={key}', attribution: '© OpenStreetMap contributors © CARTO', needsKey: 'carto' }
]

/** The maps that can draw now: a map that needs a key is left out without one. */
export function availableBasemaps (cartoKey: string | null | undefined): Basemap[] {
  const key = (cartoKey ?? '').trim()
  return basemaps.filter((b) => !b.needsKey || key !== '')
}

/** The tile address with the key in it. Never log the result: it can hold the key. */
export function basemapUrl (basemap: Basemap, cartoKey: string | null | undefined): string {
  if (!basemap.needsKey) return basemap.url
  return basemap.url.replace('{key}', encodeURIComponent((cartoKey ?? '').trim()))
}

/** The map to draw for a stored choice: a missing or key-less choice falls back to World. */
export function resolveBasemap (id: string | null | undefined, cartoKey: string | null | undefined): Basemap {
  return availableBasemaps(cartoKey).find((b) => b.id === id) ?? basemaps[0]!
}
