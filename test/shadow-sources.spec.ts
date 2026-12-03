import { describe, expect, it } from 'vitest'
import { DEM_SOURCES, demUrls, estimateBytes, formatMegabytes, planDem } from '../app/utils/shadow/demSources'

describe('the height sources', () => {
  const [mapterhorn, aws] = DEM_SOURCES
  it('plans two rings round a spot', () => {
    const plan = planDem(47.27, 11.39, mapterhorn!)
    expect(plan.near.z).toBe(13)
    expect(plan.far.z).toBe(10)
    expect(plan.near.tiles).toHaveLength(16)
    expect(demUrls(plan).near[0]).toBe('https://tiles.mapterhorn.com/13/4353/2870.webp')
  })
  it('keeps the tile count small at every latitude', () => {
    for (const lat of [0, 30, 47.27, 64.15, 80]) {
      for (const source of DEM_SOURCES) {
        const plan = planDem(lat, 11.39, source)
        expect(plan.near.tiles.length).toBeLessThanOrEqual(25)
        expect(plan.far.tiles.length).toBeLessThanOrEqual(25)
      }
    }
  })
  it('uses the same zooms for the fallback at half the detail', () => {
    const plan = planDem(47.27, 11.39, aws!)
    expect([plan.near.z, plan.far.z]).toEqual([13, 10])
    expect(demUrls(plan).far[0]).toBe('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/10/542/357.png')
  })
  it('names the download in megabytes', () => {
    const plan = planDem(47.27, 11.39, mapterhorn!)
    const bytes = estimateBytes(plan, { near: 16, far: 16 })
    expect(bytes).toBe(16 * mapterhorn!.assumedBytes.near + 16 * mapterhorn!.assumedBytes.far)
    expect(estimateBytes(plan, { near: 0, far: 0 })).toBe(0)
    expect(formatMegabytes(4_100_000)).toBe('4.1 MB')
    expect(formatMegabytes(40_000)).toBe('0.1 MB')
  })
})

describe('the imagery mosaic', () => {
  it('plans zoom 14 near and 11 far at Innsbruck, 49 tiles each', async () => {
    const { planImagery } = await import('../app/utils/shadow/imagery')
    const plan = planImagery(47.27, 11.39)
    expect(plan.near.z).toBe(14)
    expect(plan.far.z).toBe(11)
    expect(plan.near.tiles).toHaveLength(49)
    expect(plan.far.tiles).toHaveLength(49)
  })
  it('asks EOX with y before x', async () => {
    const { imageryUrls, planImagery } = await import('../app/utils/shadow/imagery')
    expect(imageryUrls(planImagery(47.27, 11.39)).near[0]).toBe('https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2017_3857/default/g/14/5741/8707.jpg')
  })
  it('maps the grid uv into the mosaic uv, v from the north edge', async () => {
    const { uvTransform } = await import('../app/utils/shadow/imagery')
    expect(uvTransform([0, 0, 10, 10], [-10, -10, 30, 30])).toEqual({ scale: [0.25, 0.25], offset: [0.25, 0.5] })
    expect(uvTransform([2, 3, 7, 9], [2, 3, 7, 9])).toEqual({ scale: [1, 1], offset: [0, 0] })
  })
  it('gives the extent of a tile plan in Mercator metres', async () => {
    const { planExtent, planImagery } = await import('../app/utils/shadow/imagery')
    const { lngLatToMercator } = await import('../app/utils/shadow/tiles')
    const [mx, my] = lngLatToMercator(11.39, 47.27)
    const [minX, minY, maxX, maxY] = planExtent(planImagery(47.27, 11.39).near, 256)
    expect(minX < mx && mx < maxX && minY < my && my < maxY).toBe(true)
    // 7 tiles of zoom 14: 7 × 2446 m.
    expect(maxX - minX).toBeCloseTo(7 * 40075016.686 / 2 ** 14, 0)
  })
  it('estimates the bytes of the missing imagery tiles', async () => {
    const { estimateImageryBytes } = await import('../app/utils/shadow/imagery')
    expect(estimateImageryBytes({ near: 49, far: 49 })).toBe(49 * 13_000 + 49 * 18_000)
  })
})
