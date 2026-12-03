import { describe, expect, it } from 'vitest'
import { apparentUpperLimb } from '../app/utils/shadow/refraction'
import { horizonAt, horizonProfile } from '../app/utils/shadow/horizon'
import { makeGrid } from './shadow-fixtures'

describe('apparentUpperLimb', () => {
  it('puts the upper edge on a flat horizon at SunCalc\'s sunrise', () => {
    expect(apparentUpperLimb(-0.833)).toBeCloseTo(0.0, 1)
    expect(apparentUpperLimb(0)).toBeCloseTo(0.713, 2)
    expect(apparentUpperLimb(10)).toBeCloseTo(10.355, 2)
  })
  it('leaves a sun far below the horizon alone', () => {
    expect(apparentUpperLimb(-10)).toBe(-10)
  })
})

describe('horizonProfile', () => {
  const near = makeGrid(5_000, 50, () => 500)
  // A wall 1000 m high, everywhere east of 10 km.
  const far = makeGrid(40_000, 200, x => (x >= 10_000 ? 1500 : 500))
  const profile = horizonProfile({ mx: 0, my: 0, height: 0 }, [near, far])

  it('has one value per half degree', () => {
    expect(profile).toHaveLength(720)
  })
  it('sees the wall in the east, lowered by the curve of the earth', () => {
    // atan((1000 - 6.83) / 10000) = 5.672°; the grid edge is blended over one cell.
    expect(horizonAt(profile, 90)).toBeGreaterThan(5.4)
    expect(horizonAt(profile, 90)).toBeLessThan(5.7)
  })
  it('sees open ground in the west, just below level', () => {
    expect(horizonAt(profile, 270)).toBeLessThanOrEqual(0)
    expect(horizonAt(profile, 270)).toBeGreaterThan(-0.5)
  })
  it('sees less of the wall toward the north-east', () => {
    expect(horizonAt(profile, 45)).toBeGreaterThan(3.5)
    expect(horizonAt(profile, 45)).toBeLessThan(4.2)
  })
  it('looks over the wall from high enough', () => {
    const high = horizonProfile({ mx: 0, my: 0, height: 1100 }, [near, far])
    expect(horizonAt(high, 90)).toBeLessThan(0)
  })
  it('wraps round north', () => {
    expect(horizonAt(profile, 360)).toBeCloseTo(horizonAt(profile, 0), 10)
    expect(horizonAt(profile, -90)).toBeCloseTo(horizonAt(profile, 270), 10)
    expect(horizonAt(profile, 90.25)).toBeCloseTo((profile[180]! + profile[181]!) / 2, 10)
  })
  it('is shaded by its own slope', () => {
    // Ground rising to the east at 45°: from the ground you look into the hill.
    const slope = makeGrid(5_000, 50, x => 500 + Math.max(0, x))
    const p = horizonProfile({ mx: 0, my: 0, height: 0 }, [slope])
    expect(horizonAt(p, 90)).toBeGreaterThan(40)
  })
  it('answers for a spot at the very edge of its grid', () => {
    const p = horizonProfile({ mx: 4_990, my: 0, height: 0 }, [near])
    expect(Number.isNaN(horizonAt(p, 90))).toBe(false)
  })
})
