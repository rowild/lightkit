import { describe, expect, it } from 'vitest'
import { groundResolution, lngLatToMercator, mercatorToLngLat, tileUrl, tilesForBox, zoomForResolution } from '../app/utils/shadow/tiles'

describe('mercator', () => {
  it('projects and comes back', () => {
    const [mx, my] = lngLatToMercator(11.39, 47.27)
    expect(mx).toBeCloseTo(1267929.0, 0)
    expect(my).toBeCloseTo(5986256.8, 0)
    const [lng, lat] = mercatorToLngLat(mx, my)
    expect(lng).toBeCloseTo(11.39, 9)
    expect(lat).toBeCloseTo(47.27, 9)
  })
})

describe('zoomForResolution', () => {
  it('keeps the ground detail the same at every latitude', () => {
    expect(zoomForResolution(47.27, 5, 512, 17)).toBe(13)
    expect(zoomForResolution(47.27, 40, 512, 17)).toBe(10)
    expect(zoomForResolution(64.15, 5, 512, 17)).toBe(12)
    expect(zoomForResolution(0, 5, 512, 17)).toBe(13)
    expect(zoomForResolution(47.27, 10, 256, 15)).toBe(13)
    expect(zoomForResolution(47.27, 0.01, 512, 15)).toBe(15)
  })
  it('lands between the target and twice the target', () => {
    for (const lat of [0, 30, 47.27, 64.15, 80]) {
      const z = zoomForResolution(lat, 5, 512, 17)
      const res = groundResolution(lat, z, 512)
      expect(res).toBeGreaterThanOrEqual(5)
      expect(res).toBeLessThan(10)
    }
  })
})

describe('tilesForBox', () => {
  it('finds the tiles round Innsbruck', () => {
    const near = tilesForBox(47.27, 11.39, 5, 13)
    expect([near.x0, near.y0, near.cols, near.rows]).toEqual([4353, 2870, 4, 4])
    expect(near.tiles).toHaveLength(16)
    expect(near.tiles[0]).toEqual({ z: 13, x: 4353, y: 2870, col: 0, row: 0 })
    const far = tilesForBox(47.27, 11.39, 40, 10)
    expect([far.x0, far.y0, far.cols, far.rows]).toEqual([542, 357, 4, 4])
  })
  it('wraps across the 180° meridian', () => {
    const plan = tilesForBox(0, 179.99, 40, 10)
    const xs = new Set(plan.tiles.map(t => t.x))
    expect(xs.has(1023)).toBe(true)
    expect(xs.has(0)).toBe(true)
    expect(plan.tiles.every(t => t.x >= 0 && t.x <= 1023)).toBe(true)
    expect(plan.tiles.map(t => t.col)).toContain(plan.cols - 1)
  })
  it('never asks for a row outside the world', () => {
    const plan = tilesForBox(84, 0, 40, 10)
    expect(plan.tiles.every(t => t.y >= 0 && t.y <= 1023)).toBe(true)
  })
})

describe('tileUrl', () => {
  it('fills a template', () => {
    expect(tileUrl('https://t/{z}/{x}/{y}.webp', { z: 13, x: 4355, y: 2872 })).toBe('https://t/13/4355/2872.webp')
    expect(tileUrl('https://e/g/{z}/{y}/{x}.jpg', { z: 14, x: 8710, y: 5744 })).toBe('https://e/g/14/5744/8710.jpg')
  })
})
