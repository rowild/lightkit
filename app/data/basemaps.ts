/** One background map the user can pick. */
export interface Basemap {
  id: string
  name: string
  url: string
  attribution: string
}

// Tile styles. URL templates use OpenLayers' {x}/{y}/{z} placeholders; {a-d} is
// OL's subdomain syntax, replacing Leaflet's {s}. The service worker matches on
// hostname, so cached tiles keep working across the library change.
// Ordered as they are read: the two that show the ground first, then the two
// that show the map. `basemaps[0]` is therefore also the default.
// Attributions carry a literal © rather than the `&copy;` entity: the same
// string is now read by a human out of a dialog, not parsed as HTML by
// OpenLayers' attribution control, which this map no longer draws.
export const basemaps: Basemap[] = [
  { id: 'satellite', name: 'World', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', attribution: 'Tiles © Esri' },
  { id: 'terrain', name: 'Terrain', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', attribution: '© OpenStreetMap' },
  { id: 'dark', name: 'Night', url: 'https://{a-d}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png', attribution: '© OpenStreetMap © CARTO' },
  { id: 'light', name: 'Day', url: 'https://{a-d}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png', attribution: '© OpenStreetMap © CARTO' }
]
