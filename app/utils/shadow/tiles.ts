/**
 * Web Mercator tile math for the height rings (spec 7.3). Plain math, no browser.
 */
import { MERCATOR_RADIUS_M } from './constants'

/** The Earth's circumference on the Mercator sphere. */
const C = 2 * Math.PI * MERCATOR_RADIUS_M
const HALF_C = C / 2
const DEG = Math.PI / 180

/** Height tiles stop here: beyond it Web Mercator has no rows worth asking for. */
export const MAX_TILE_LAT = 84

export const lngLatToMercator = (lng: number, lat: number): [number, number] => [
  MERCATOR_RADIUS_M * lng * DEG,
  MERCATOR_RADIUS_M * Math.log(Math.tan(Math.PI / 4 + (lat * DEG) / 2))
]

export const mercatorToLngLat = (mx: number, my: number): [number, number] => [
  mx / MERCATOR_RADIUS_M / DEG,
  (2 * Math.atan(Math.exp(my / MERCATOR_RADIUS_M)) - Math.PI / 2) / DEG
]

/** Ground metres per pixel of a tile at this latitude and zoom. */
export const groundResolution = (lat: number, z: number, tileSize: number): number =>
  (C * Math.cos(lat * DEG)) / (tileSize * 2 ** z)

/** The zoom whose ground detail is between the target and twice the target. */
export const zoomForResolution = (lat: number, targetMetres: number, tileSize: number, maxZoom: number): number => {
  const z = Math.floor(Math.log2((C * Math.cos(lat * DEG)) / (tileSize * targetMetres)))
  return Math.min(maxZoom, Math.max(0, z))
}

export interface TilePlan {
  z: number
  x0: number
  y0: number
  cols: number
  rows: number
  /** Row by row from the north-west tile; `x` is wrapped into the world. */
  tiles: { z: number; x: number; y: number; col: number; row: number }[]
}

/** The tiles of a box of ± halfKm ground kilometres round a spot. */
export const tilesForBox = (lat: number, lng: number, halfKm: number, z: number): TilePlan => {
  const n = 2 ** z
  const span = C / n
  const [mx, my] = lngLatToMercator(lng, lat)
  // Ground metres to Mercator metres: Web Mercator stretches by 1 / cos(lat).
  const half = (halfKm * 1000) / Math.cos(lat * DEG)
  const x0 = Math.floor((mx - half + HALF_C) / span)
  const x1 = Math.floor((mx + half + HALF_C) / span)
  const clampY = (y: number) => Math.min(n - 1, Math.max(0, y))
  const y0 = clampY(Math.floor((HALF_C - (my + half)) / span))
  const y1 = clampY(Math.floor((HALF_C - (my - half)) / span))
  const cols = x1 - x0 + 1
  const rows = y1 - y0 + 1
  const tiles: TilePlan['tiles'] = []
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      tiles.push({ z, x: (((x0 + col) % n) + n) % n, y: y0 + row, col, row })
    }
  }
  return { z, x0, y0, cols, rows, tiles }
}

export const tileUrl = (template: string, tile: { z: number; x: number; y: number }): string =>
  template.replace('{z}', String(tile.z)).replace('{x}', String(tile.x)).replace('{y}', String(tile.y))
