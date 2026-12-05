import { describe, expect, it } from 'vitest'
import { SUN_STREAK_STOPS, SUN_STREAK_WIDTH } from '../app/utils/shadow/mapLayers'

const alpha = (rgba: string) => Number(rgba.match(/,\s*([\d.]+)\)$/)![1])

describe('sun streak', () => {
  it('is see-through at the sun end (0) and full at the spot (1)', () => {
    expect(SUN_STREAK_STOPS[0]![0]).toBe(0)
    expect(alpha(SUN_STREAK_STOPS[0]![1])).toBe(0)
    expect(SUN_STREAK_STOPS.at(-1)![0]).toBe(1)
    expect(alpha(SUN_STREAK_STOPS.at(-1)![1])).toBe(1)
  })

  it('only gets stronger toward the spot', () => {
    for (let i = 1; i < SUN_STREAK_STOPS.length; i++) {
      expect(SUN_STREAK_STOPS[i]![0]).toBeGreaterThan(SUN_STREAK_STOPS[i - 1]![0])
      expect(alpha(SUN_STREAK_STOPS[i]![1])).toBeGreaterThan(alpha(SUN_STREAK_STOPS[i - 1]![1]))
    }
  })

  it('is thinner than before (3 px)', () => {
    expect(SUN_STREAK_WIDTH).toBeLessThan(3)
  })
})
