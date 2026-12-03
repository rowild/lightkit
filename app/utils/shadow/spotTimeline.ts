/**
 * Sun or shade at the spot (spec 7.5): one moment, and the whole day.
 * The day is one state per minute, merged into intervals.
 */
import { useSun } from '../../composables/useSun'
import { SUN_DOWN_ALT_DEG } from './constants'
import { horizonAt } from './horizon'
import { apparentUpperLimb } from './refraction'

export type SpotState = 'sun' | 'shade' | 'down'

export interface SpotInterval { state: SpotState; start: number; end: number }

export interface SpotDay {
  intervals: SpotInterval[]
  firstSun: number | null
  lastSun: number | null
  sunMinutes: number
}

const MINUTE_MS = 60_000

export const spotStateAt = (sun: { altitude: number; azimuth: number }, profile: Float32Array): SpotState => {
  if (apparentUpperLimb(sun.altitude) > horizonAt(profile, sun.azimuth)) return 'sun'
  if (sun.altitude <= SUN_DOWN_ALT_DEG) return 'down'
  return 'shade'
}

export const buildSpotDay = (
  spanStart: number,
  spanEnd: number,
  lat: number,
  lng: number,
  profile: Float32Array,
  stepMs = MINUTE_MS
): SpotDay => {
  const sunCalc = useSun()
  const intervals: SpotInterval[] = []
  for (let t = spanStart; t < spanEnd; t += stepMs) {
    const state = spotStateAt(sunCalc.getSunPosition(new Date(t), lat, lng), profile)
    const last = intervals.at(-1)
    if (last && last.state === state) continue
    if (last) last.end = t
    intervals.push({ state, start: t, end: spanEnd })
  }
  const sun = intervals.filter(i => i.state === 'sun')
  return {
    intervals,
    firstSun: sun[0]?.start ?? null,
    lastSun: sun.at(-1)?.end ?? null,
    sunMinutes: Math.round(sun.reduce((sum, i) => sum + (i.end - i.start), 0) / MINUTE_MS)
  }
}

/** When the state at t changes next, and to what; null in the last interval. */
export const nextChange = (day: SpotDay, t: number): { at: number; to: SpotState } | null => {
  const k = day.intervals.findIndex(i => i.start <= t && t < i.end)
  if (k < 0 || k === day.intervals.length - 1) return null
  return { at: day.intervals[k]!.end, to: day.intervals[k + 1]!.state }
}
