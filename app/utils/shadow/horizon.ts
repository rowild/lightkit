/**
 * The horizon round a spot (spec 7.4): for each direction, the highest angle
 * at which the terrain rises, lowered by the curve of the Earth (with
 * refraction). Plain math on height grids, no browser.
 */
import { EARTH_RADIUS_M, HORIZON_STEPS, REFRACTION_K } from './constants'
import { heightAt, type DemGrid } from './demGrid'

export interface Observer {
  /** Mercator metres. */
  mx: number
  my: number
  /** Metres above the ground. */
  height: number
}

/** The first step out, in cells of the finest grid. */
const FIRST_STEP_CELLS = 1.5
/** Each step is this share of the distance, but never less than one cell. */
const STEP_GROWTH = 0.015
/** A direction with no terrain at all. */
const NO_HORIZON_DEG = -90
const DEG = Math.PI / 180
const CURVE = (1 - REFRACTION_K) / (2 * EARTH_RADIUS_M)

/** The height at a point from the finest grid that holds it, with that grid. */
const sample = (grids: DemGrid[], mx: number, my: number): { h: number; grid: DemGrid } | null => {
  for (const grid of grids) {
    const h = heightAt(grid, mx, my)
    if (!Number.isNaN(h)) return { h, grid }
  }
  return null
}

/** `grids` finest first. One angle in degrees per direction, from north clockwise. */
export const horizonProfile = (observer: Observer, grids: DemGrid[], steps = HORIZON_STEPS): Float32Array => {
  const profile = new Float32Array(steps).fill(NO_HORIZON_DEG)
  const here = sample(grids, observer.mx, observer.my)
  if (!here) return profile
  const hObserver = here.h + observer.height
  const finest = grids[0]!
  const scale = finest.groundScale
  const firstD = FIRST_STEP_CELLS * finest.cell * scale

  for (let k = 0; k < steps; k++) {
    const az = (k * 360 / steps) * DEG
    const dx = Math.sin(az) / scale
    const dy = Math.cos(az) / scale
    let best = NO_HORIZON_DEG
    let d = firstD
    for (;;) {
      const s = sample(grids, observer.mx + d * dx, observer.my + d * dy)
      if (!s) break
      const angle = Math.atan2(s.h - hObserver - d * d * CURVE, d) / DEG
      if (angle > best) best = angle
      d += Math.max(d * STEP_GROWTH, s.grid.cell * scale)
    }
    profile[k] = best
  }
  return profile
}

/** The horizon in any direction, between the two nearest steps, round north. */
export const horizonAt = (profile: Float32Array, azimuth: number): number => {
  const n = profile.length
  const f = ((((azimuth % 360) + 360) % 360) / 360) * n
  const i0 = Math.floor(f) % n
  const i1 = (i0 + 1) % n
  const t = f - Math.floor(f)
  return profile[i0]! * (1 - t) + profile[i1]! * t
}
