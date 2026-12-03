import { describe, expect, it } from 'vitest'
import { AUTO_LOAD_LIMIT_BYTES } from '../app/utils/shadow/constants'
import { decideLoad, durationText, mayBeSlowIn3d, nextChangeText, shadeBands, spotStateText, stageLine, sunMovedFor3d } from '../app/utils/shadow/terrainText'
import type { SpotDay } from '../app/utils/shadow/spotTimeline'

describe('decideLoad (spec 8.2, 8.3)', () => {
  const base = { lat: 47.27, bytes: 4_000_000, saveData: false, online: true }
  it('offers no height data near the pole', () => {
    expect(decideLoad({ ...base, lat: 85 })).toBe('unavailable')
    expect(decideLoad({ ...base, lat: -84.5 })).toBe('unavailable')
  })
  it('loads a place that is cached, or small', () => {
    expect(decideLoad({ ...base, bytes: 0 })).toBe('load')
    expect(decideLoad({ ...base, bytes: 0, online: false })).toBe('load')
    expect(decideLoad({ ...base, bytes: AUTO_LOAD_LIMIT_BYTES - 1 })).toBe('load')
  })
  it('asks before a big download, and always when data is saved', () => {
    expect(decideLoad(base)).toBe('ask')
    expect(decideLoad({ ...base, bytes: 1000, saveData: true })).toBe('ask')
  })
  it('says offline when something is missing and there is no internet', () => {
    expect(decideLoad({ ...base, online: false })).toBe('offline')
    expect(decideLoad({ ...base, bytes: 1000, online: false })).toBe('offline')
  })
})

const H = 3_600_000
const day: SpotDay = {
  intervals: [
    { state: 'down', start: 0, end: 7 * H },
    { state: 'shade', start: 7 * H, end: 9 * H },
    { state: 'sun', start: 9 * H, end: 15 * H },
    { state: 'shade', start: 15 * H, end: 16 * H },
    { state: 'down', start: 16 * H, end: 24 * H }
  ],
  firstSun: 9 * H,
  lastSun: 15 * H,
  sunMinutes: 360
}

describe('reading text in Mountains (spec 5)', () => {
  it('names the state', () => {
    expect(spotStateText('sun')).toBe('In sun')
    expect(spotStateText('shade')).toBe('In shade')
    expect(spotStateText('down')).toBe('The sun is down')
  })
  it('writes a duration in hours and minutes', () => {
    expect(durationText(328)).toBe('5 h 28 min')
    expect(durationText(45)).toBe('45 min')
    expect(durationText(120)).toBe('2 h')
  })
  it('names the next change', () => {
    const fmt = (t: number) => `${t / H}h`
    expect(nextChangeText(day, 10 * H, fmt)).toBe('Shade begins 15h')
    expect(nextChangeText(day, 8 * H, fmt)).toBe('Sun begins 9h')
    expect(nextChangeText(day, 15.5 * H, fmt)).toBe('The sun sets 16h')
    expect(nextChangeText(day, 20 * H, fmt)).toBeNull()
  })
  it('hatches only the shade while the sun is up', () => {
    expect(shadeBands(day)).toEqual([{ start: 7 * H, end: 9 * H }, { start: 15 * H, end: 16 * H }])
    expect(shadeBands(null)).toEqual([])
  })
})

describe('the 3D stage (spec 5, plan Task 17)', () => {
  const fmt = (t: number) => `${t / H}h`
  it('says the state and how long it lasts', () => {
    expect(stageLine('sun', day, 10 * H, fmt)).toBe('In sun · until 15h')
    expect(stageLine('shade', day, 8 * H, fmt)).toBe('In shade · until 9h')
    expect(stageLine('down', day, 20 * H, fmt)).toBe('The sun is down')
    expect(stageLine('sun', null, 10 * H, fmt)).toBe('In sun')
  })
  it('warns a small device, and only then', () => {
    expect(mayBeSlowIn3d({ deviceMemory: 4, hardwareConcurrency: 8 })).toBe(true)
    expect(mayBeSlowIn3d({ deviceMemory: 8, hardwareConcurrency: 4 })).toBe(true)
    expect(mayBeSlowIn3d({ deviceMemory: 8, hardwareConcurrency: 8 })).toBe(false)
    // Safari and Firefox do not tell the memory: no warning from a missing number.
    expect(mayBeSlowIn3d({ hardwareConcurrency: 8 })).toBe(false)
  })
})

describe('the 3D stage redraws the sun only when it moved (review finding 1)', () => {
  const sun = { azimuth: 180, altitude: 20 }
  it('ignores a live clock tick', () => {
    // One second moves the sun by about 0.004°.
    expect(sunMovedFor3d(sun, { azimuth: 180.004, altitude: 20.001 })).toBe(false)
  })
  it('redraws for a real move, a first sun, and the sun setting', () => {
    expect(sunMovedFor3d(sun, { azimuth: 180.1, altitude: 20 })).toBe(true)
    expect(sunMovedFor3d(null, sun)).toBe(true)
    expect(sunMovedFor3d({ azimuth: 240, altitude: -0.83 }, { azimuth: 240.001, altitude: -0.834 })).toBe(true)
  })
})
