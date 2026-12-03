import { describe, expect, it } from 'vitest'
import { buildTerrainMesh } from '../app/utils/shadow/mesh3d'
import { createEngineCore } from '../app/utils/shadow/engineCore'
import { makeGrid } from './shadow-fixtures'

const plane = makeGrid(5_000, 50, () => 500)
// A flat-topped hill, so the centre's height is exact.
const mesa = makeGrid(5_000, 50, (x, y) => (Math.hypot(x, y) < 1_000 ? 1500 : 500))
const centre = { lat: 0, lng: 0 }

describe('buildTerrainMesh', () => {
  it('makes a grid of quads', () => {
    const mesh = buildTerrainMesh(plane, { centre, segments: 4, skirtMetres: 0, holeHalfKm: 0 })
    expect(mesh.positions).toHaveLength(25 * 3)
    expect(mesh.uvs).toHaveLength(25 * 2)
    expect(mesh.indices).toHaveLength(16 * 6)
    expect(mesh.terrainIndexCount).toBe(16 * 6)
  })
  it('measures in kilometres from the centre, north toward -z', () => {
    const mesh = buildTerrainMesh(plane, { centre, segments: 4, skirtMetres: 0, holeHalfKm: 0 })
    expect(mesh.positions[0]).toBeCloseTo(-5, 1) // west
    expect(mesh.positions[2]).toBeCloseTo(-5, 1) // north
    expect(Array.from(mesh.uvs.slice(0, 2))).toEqual([0, 0])
    const mid = 12 * 3
    expect(mesh.positions[mid]).toBeCloseTo(0, 5)
    expect(mesh.positions[mid + 1]).toBeCloseTo(0, 5)
  })
  it('turns its triangles up, so the top faces the sky', () => {
    const mesh = buildTerrainMesh(plane, { centre, segments: 2, skirtMetres: 0, holeHalfKm: 0 })
    const p = (k: number) => [mesh.positions[k * 3]!, mesh.positions[k * 3 + 1]!, mesh.positions[k * 3 + 2]!]
    const [a, b, c] = [p(mesh.indices[0]!), p(mesh.indices[1]!), p(mesh.indices[2]!)]
    const u = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!]
    const v = [c[0]! - a[0]!, c[1]! - a[1]!, c[2]! - a[2]!]
    expect(u[2]! * v[0]! - u[0]! * v[2]!).toBeGreaterThan(0) // the y of u × v
  })
  it('lifts the hill and drops the far ground with the curve of the earth', () => {
    const mesh = buildTerrainMesh(mesa, { centre, segments: 4, skirtMetres: 0, holeHalfKm: 0 })
    expect(mesh.positions[12 * 3 + 1]).toBeCloseTo(0, 2) // the top is the origin
    // A corner: 1000 m lower and 7.07 km away, so 3.9 m more from the curvature.
    expect(mesh.positions[1]).toBeCloseTo(-1.0039, 3)
  })
  it('measures from a given base height when the centre is not in the grid', () => {
    const mesh = buildTerrainMesh(plane, { centre, segments: 4, skirtMetres: 0, holeHalfKm: 0, baseHeight: 1500 })
    expect(mesh.positions[12 * 3 + 1]).toBeCloseTo(-1, 5)
  })
  it('adds a skirt round the edge', () => {
    const mesh = buildTerrainMesh(plane, { centre, segments: 4, skirtMetres: 200, holeHalfKm: 0 })
    expect(mesh.positions).toHaveLength((25 + 16) * 3)
    // 16 terrain quads and 16 skirt quads, two triangles each.
    expect(mesh.indices).toHaveLength(192)
    expect(mesh.terrainIndexCount).toBe(96)
    // The skirt hangs 0.2 km below the edge.
    expect(mesh.positions[25 * 3 + 1]).toBeCloseTo(mesh.positions[1]! - 0.2, 5)
  })
  it('leaves a hole for the near ring', () => {
    const full = buildTerrainMesh(plane, { centre, segments: 10, skirtMetres: 0, holeHalfKm: 0 })
    const holed = buildTerrainMesh(plane, { centre, segments: 10, skirtMetres: 0, holeHalfKm: 2 })
    // Quads are 1 km; those fully inside ±2 km are 4 × 4 = 16.
    expect(full.indices.length - holed.indices.length).toBe(16 * 6)
  })
  it('never holds NaN, also at the very edge', () => {
    const mesh = buildTerrainMesh(mesa, { centre, segments: 7, skirtMetres: 200, holeHalfKm: 0 })
    expect(mesh.positions.every(Number.isFinite)).toBe(true)
  })
})

describe('the engine core', () => {
  it('answers a mesh for each ring, the far one measured from the near centre', () => {
    const core = createEngineCore()
    core.handle({ type: 'setGrids', near: makeGrid(5_000, 50, () => 1500), far: makeGrid(20_000, 200, () => 500) })
    const far = core.handle({ type: 'mesh', ring: 'far', centre, segments: 8, skirtMetres: 0, holeHalfKm: 4.5 }) as { positions: Float32Array }
    // The far grid's own centre is 500 m; the spot's ground (near ring) is 1500 m.
    expect(far.positions[4 * 9 * 3 + 4 * 3 + 1]).toBeCloseTo(-1, 3)
  })
})
