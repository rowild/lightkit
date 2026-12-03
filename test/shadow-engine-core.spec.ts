import { describe, expect, it } from 'vitest'
import { createEngineCore } from '../app/utils/shadow/engineCore'
import { makeGrid } from './shadow-fixtures'

const near = () => makeGrid(2_500, 50, x => (x >= 500 && x < 650 ? 1500 : 500))
const far = () => makeGrid(10_000, 200, () => 500)

describe('the engine core (worker or main thread)', () => {
  it('answers nothing before it has grids', () => {
    const core = createEngineCore()
    expect(core.handle({ type: 'mask', ring: 'near', sunAzimuth: 90, sunAltitude: 10, size: 10, height: 0 })).toBeNull()
    expect(core.handle({ type: 'horizon', mx: 0, my: 0, height: 0 })).toBeNull()
  })
  it('computes a mask for the ring asked for', () => {
    const core = createEngineCore()
    core.handle({ type: 'setGrids', near: near(), far: far() })
    const mask = core.handle({ type: 'mask', ring: 'near', sunAzimuth: 90, sunAltitude: 10, size: 100, height: 0 }) as Uint8Array
    expect(mask[50 * 100 + 30]).toBe(255)
    expect(mask[50 * 100 + 80]).toBe(0)
    expect((core.handle({ type: 'mask', ring: 'far', sunAzimuth: 90, sunAltitude: 10, size: 20, height: 0 }) as Uint8Array).length).toBe(400)
  })
  it('gives the horizon and the ground height', () => {
    const core = createEngineCore()
    core.handle({ type: 'setGrids', near: near(), far: far() })
    const profile = core.handle({ type: 'horizon', mx: -975, my: -25, height: 0 }) as Float32Array
    expect(profile).toHaveLength(720)
    expect(profile[180]!).toBeGreaterThan(30)
    expect(core.handle({ type: 'groundHeight', mx: 575, my: 0 })).toBe(1500)
    expect(core.handle({ type: 'groundHeight', mx: 50_000, my: 0 })).toBeNaN()
  })
})
