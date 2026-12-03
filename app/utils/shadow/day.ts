/**
 * The shadow day: the span the day bar shows, and the one instant the user has
 * chosen on it (spec 6). The span is the Day Schedule's own span, from the
 * nadir before to the nadir after, so the two tools never disagree.
 */
import { useSun, type SolarSegment } from '../../composables/useSun'
import { sunTimeFor } from '../skyGeometry'

export interface ShadowDay {
  spanStart: number
  spanEnd: number
  segments: SolarSegment[]
}

const HOUR_MS = 3_600_000
const MINUTE_MS = 60_000

export const buildShadowDay = (date: Date, lat: number, lng: number): ShadowDay => {
  const segments = useSun().getSolarSegments(date, lat, lng)
  // The same fallback as the sky model: a day without segments is noon ± 12 h.
  const spanStart = segments[0]?.start.getTime() ?? date.getTime() - 12 * HOUR_MS
  const spanEnd = segments.at(-1)?.end.getTime() ?? date.getTime() + 12 * HOUR_MS
  return { spanStart, spanEnd, segments }
}

export const clampInstant = (day: ShadowDay, t: number): number =>
  Math.min(day.spanEnd, Math.max(day.spanStart, t))

/** Now on today, solar noon on any other date, always inside the span. */
export const defaultInstant = (day: ShadowDay, date: Date, lat: number, lng: number, now: Date): number =>
  clampInstant(day, sunTimeFor(date, lat, lng, now).getTime())

/** Where an instant sits on the track, 0 to 1. */
export const shareOf = (day: ShadowDay, t: number): number => {
  const width = day.spanEnd - day.spanStart
  if (width <= 0) return 0
  return Math.min(1, Math.max(0, (t - day.spanStart) / width))
}

/** The instant at a place on the track, 0 to 1. */
export const instantAt = (day: ShadowDay, share: number): number =>
  day.spanStart + Math.min(1, Math.max(0, share)) * (day.spanEnd - day.spanStart)

export const stepInstant = (day: ShadowDay, t: number, minutes: number): number =>
  clampInstant(day, t + minutes * MINUTE_MS)

/** Same day on the device's calendar. */
export const isToday = (date: Date, now: Date): boolean =>
  date.getFullYear() === now.getFullYear() &&
  date.getMonth() === now.getMonth() &&
  date.getDate() === now.getDate()

const DAY_MS = 24 * HOUR_MS

/**
 * The shadow day whose span holds the moment t. The span runs nadir to nadir,
 * so late at night or in a far time zone "now" can lie in the day before or
 * after the calendar date. Falls back to the date's own day.
 */
export const dayContaining = (date: Date, lat: number, lng: number, t: number): ShadowDay => {
  const day = buildShadowDay(date, lat, lng)
  if (t >= day.spanStart && t <= day.spanEnd) return day
  const step = t > day.spanEnd ? DAY_MS : -DAY_MS
  const other = buildShadowDay(new Date(date.getTime() + step), lat, lng)
  return t >= other.spanStart && t <= other.spanEnd ? other : day
}

/** The instant after the spot moves: the clock when live, else the chosen time, in the span. */
export const followSpot = (day: ShadowDay, instant: number, live: boolean, now: Date): number =>
  clampInstant(day, live ? now.getTime() : instant)
