/**
 * What the shadow worker does, as plain functions: it holds the two height
 * grids and answers one message at a time. The worker runs it off the main
 * thread; engine.ts runs it on the main thread when no worker can start.
 */
import { heightAt, type DemGrid } from './demGrid'
import { horizonProfile } from './horizon'
import { shadowMask } from './mask'
import { buildTerrainMesh, type TerrainMesh, type TerrainMeshRequest } from './mesh3d'
import { lngLatToMercator } from './tiles'

export type EngineMessage =
  | { type: 'setGrids'; near: DemGrid; far: DemGrid }
  | { type: 'horizon'; mx: number; my: number; height: number }
  | { type: 'mask'; ring: 'near' | 'far'; sunAzimuth: number; sunAltitude: number; size: number; height: number }
  | { type: 'groundHeight'; mx: number; my: number }
  | ({ type: 'mesh' } & TerrainMeshRequest)

export type EngineAnswer = Float32Array | Uint8Array | TerrainMesh | number | null | true

export const createEngineCore = () => {
  let near: DemGrid | null = null
  let far: DemGrid | null = null

  const ground = (mx: number, my: number) => {
    const h = heightAt(near!, mx, my)
    return Number.isNaN(h) ? heightAt(far!, mx, my) : h
  }

  const handle = (message: EngineMessage): EngineAnswer => {
    if (message.type === 'setGrids') {
      near = message.near
      far = message.far
      return true
    }
    if (!near || !far) return null
    switch (message.type) {
      case 'horizon':
        return horizonProfile({ mx: message.mx, my: message.my, height: message.height }, [near, far])
      case 'mask':
        return shadowMask({
          target: message.ring === 'near' ? near : far,
          occluders: [near, far],
          sunAzimuth: message.sunAzimuth,
          sunAltitude: message.sunAltitude,
          size: message.size,
          height: message.height
        })
      case 'groundHeight':
        return ground(message.mx, message.my)
      case 'mesh': {
        // Both rings measure from the same ground under the spot, so they meet.
        const [mx, my] = lngLatToMercator(message.centre.lng, message.centre.lat)
        const base = ground(mx, my)
        const { type: _type, ring, ...request } = message
        return buildTerrainMesh(ring === 'near' ? near : far, { ...request, baseHeight: Number.isNaN(base) ? undefined : base })
      }
    }
  }

  return { handle }
}
