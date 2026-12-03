/**
 * Loads the two height rings of a spot (spec 8.2). Browser only.
 *
 * Every tile of a source, or none: if a tile fails twice, the whole place is
 * loaded again from the next source. A place is never calculated from a part
 * of its tiles. An abort stops at once and tries no other source.
 */
import { assembleGrid, type DemGrid } from './demGrid'
import { DEM_SOURCES, demUrls, estimateBytes, planDem, type DemPlan, type DemSource } from './demSources'
import { decodeTerrarium } from './terrarium'
import { DEM_CACHE, getTile, hasTile } from './tileStore'

/** At most this many tile requests at one time. */
const PARALLEL = 6

export const decodeTileImage = async (blob: Blob, tileSize: number): Promise<Float32Array> => {
  const bitmap = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
  try {
    if (bitmap.width !== tileSize || bitmap.height !== tileSize) throw new Error(`Tile is ${bitmap.width} px, not ${tileSize}`)
    const canvas: OffscreenCanvas | HTMLCanvasElement = typeof OffscreenCanvas !== 'undefined'
      ? new OffscreenCanvas(tileSize, tileSize)
      : Object.assign(document.createElement('canvas'), { width: tileSize, height: tileSize })
    const ctx = canvas.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
    ctx.drawImage(bitmap, 0, 0)
    return decodeTerrarium(ctx.getImageData(0, 0, tileSize, tileSize).data)
  } finally {
    bitmap.close()
  }
}

export const missingTiles = async (plan: DemPlan): Promise<{ near: number; far: number }> => {
  const urls = demUrls(plan)
  const count = async (list: string[]) => (await Promise.all(list.map(u => hasTile(DEM_CACHE, u)))).filter(have => !have).length
  return { near: await count(urls.near), far: await count(urls.far) }
}

const isAbort = (error: unknown) => (error as { name?: string })?.name === 'AbortError'

/**
 * Runs the jobs with at most `limit` at a time, results in job order. After
 * the first failure no new job starts: a source that failed must not go on
 * downloading in the background.
 */
/** The bytes still to load for a place: 0 when any source holds all of it (spec 8.2). */
export const missingPlaceBytes = async (lat: number, lng: number): Promise<number> => {
  const plans = DEM_SOURCES.map(s => planDem(lat, lng, s))
  const missing = await Promise.all(plans.map(p => missingTiles(p)))
  return missing.some(m => m.near + m.far === 0) ? 0 : estimateBytes(plans[0]!, missing[0]!)
}

export const pool = async <T>(jobs: (() => Promise<T>)[], limit: number, signal: AbortSignal): Promise<T[]> => {
  const results: T[] = new Array(jobs.length)
  let next = 0
  let failed = false
  const worker = async () => {
    while (next < jobs.length && !failed) {
      signal.throwIfAborted()
      const k = next++
      try {
        results[k] = await jobs[k]!()
      } catch (error) {
        failed = true
        throw error
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, jobs.length) }, worker))
  return results
}

/** A source that holds every tile of the place goes first, so nothing is downloaded again. */
export const orderSources = (sources: DemSource[], complete: boolean[]): DemSource[] =>
  [...sources.filter((_, k) => complete[k]), ...sources.filter((_, k) => !complete[k])]

const loadSource = async (
  lat: number,
  lng: number,
  source: DemSource,
  outer: { signal: AbortSignal; onProgress: (loadedBytes: number, totalBytes: number) => void }
) => {
  // Its own signal: it follows the user's, and the first failed tile stops
  // every other download of this source.
  const ctrl = new AbortController()
  const follow = () => ctrl.abort(outer.signal.reason)
  if (outer.signal.aborted) follow()
  else outer.signal.addEventListener('abort', follow, { once: true })
  const opts = { signal: ctrl.signal, onProgress: outer.onProgress }
  try {
    return await loadSourceWith(lat, lng, source, opts)
  } catch (error) {
    ctrl.abort()
    throw error
  } finally {
    outer.signal.removeEventListener('abort', follow)
  }
}

const loadSourceWith = async (
  lat: number,
  lng: number,
  source: DemSource,
  opts: { signal: AbortSignal; onProgress: (loadedBytes: number, totalBytes: number) => void }
) => {
  const plan = planDem(lat, lng, source)
  const urls = demUrls(plan)
  // Only tiles that are not cached yet count toward the progress.
  const missing = new Set<string>()
  for (const url of [...urls.near, ...urls.far]) if (!(await hasTile(DEM_CACHE, url))) missing.add(url)
  const totalBytes = estimateBytes(plan, {
    near: urls.near.filter(u => missing.has(u)).length,
    far: urls.far.filter(u => missing.has(u)).length
  })
  let loadedBytes = 0
  opts.onProgress(0, totalBytes)
  const fetchOne = async (url: string): Promise<Float32Array> => {
    let blob: Blob
    try {
      blob = await getTile(DEM_CACHE, url, opts.signal)
    } catch (error) {
      if (isAbort(error)) throw error
      blob = await getTile(DEM_CACHE, url, opts.signal) // one retry
    }
    if (missing.has(url)) {
      loadedBytes += blob.size
      opts.onProgress(loadedBytes, Math.max(totalBytes, loadedBytes))
    }
    return decodeTileImage(blob, source.tileSize)
  }
  const near = await pool(urls.near.map(u => () => fetchOne(u)), PARALLEL, opts.signal)
  const far = await pool(urls.far.map(u => () => fetchOne(u)), PARALLEL, opts.signal)
  return {
    near: assembleGrid(plan.near, source.tileSize, near, lat),
    far: assembleGrid(plan.far, source.tileSize, far, lat),
    source
  }
}

export const loadDem = async (
  lat: number,
  lng: number,
  opts: { signal: AbortSignal; onProgress: (loadedBytes: number, totalBytes: number) => void }
): Promise<{ near: DemGrid; far: DemGrid; source: DemSource }> => {
  let lastError: unknown = new Error('No height source')
  const complete = await Promise.all(DEM_SOURCES.map(async s => {
    const m = await missingTiles(planDem(lat, lng, s))
    return m.near + m.far === 0
  }))
  for (const source of orderSources(DEM_SOURCES, complete)) {
    try {
      return await loadSource(lat, lng, source, opts)
    } catch (error) {
      if (isAbort(error) || opts.signal.aborted) throw error
      lastError = error
    }
  }
  throw lastError
}
