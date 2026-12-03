import { describe, expect, it } from 'vitest'
import { useSun } from '../app/composables/useSun'
import { buildShadowDay, clampInstant, dayContaining, defaultInstant, followSpot, instantAt, isToday, shareOf, stepInstant } from '../app/utils/shadow/day'

const INNSBRUCK = [47.27, 11.39] as const
const june = new Date('2026-06-21T12:00:00')

describe('buildShadowDay', () => {
  it('spans the same day as the Day Schedule', () => {
    const day = buildShadowDay(june, ...INNSBRUCK)
    const segments = useSun().getSolarSegments(june, ...INNSBRUCK)
    expect(day.spanStart).toBe(segments[0]!.start.getTime())
    expect(day.spanEnd).toBe(segments.at(-1)!.end.getTime())
    expect(day.segments.map(s => s.name)).toEqual(segments.map(s => s.name))
  })
  it('still has a span where the sun never sets', () => {
    const day = buildShadowDay(june, 89.9, 0)
    expect(day.spanEnd - day.spanStart).toBeGreaterThan(20 * 3_600_000)
    expect(Number.isFinite(day.spanStart)).toBe(true)
  })
})

describe('the chosen instant', () => {
  const day = buildShadowDay(june, ...INNSBRUCK)
  it('stays inside the span', () => {
    expect(clampInstant(day, day.spanStart - 1)).toBe(day.spanStart)
    expect(clampInstant(day, day.spanEnd + 1)).toBe(day.spanEnd)
  })
  it('starts at now on today and at solar noon on another date', () => {
    const now = new Date('2026-06-21T09:30:00')
    expect(defaultInstant(day, june, ...INNSBRUCK, now)).toBe(now.getTime())
    const other = new Date('2026-06-25T08:00:00')
    const noon = useSun().getSolarTimes(june, ...INNSBRUCK).solarNoon.getTime()
    expect(defaultInstant(day, june, ...INNSBRUCK, other)).toBe(noon)
  })
  it('maps between the track and the clock', () => {
    expect(shareOf(day, day.spanStart)).toBe(0)
    expect(shareOf(day, day.spanEnd)).toBe(1)
    expect(instantAt(day, 0.5)).toBe((day.spanStart + day.spanEnd) / 2)
    expect(shareOf(day, instantAt(day, 0.25))).toBeCloseTo(0.25, 10)
  })
  it('steps by minutes and stops at the ends', () => {
    const t = instantAt(day, 0.5)
    expect(stepInstant(day, t, 5)).toBe(t + 300_000)
    expect(stepInstant(day, day.spanEnd, 60)).toBe(day.spanEnd)
  })
  it('knows today on the device calendar', () => {
    expect(isToday(new Date('2026-06-21T12:00:00'), new Date('2026-06-21T23:59:00'))).toBe(true)
    expect(isToday(new Date('2026-06-21T12:00:00'), new Date('2026-06-22T00:01:00'))).toBe(false)
  })
})

describe('dayContaining', () => {
  const TOKYO = [35.68, 139.69] as const
  it('is the day of the date when the moment lies in it', () => {
    const day = buildShadowDay(june, ...TOKYO)
    const t = (day.spanStart + day.spanEnd) / 2
    expect(dayContaining(june, ...TOKYO, t)).toEqual(day)
  })
  it('moves to the next or the previous day when the moment lies outside', () => {
    const day = buildShadowDay(june, ...TOKYO)
    for (const t of [day.spanEnd + 3 * 3_600_000, day.spanStart - 3 * 3_600_000]) {
      const found = dayContaining(june, ...TOKYO, t)
      expect(found.spanStart).toBeLessThanOrEqual(t)
      expect(found.spanEnd).toBeGreaterThanOrEqual(t)
    }
  })
})

describe('followSpot', () => {
  const day = buildShadowDay(june, ...INNSBRUCK)
  it('keeps a chosen time when the spot moves', () => {
    const t = instantAt(day, 0.3)
    expect(followSpot(day, t, false, new Date(instantAt(day, 0.9)))).toBe(t)
  })
  it('stays on the clock when live', () => {
    const now = new Date(instantAt(day, 0.9))
    expect(followSpot(day, instantAt(day, 0.3), true, now)).toBe(now.getTime())
  })
  it('clamps a chosen time into the new span', () => {
    expect(followSpot(day, day.spanEnd + 60_000, false, new Date(day.spanStart))).toBe(day.spanEnd)
  })
})
