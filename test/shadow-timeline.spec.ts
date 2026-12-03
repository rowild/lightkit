import { describe, expect, it } from 'vitest'
import { useSun } from '../app/composables/useSun'
import { buildShadowDay } from '../app/utils/shadow/day'
import { buildSpotDay, nextChange, spotStateAt } from '../app/utils/shadow/spotTimeline'

const flat = new Float32Array(720).fill(0)
const walled = new Float32Array(720).fill(10)
const pit = new Float32Array(720).fill(90)
const peak = new Float32Array(720).fill(-2)

describe('spotStateAt', () => {
  it('compares the sun with the terrain in its direction', () => {
    expect(spotStateAt({ altitude: 12, azimuth: 90 }, walled)).toBe('sun')
    expect(spotStateAt({ altitude: 5, azimuth: 90 }, walled)).toBe('shade')
    expect(spotStateAt({ altitude: -5, azimuth: 90 }, walled)).toBe('down')
  })
  it('sees the sun early from a peak', () => {
    expect(spotStateAt({ altitude: -0.9, azimuth: 90 }, peak)).toBe('sun')
  })
})

describe('buildSpotDay', () => {
  const date = new Date('2026-06-21T12:00:00')
  const [lat, lng] = [47.27, 11.39]
  const day = buildShadowDay(date, lat, lng)
  const times = useSun().getSolarTimes(date, lat, lng)

  it('on flat ground agrees with sunrise and sunset', () => {
    const spot = buildSpotDay(day.spanStart, day.spanEnd, lat, lng, flat)
    // Three minutes: one for the sampling step, two for SunCalc's own rounding of the event.
    expect(Math.abs(spot.firstSun! - times.sunrise.getTime())).toBeLessThanOrEqual(180_000)
    expect(Math.abs(spot.lastSun! - times.sunset.getTime())).toBeLessThanOrEqual(180_000)
    expect(spot.sunMinutes).toBeGreaterThan(15 * 60)
    expect(spot.intervals.some(i => i.state === 'shade')).toBe(false)
  })
  it('behind a 10° wall the sun comes later and leaves earlier', () => {
    const spot = buildSpotDay(day.spanStart, day.spanEnd, lat, lng, walled)
    expect(spot.firstSun! - times.sunrise.getTime()).toBeGreaterThan(30 * 60_000)
    expect(times.sunset.getTime() - spot.lastSun!).toBeGreaterThan(30 * 60_000)
    expect(spot.intervals.map(i => i.state)).toEqual(['down', 'shade', 'sun', 'shade', 'down'])
  })
  it('in a pit there is no direct sun', () => {
    const spot = buildSpotDay(day.spanStart, day.spanEnd, lat, lng, pit)
    expect(spot).toMatchObject({ firstSun: null, lastSun: null, sunMinutes: 0 })
  })
  it('covers the span without a gap', () => {
    const spot = buildSpotDay(day.spanStart, day.spanEnd, lat, lng, walled)
    expect(spot.intervals[0]!.start).toBe(day.spanStart)
    expect(spot.intervals.at(-1)!.end).toBe(day.spanEnd)
    for (let i = 1; i < spot.intervals.length; i++) {
      expect(spot.intervals[i]!.start).toBe(spot.intervals[i - 1]!.end)
    }
  })
  it('survives the polar night and the polar day', () => {
    const winter = new Date('2026-12-21T12:00:00')
    const night = buildShadowDay(winter, 78.2, 15.6)
    expect(buildSpotDay(night.spanStart, night.spanEnd, 78.2, 15.6, flat).sunMinutes).toBe(0)
    const summer = buildShadowDay(date, 78.2, 15.6)
    const polarDay = buildSpotDay(summer.spanStart, summer.spanEnd, 78.2, 15.6, flat)
    expect(polarDay.intervals.every(i => i.state === 'sun')).toBe(true)
  })
  it('names the next change', () => {
    const spot = buildSpotDay(day.spanStart, day.spanEnd, lat, lng, walled)
    expect(nextChange(spot, spot.firstSun! + 60_000)).toEqual({ at: spot.intervals[2]!.end, to: 'shade' })
    expect(nextChange(spot, day.spanEnd)).toBeNull()
  })
})
