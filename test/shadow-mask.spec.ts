import { describe, expect, it } from 'vitest'
import { horizonProfile } from '../app/utils/shadow/horizon'
import { shadowMask } from '../app/utils/shadow/mask'
import { spotStateAt } from '../app/utils/shadow/spotTimeline'
import { makeGrid } from './shadow-fixtures'

// 5 km × 5 km, 50 m cells, a north-south ridge 1000 m high between x = 500 and 650 m.
const ridge = makeGrid(2_500, 50, x => (x >= 500 && x < 650 ? 1500 : 500))
const at = (mask: Uint8Array, i: number, j: number) => mask[j * 100 + i]
const request = (sunAzimuth: number, sunAltitude: number) =>
  ({ target: ridge, occluders: [ridge], sunAzimuth, sunAltitude, size: 100, height: 0 })

describe('shadowMask', () => {
  it('shades the ground behind a ridge, seen from the sun', () => {
    const morning = shadowMask(request(90, 10))!
    expect(at(morning, 30, 50)).toBe(255)   // 1.5 km west of the ridge
    expect(at(morning, 80, 50)).toBe(0)     // east of it, facing the sun
    const evening = shadowMask(request(270, 10))!
    expect(at(evening, 30, 50)).toBe(0)
    expect(at(evening, 80, 50)).toBe(255)
  })
  it('shortens the shadow as the sun climbs', () => {
    // 1000 m / tan(40°) = 1192 m: 1.5 km west of the ridge is in the sun again.
    expect(at(shadowMask(request(90, 40))!, 30, 50)).toBe(0)
    expect(at(shadowMask(request(90, 40))!, 55, 50)).toBe(255)
  })
  it('lifts a drone out of the shade', () => {
    const lifted = shadowMask({ ...request(90, 10), height: 900 })!
    expect(at(lifted, 30, 50)).toBe(0)
  })
  it('has no mask when the sun is down', () => {
    expect(shadowMask(request(90, -5))).toBeNull()
  })
  it('agrees with the spot state at the same place', () => {
    const [mx, my] = [-2_500 + 30.5 * 50, 2_500 - 50.5 * 50]
    const profile = horizonProfile({ mx, my, height: 0 }, [ridge])
    for (const altitude of [5, 20, 30, 40, 60]) {
      const state = spotStateAt({ altitude, azimuth: 90 }, profile)
      const cell = at(shadowMask(request(90, altitude))!, 30, 50)
      expect(cell === 255 ? 'shade' : 'sun').toBe(state)
    }
  })
  it('resamples to the size asked for', () => {
    const small = shadowMask({ ...request(90, 10), size: 25 })!
    expect(small).toHaveLength(625)
    expect(small[12 * 25 + 7]).toBe(255)
    expect(small[12 * 25 + 20]).toBe(0)
  })
})
