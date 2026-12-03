/**
 * The satellite pictures under the 3D terrain (spec 8.1, 9): Sentinel-2
 * cloudless by EOX, in the same two rings as the heights. The plan and the uv
 * math are plain and node-tested; loading and drawing need the browser.
 * The height data is required; the imagery is not: a missing tile is drawn as
 * a flat green-grey square.
 */
import { FAR_HALF_KM, MERCATOR_RADIUS_M, NEAR_HALF_KM } from './constants'
import { pool } from './demLoader'
import { getTile, hasTile, IMAGERY_CACHE } from './tileStore'
import { tilesForBox, tileUrl, zoomForResolution, type TilePlan } from './tiles'

export const IMAGERY = {
  url: 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2017_3857/default/g/{z}/{y}/{x}.jpg',
  tileSize: 256,
  maxZoom: 14,
  /** Metres per pixel; at latitude 47 this gives zoom 14 and 11. */
  target: { near: 5, far: 40 },
  assumedBytes: { near: 13_000, far: 18_000 },
  /** Tiles loaded at the same time. */
  parallel: 6,
  /** Drawn where a tile did not load. */
  missingColour: '#3a4a3f',
  attribution: 'Imagery: Sentinel-2 cloudless by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2017)'
} as const

const C = 2 * Math.PI * MERCATOR_RADIUS_M

type Extent = [number, number, number, number]

export interface ImageryPlan { near: TilePlan; far: TilePlan }

export const planImagery = (lat: number, lng: number): ImageryPlan => ({
  near: tilesForBox(lat, lng, NEAR_HALF_KM, zoomForResolution(lat, IMAGERY.target.near, IMAGERY.tileSize, IMAGERY.maxZoom)),
  far: tilesForBox(lat, lng, FAR_HALF_KM, zoomForResolution(lat, IMAGERY.target.far, IMAGERY.tileSize, IMAGERY.maxZoom))
})

export const imageryUrls = (plan: ImageryPlan): { near: string[]; far: string[] } => ({
  near: plan.near.tiles.map(t => tileUrl(IMAGERY.url, t)),
  far: plan.far.tiles.map(t => tileUrl(IMAGERY.url, t))
})

export const estimateImageryBytes = (missing: { near: number; far: number }): number =>
  missing.near * IMAGERY.assumedBytes.near + missing.far * IMAGERY.assumedBytes.far

/** The Mercator box a tile plan covers: [minX, minY, maxX, maxY]. */
export const planExtent = (plan: TilePlan, _tileSize: number): Extent => {
  const span = C / 2 ** plan.z
  return [
    plan.x0 * span - C / 2,
    C / 2 - (plan.y0 + plan.rows) * span,
    (plan.x0 + plan.cols) * span - C / 2,
    C / 2 - plan.y0 * span
  ]
}

/** How the grid's 0…1 uv maps into the mosaic's 0…1 uv: uvMosaic = uvGrid * scale + offset. */
export const uvTransform = (gridExtent: Extent, mosaicExtent: Extent): { scale: [number, number]; offset: [number, number] } => {
  const w = mosaicExtent[2] - mosaicExtent[0]
  const h = mosaicExtent[3] - mosaicExtent[1]
  return {
    scale: [(gridExtent[2] - gridExtent[0]) / w, (gridExtent[3] - gridExtent[1]) / h],
    // v runs from the north edge.
    offset: [(gridExtent[0] - mosaicExtent[0]) / w, (mosaicExtent[3] - gridExtent[3]) / h]
  }
}

// --- browser ------------------------------------------------------------------

/** How many imagery tiles of the place are not saved yet. */
export const missingImagery = async (plan: ImageryPlan): Promise<{ near: number; far: number }> => {
  const urls = imageryUrls(plan)
  const count = async (list: string[]) => (await Promise.all(list.map(u => hasTile(IMAGERY_CACHE, u)))).filter(have => !have).length
  return { near: await count(urls.near), far: await count(urls.far) }
}

/** The tiles of one ring as pictures; a tile that fails is null. Only an abort throws. */
export const loadImageryRing = async (urls: string[], signal: AbortSignal): Promise<(ImageBitmap | null)[]> =>
  pool(urls.map(url => async () => {
    try {
      return await createImageBitmap(await getTile(IMAGERY_CACHE, url, signal))
    } catch (error) {
      if (signal.aborted) throw error
      return null
    }
  }), IMAGERY.parallel, signal)

/** One picture of a whole ring. The bitmaps are closed after drawing. */
export const drawMosaic = (plan: TilePlan, bitmaps: (ImageBitmap | null)[], tileSize: number): HTMLCanvasElement => {
  const canvas = document.createElement('canvas')
  canvas.width = plan.cols * tileSize
  canvas.height = plan.rows * tileSize
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = IMAGERY.missingColour
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  plan.tiles.forEach((tile, k) => {
    const bitmap = bitmaps[k]
    if (!bitmap) return
    ctx.drawImage(bitmap, tile.col * tileSize, tile.row * tileSize, tileSize, tileSize)
    bitmap.close()
  })
  return canvas
}
