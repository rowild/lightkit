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
