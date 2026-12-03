/**
 * The shadow mask (spec 7.6): for one moment, one byte per cell over a ring,
 * 255 shade and 0 sun. From each cell a ray goes toward the sun; the cell is
 * in shade when the terrain rises above the ray. It uses the same sun angle
 * as the spot state (spec 7.5), so the mask at the spot and the reading agree.
 */
import { EARTH_RADIUS_M, REFRACTION_K, SUN_DOWN_ALT_DEG } from './constants'
import { heightAt, type DemGrid } from './demGrid'
import { apparentUpperLimb } from './refraction'

export interface MaskRequest {
  target: DemGrid
  /** Finest first; may include the target. */
  occluders: DemGrid[]
  sunAzimuth: number
  /** The true altitude of the sun's centre, as SunCalc gives it. */
  sunAltitude: number
  /** Cells per edge, over the whole target extent, row 0 north. */
  size: number
  /** Metres above the ground. */
  height: number
}

/** The first step out, in target cells. */
const FIRST_STEP_CELLS = 1.5
/** Each step is this share of the distance, but never less than one cell. */
const STEP_GROWTH = 0.03
const SHADE = 255
const DEG = Math.PI / 180
const CURVE = (1 - REFRACTION_K) / (2 * EARTH_RADIUS_M)

export const shadowMask = (request: MaskRequest): Uint8Array | null => {
  const { target, occluders, size, height } = request
  if (request.sunAltitude <= SUN_DOWN_ALT_DEG) return null
  const tanSun = Math.tan(apparentUpperLimb(request.sunAltitude) * DEG)
  const scale = target.groundScale
  const az = request.sunAzimuth * DEG
  const dx = Math.sin(az) / scale
  const dy = Math.cos(az) / scale
  const top = Math.max(...occluders.map(g => g.maxHeight))
  const edgeX = (target.width * target.cell) / size
  const edgeY = (target.height * target.cell) / size
  const firstD = FIRST_STEP_CELLS * target.cell * scale
  const mask = new Uint8Array(size * size)

  for (let j = 0; j < size; j++) {
    const my = target.originY - (j + 0.5) * edgeY
    for (let i = 0; i < size; i++) {
      const mx = target.originX + (i + 0.5) * edgeX
      const base = heightAt(target, mx, my) + height
      let d = firstD
      for (;;) {
        const ray = base + d * tanSun + d * d * CURVE
        if (ray > top) break
        let h = NaN
        let cell = 0
        for (const grid of occluders) {
          h = heightAt(grid, mx + d * dx, my + d * dy)
          if (!Number.isNaN(h)) { cell = grid.cell * scale; break }
        }
        if (Number.isNaN(h)) break
        if (h > ray) { mask[j * size + i] = SHADE; break }
        d += Math.max(d * STEP_GROWTH, cell)
      }
    }
  }
  return mask
}
