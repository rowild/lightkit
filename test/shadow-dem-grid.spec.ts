import { describe, expect, it } from 'vitest'
import { assembleGrid, gridExtent, heightAt } from '../app/utils/shadow/demGrid'
import { tilesForBox } from '../app/utils/shadow/tiles'

// Four 2×2 tiles: each part is filled with its own index × 100.
const plan = { z: 1, x0: 0, y0: 0, cols: 2, rows: 2, tiles: [
  { z: 1, x: 0, y: 0, col: 0, row: 0 }, { z: 1, x: 1, y: 0, col: 1, row: 0 },
  { z: 1, x: 0, y: 1, col: 0, row: 1 }, { z: 1, x: 1, y: 1, col: 1, row: 1 }
] }
const parts = [0, 100, 200, 300].map(h => new Float32Array(4).fill(h))
const C = 2 * Math.PI * 6378137

describe('assembleGrid', () => {
  const grid = assembleGrid(plan, 2, parts, 0)
  it('lays the tiles side by side, north on top', () => {
    expect([grid.width, grid.height]).toEqual([4, 4])
    expect(Array.from(grid.data.slice(0, 4))).toEqual([0, 0, 100, 100])
    expect(Array.from(grid.data.slice(8, 12))).toEqual([200, 200, 300, 300])
    expect(grid.maxHeight).toBe(300)
  })
  it('knows where it lies', () => {
    expect(grid.cell).toBeCloseTo(C / 4, 3)
    expect(grid.originX).toBeCloseTo(-C / 2, 3)
    expect(grid.originY).toBeCloseTo(C / 2, 3)
    expect(grid.groundScale).toBe(1)
    expect(gridExtent(grid)[2]).toBeCloseTo(C / 2, 3)
  })
  it('scales the ground with the latitude', () => {
    expect(assembleGrid(plan, 2, parts, 60).groundScale).toBeCloseTo(0.5, 10)
  })
})

describe('heightAt', () => {
  const grid = assembleGrid(plan, 2, parts, 0)
  const centre = (i: number, j: number) => [grid.originX + (i + 0.5) * grid.cell, grid.originY - (j + 0.5) * grid.cell] as const
  it('reads a cell centre exactly', () => {
    expect(heightAt(grid, ...centre(0, 0))).toBe(0)
    expect(heightAt(grid, ...centre(2, 0))).toBe(100)
    expect(heightAt(grid, ...centre(3, 3))).toBe(300)
  })
  it('blends between centres', () => {
    const [x1, y] = centre(1, 0)
    expect(heightAt(grid, x1 + grid.cell / 2, y)).toBeCloseTo(50, 5)
  })
  it('answers NaN outside', () => {
    expect(heightAt(grid, grid.originX - 1, grid.originY)).toBeNaN()
  })
  it('accepts a real plan', () => {
    const real = tilesForBox(47.27, 11.39, 5, 13)
    const g = assembleGrid(real, 4, real.tiles.map(() => new Float32Array(16).fill(574)), 47.27)
    const [mx, my] = [1267929, 5986256.8]
    expect(heightAt(g, mx, my)).toBe(574)
  })
})
