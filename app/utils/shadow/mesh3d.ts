/**
 * The terrain mesh for the 3D view (spec 9), as plain arrays, so the worker can
 * build it and the tests can check it. Units are kilometres: x east, y up,
 * z south, and the ground under the spot is the origin. The far ground drops
 * with the curve of the earth.
 */
import { EARTH_RADIUS_M } from './constants'
import { heightAt, type DemGrid } from './demGrid'
import { lngLatToMercator } from './tiles'

export interface TerrainMeshRequest {
  ring: 'near' | 'far'
  centre: { lat: number; lng: number }
  /** Quads per edge. */
  segments: number
  /** 0 for none. */
  skirtMetres: number
  /** 0 for none; quads fully inside ±holeHalfKm of the centre are left out. */
  holeHalfKm: number
  /** The spot's ground height, when the centre is not in this grid (the far ring takes it from the near one). */
  baseHeight?: number
}

export interface TerrainMesh {
  /** km: x east, y up, z south; the centre's ground is the origin. */
  positions: Float32Array
  /** 0…1 over the grid's extent, v = 0 at the north edge. */
  uvs: Float32Array
  indices: Uint32Array
  /** The first indices are the terrain; the rest, if any, are the skirt. Normals come from the terrain only. */
  terrainIndexCount: number
}

/** Tolerance for "fully inside the hole", so a quad edge exactly on the line counts as inside. */
const HOLE_EPS_KM = 1e-9

export const buildTerrainMesh = (grid: DemGrid, request: Omit<TerrainMeshRequest, 'ring'>): TerrainMesh => {
  const { centre, segments: n, skirtMetres, holeHalfKm } = request
  const [cx, cy] = lngLatToMercator(centre.lng, centre.lat)
  const spanX = grid.width * grid.cell
  const spanY = grid.height * grid.cell
  // Sample half a cell inside the edge, so heightAt never returns NaN.
  const half = grid.cell / 2
  const sample = (mx: number, my: number) => heightAt(
    grid,
    Math.min(grid.originX + spanX - half, Math.max(grid.originX + half, mx)),
    Math.min(grid.originY - half, Math.max(grid.originY - spanY + half, my))
  )
  const centreHeight = request.baseHeight ?? sample(cx, cy)
  const toKm = grid.groundScale / 1000

  const side = n + 1
  const ring = skirtMetres > 0 ? 4 * n : 0
  const positions = new Float32Array((side * side + ring) * 3)
  const uvs = new Float32Array((side * side + ring) * 2)

  for (let j = 0; j <= n; j++) {
    for (let i = 0; i <= n; i++) {
      const mx = grid.originX + (i * spanX) / n
      const my = grid.originY - (j * spanY) / n
      const x = (mx - cx) * toKm
      const z = (cy - my) * toKm
      const dM = Math.hypot(x, z) * 1000
      const y = (sample(mx, my) - centreHeight) / 1000 - (dM * dM) / (2 * EARTH_RADIUS_M) / 1000
      const k = j * side + i
      positions[k * 3] = x
      positions[k * 3 + 1] = y
      positions[k * 3 + 2] = z
      uvs[k * 2] = i / n
      uvs[k * 2 + 1] = j / n
    }
  }

  const tris: number[] = []
  const inHole = (k: number) => holeHalfKm > 0 &&
    Math.abs(positions[k * 3]!) <= holeHalfKm + HOLE_EPS_KM &&
    Math.abs(positions[k * 3 + 2]!) <= holeHalfKm + HOLE_EPS_KM
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const a = j * side + i // north-west
      const b = a + side // south-west
      const c = a + 1 // north-east
      const d = b + 1 // south-east
      if (inHole(a) && inHole(b) && inHole(c) && inHole(d)) continue
      // Counter-clockwise seen from above, so the faces point up.
      tris.push(a, b, c, c, b, d)
    }
  }
  const terrainIndexCount = tris.length

  if (ring > 0) {
    // The edge, walked once round: north (west → east), east (north → south),
    // south (east → west), west (south → north).
    const edge: number[] = []
    for (let i = 0; i < n; i++) edge.push(i)
    for (let j = 0; j < n; j++) edge.push(j * side + n)
    for (let i = n; i > 0; i--) edge.push(n * side + i)
    for (let j = n; j > 0; j--) edge.push(j * side)
    const drop = skirtMetres / 1000
    edge.forEach((top, e) => {
      const k = side * side + e
      positions[k * 3] = positions[top * 3]!
      positions[k * 3 + 1] = positions[top * 3 + 1]! - drop
      positions[k * 3 + 2] = positions[top * 3 + 2]!
      uvs[k * 2] = uvs[top * 2]!
      uvs[k * 2 + 1] = uvs[top * 2 + 1]!
    })
    for (let e = 0; e < ring; e++) {
      const e1 = (e + 1) % ring
      const t0 = edge[e]!
      const t1 = edge[e1]!
      const b0 = side * side + e
      const b1 = side * side + e1
      tris.push(t0, b0, t1, t1, b0, b1)
    }
  }

  return { positions, uvs, indices: Uint32Array.from(tris), terrainIndexCount }
}
