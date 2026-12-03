/**
 * A height grid: whole tiles side by side, kept in Web Mercator (spec 7.3).
 * Cell (i, j) has its centre at originX + (i + 0.5) * cell, originY - (j + 0.5) * cell.
 */
import { MERCATOR_RADIUS_M } from './constants'
import type { TilePlan } from './tiles'

const C = 2 * Math.PI * MERCATOR_RADIUS_M

export interface DemGrid {
  data: Float32Array
  width: number
  height: number
  /** Mercator metres of the top-left corner. */
  originX: number
  originY: number
  /** Mercator metres per cell. */
  cell: number
  /** Ground metres per Mercator metre: cos(latitude of the spot). */
  groundScale: number
  maxHeight: number
}

/** `parts` are the decoded tiles in the order of `plan.tiles`. */
export const assembleGrid = (plan: TilePlan, tileSize: number, parts: Float32Array[], lat0: number): DemGrid => {
  const width = plan.cols * tileSize
  const height = plan.rows * tileSize
  const data = new Float32Array(width * height)
  plan.tiles.forEach((tile, k) => {
    const part = parts[k]!
    for (let r = 0; r < tileSize; r++) {
      data.set(part.subarray(r * tileSize, (r + 1) * tileSize), (tile.row * tileSize + r) * width + tile.col * tileSize)
    }
  })
  let maxHeight = -Infinity
  for (let i = 0; i < data.length; i++) if (data[i]! > maxHeight) maxHeight = data[i]!
  const span = C / 2 ** plan.z
  return {
    data,
    width,
    height,
    originX: plan.x0 * span - C / 2,
    originY: C / 2 - plan.y0 * span,
    cell: span / tileSize,
    groundScale: Math.cos((lat0 * Math.PI) / 180),
    maxHeight
  }
}

/** Bilinear between cell centres; the nearest cell near the edge; NaN outside. */
export const heightAt = (grid: DemGrid, mx: number, my: number): number => {
  const gx = (mx - grid.originX) / grid.cell
  const gy = (grid.originY - my) / grid.cell
  if (!(gx >= 0 && gx <= grid.width && gy >= 0 && gy <= grid.height)) return NaN
  const fx = Math.min(grid.width - 1, Math.max(0, gx - 0.5))
  const fy = Math.min(grid.height - 1, Math.max(0, gy - 0.5))
  const i0 = Math.floor(fx)
  const j0 = Math.floor(fy)
  const i1 = Math.min(i0 + 1, grid.width - 1)
  const j1 = Math.min(j0 + 1, grid.height - 1)
  const tx = fx - i0
  const ty = fy - j0
  const d = grid.data
  const w = grid.width
  const top = d[j0 * w + i0]! * (1 - tx) + d[j0 * w + i1]! * tx
  const bottom = d[j1 * w + i0]! * (1 - tx) + d[j1 * w + i1]! * tx
  return top * (1 - ty) + bottom * ty
}

export const gridExtent = (grid: DemGrid): [number, number, number, number] => [
  grid.originX,
  grid.originY - grid.height * grid.cell,
  grid.originX + grid.width * grid.cell,
  grid.originY
]
