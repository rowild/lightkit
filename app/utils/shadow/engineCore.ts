/**
 * What the shadow worker does, as plain functions: it holds the two height
 * grids and answers one message at a time. The worker runs it off the main
 * thread; engine.ts runs it on the main thread when no worker can start.
 */
import { heightAt, type DemGrid } from './demGrid'
import { horizonProfile } from './horizon'
import { shadowMask } from './mask'

export type EngineMessage =
  | { type: 'setGrids'; near: DemGrid; far: DemGrid }
  | { type: 'horizon'; mx: number; my: number; height: number }
  | { type: 'mask'; ring: 'near' | 'far'; sunAzimuth: number; sunAltitude: number; size: number; height: number }
  | { type: 'groundHeight'; mx: number; my: number }

export type EngineAnswer = Float32Array | Uint8Array | number | null | true

export const createEngineCore = () => {
  let near: DemGrid | null = null
  let far: DemGrid | null = null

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
      case 'groundHeight': {
        const h = heightAt(near, message.mx, message.my)
        return Number.isNaN(h) ? heightAt(far, message.mx, message.my) : h
      }
    }
  }

  return { handle }
}
