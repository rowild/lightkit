/**
 * The page's handle on the shadow worker (browser only).
 *
 * Latest wins: a mask answer resolves `undefined` when a newer mask for the
 * same ring was asked for meanwhile, a horizon answer resolves `null` when a
 * newer horizon was asked for, and new grids make every older answer stale.
 * If no worker can start, the same core runs on the main thread, with the
 * mask cut to MASK_SIZE_DRAG so the page stays usable.
 */
import { MASK_SIZE_DRAG } from './constants'
import { gridExtent, type DemGrid } from './demGrid'
import { createEngineCore, type EngineAnswer, type EngineMessage } from './engineCore'
import type { TerrainMesh, TerrainMeshRequest } from './mesh3d'
import { lngLatToMercator } from './tiles'

type Ring = 'near' | 'far'
type Extent = [number, number, number, number]

export interface ShadowEngine {
  setGrids(near: DemGrid, far: DemGrid): Promise<void>
  horizon(observer: { lat: number; lng: number; height: number }): Promise<Float32Array | null>
  mask(request: { ring: Ring; sunAzimuth: number; sunAltitude: number; size: number; height: number }): Promise<Uint8Array | null | undefined>
  extent(ring: Ring): Extent
  groundHeight(lat: number, lng: number): Promise<number>
  /** The terrain mesh of a ring (spec 9); null when the grids changed meanwhile. */
  mesh(request: Omit<TerrainMeshRequest, 'baseHeight'>): Promise<TerrainMesh | null>
  dispose(): void
}

interface Pending { resolve: (value: EngineAnswer) => void; reject: (error: Error) => void }

export const createShadowEngine = (): ShadowEngine => {
  let worker: Worker | null = null
  try {
    worker = new Worker(new URL('../../workers/shadow.worker.ts', import.meta.url), { type: 'module' })
  } catch {
    worker = null
  }
  let local = worker ? null : createEngineCore()

  const pending = new Map<number, Pending>()
  let disposed = false
  let nextId = 1
  let generation = 0
  let latestHorizon = 0
  const latestMask: Record<Ring, number> = { near: 0, far: 0 }
  const extents: Record<Ring, Extent> = { near: [0, 0, 0, 0], far: [0, 0, 0, 0] }

  if (worker) {
    worker.onmessage = (event: MessageEvent<{ id: number; result?: EngineAnswer; error?: string }>) => {
      const p = pending.get(event.data.id)
      if (!p) return
      pending.delete(event.data.id)
      if (event.data.error !== undefined) p.reject(new Error(event.data.error))
      else p.resolve(event.data.result ?? null)
    }
    // A worker script that does not load (404, offline, wrong type) does not
    // throw in `new Worker`; it fires this. Move to the main thread for good:
    // the grids it held are lost, so the open requests fail and the next
    // setGrids starts over here.
    worker.onerror = (event) => {
      worker?.terminate()
      worker = null
      local = createEngineCore()
      for (const p of pending.values()) p.reject(new Error(event.message || 'Shadow worker failed'))
      pending.clear()
    }
  }

  const send = (message: EngineMessage, transfer: Transferable[] = []): { id: number; answer: Promise<EngineAnswer> } => {
    const id = nextId++
    if (disposed) return { id, answer: Promise.reject(new DOMException('Engine disposed', 'AbortError')) }
    if (!worker) {
      // A task, not a microtask, so a newer call can still make this one stale.
      const answer = new Promise<EngineAnswer>((resolve, reject) => setTimeout(() => {
        try { resolve(local!.handle(message)) } catch (error) { reject(error as Error) }
      }, 0))
      return { id, answer }
    }
    const answer = new Promise<EngineAnswer>((resolve, reject) => pending.set(id, { resolve, reject }))
    worker.postMessage({ id, message }, transfer)
    return { id, answer }
  }

  return {
    async setGrids (near, far) {
      generation++
      extents.near = gridExtent(near)
      extents.far = gridExtent(far)
      // The worker takes the grids' memory; the page keeps only the extents.
      await send({ type: 'setGrids', near, far }, [near.data.buffer, far.data.buffer]).answer
    },
    async horizon ({ lat, lng, height }) {
      const gen = generation
      const [mx, my] = lngLatToMercator(lng, lat)
      const { id, answer } = send({ type: 'horizon', mx, my, height })
      latestHorizon = id
      const result = await answer
      if (gen !== generation || id !== latestHorizon) return null
      return result as Float32Array | null
    },
    async mask ({ ring, sunAzimuth, sunAltitude, size, height }) {
      const gen = generation
      const { id, answer } = send({ type: 'mask', ring, sunAzimuth, sunAltitude, size: worker ? size : Math.min(size, MASK_SIZE_DRAG), height })
      latestMask[ring] = id
      const result = await answer
      if (gen !== generation || id !== latestMask[ring]) return undefined
      return result as Uint8Array | null
    },
    extent: ring => extents[ring],
    async groundHeight (lat, lng) {
      const [mx, my] = lngLatToMercator(lng, lat)
      return (await send({ type: 'groundHeight', mx, my }).answer) as number
    },
    async mesh (request) {
      const gen = generation
      const result = await send({ type: 'mesh', ...request }).answer
      return gen === generation ? (result as TerrainMesh | null) : null
    },
    dispose () {
      disposed = true
      worker?.terminate()
      worker = null
      for (const p of pending.values()) p.reject(new DOMException('Engine disposed', 'AbortError') as unknown as Error)
      pending.clear()
    }
  }
}
