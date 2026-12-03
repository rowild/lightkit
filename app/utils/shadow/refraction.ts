/**
 * The sun's upper edge as the eye sees it (spec 7.5), from the true altitude
 * of its centre: half the disc plus Sæmundsson's refraction, in degrees.
 * At -0.833° this is 0.0, so a flat horizon gives SunCalc's own sunrise.
 */
import { SUN_RADIUS_DEG } from './constants'

/** Far below the horizon refraction means nothing (and the formula breaks). */
const NO_REFRACTION_BELOW_DEG = -2
const DEG = Math.PI / 180

export const apparentUpperLimb = (altitude: number): number => {
  if (altitude < NO_REFRACTION_BELOW_DEG) return altitude
  const t = altitude + SUN_RADIUS_DEG
  return t + 1.02 / Math.tan((t + 10.3 / (t + 5.11)) * DEG) / 60
}
