/**
 * The shadow on flat ground (spec 7.2): which way it falls, and how long it is
 * for a thing of a given height. Plain TypeScript, tested under node.
 */
import {
  EARTH_RADIUS_M,
  HEIGHT_DEFAULT_M,
  HEIGHT_MAX_M,
  HEIGHT_MIN_M,
  MAX_FLAT_SHADOW_M,
  SUN_DOWN_ALT_DEG
} from './constants'

export interface FlatShadow {
  /** False when the sun is at or below SunCalc's sunrise altitude. */
  sunUp: boolean
  /** Degrees from north, clockwise: the direction the shadow points. */
  bearing: number
  /** Metres on the ground. 0 when the sun is down. */
  length: number
  /** True when the real shadow is longer than MAX_FLAT_SHADOW_M. */
  capped: boolean
}

const RAD = Math.PI / 180

const normalize = (degrees: number) => ((degrees % 360) + 360) % 360

/** A shadow points away from the sun. */
export const shadowBearing = (sunAzimuth: number): number => normalize(sunAzimuth + 180)

export const flatShadow = (height: number, sun: { azimuth: number; altitude: number }): FlatShadow => {
  const bearing = shadowBearing(sun.azimuth)
  if (sun.altitude <= SUN_DOWN_ALT_DEG) return { sunUp: false, bearing, length: 0, capped: false }
  if (height <= 0) return { sunUp: true, bearing, length: 0, capped: false }
  // Between sunrise altitude and 0° the disc is still in view, but the
  // geometric shadow runs to the horizon.
  const length = sun.altitude > 0 ? height / Math.tan(sun.altitude * RAD) : Infinity
  if (length > MAX_FLAT_SHADOW_M) return { sunUp: true, bearing, length: MAX_FLAT_SHADOW_M, capped: true }
  return { sunUp: true, bearing, length, capped: false }
}

/** The great-circle end point of a walk from a spot along a bearing. */
export const destination = (lat: number, lng: number, bearing: number, metres: number): { lat: number; lng: number } => {
  const d = metres / EARTH_RADIUS_M
  const b = bearing * RAD
  const p1 = lat * RAD
  const l1 = lng * RAD
  const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b))
  const l2 = l1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2))
  return { lat: p2 / RAD, lng: ((l2 / RAD + 540) % 360) - 180 }
}

const POINTS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'] as const

/** The nearest of the 16 compass points. */
export const compassPoint = (degrees: number): string =>
  POINTS[Math.round(normalize(degrees) / 22.5) % 16]!

/** A stored height that the control can show: 0 to 120, else the default. */
export const clampHeight = (value: unknown): number => {
  if (typeof value !== 'number' || !Number.isFinite(value)) return HEIGHT_DEFAULT_M
  return Math.min(HEIGHT_MAX_M, Math.max(HEIGHT_MIN_M, value))
}

/** The steps of the ladder that this version can show. */
export type ShadowLevel = 'flat' | 'terrain'

/** A stored step: only 'terrain' stays, everything else is 'flat'. */
export const clampLevel = (value: unknown): ShadowLevel => value === 'terrain' ? 'terrain' : 'flat'

/** A bearing as a whole number of degrees, 0 to 359: 359.6° reads as 0°, not 360°. */
export const degreesText = (deg: number): number => ((Math.round(deg) % 360) + 360) % 360

/** The sun's height in whole degrees. A sun that is up (refraction) never reads below 0°. */
export const altitudeText = (deg: number): number => Math.max(0, Math.round(deg))

/** A shadow length with its unit. The unit is picked after rounding, so 9.97 m reads "10 m". */
export const lengthText = (m: number): string => {
  if (Math.round(m * 10) / 10 < 10) return `${m.toFixed(1)} m`
  if (Math.round(m) < 1000) return `${Math.round(m)} m`
  return `${(m / 1000).toFixed(1)} km`
}
