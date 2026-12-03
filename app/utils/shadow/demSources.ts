/**
 * Where the heights come from (spec 8.1), and how big a place's download is.
 * Plain data and math; the browser part is demLoader.ts.
 */
import { FAR_HALF_KM, NEAR_HALF_KM } from './constants'
import { tilesForBox, tileUrl, zoomForResolution, type TilePlan } from './tiles'

export interface DemSource {
  id: 'mapterhorn' | 'aws'
  url: string
  tileSize: 256 | 512
  maxZoom: number
  /** Ground metres per pixel the zoom aims at, per ring. */
  target: { near: number; far: number }
  /** Bytes per tile, per ring, for the download estimate (measured, Task 9). */
  assumedBytes: { near: number; far: number }
  attribution: string
}

export const DEM_SOURCES: DemSource[] = [
  {
    id: 'mapterhorn',
    url: 'https://tiles.mapterhorn.com/{z}/{x}/{y}.webp',
    tileSize: 512,
    maxZoom: 16,
    target: { near: 5, far: 40 },
    assumedBytes: { near: 120_000, far: 150_000 },
    attribution: 'Terrain © Mapterhorn and its sources · mapterhorn.com/attribution'
  },
  {
    id: 'aws',
    url: 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',
    tileSize: 256,
    maxZoom: 15,
    target: { near: 10, far: 80 },
    assumedBytes: { near: 115_000, far: 135_000 },
    attribution: 'Terrain: Mapzen Terrain Tiles on AWS · github.com/tilezen/joerd'
  }
]

export interface DemPlan { source: DemSource; near: TilePlan; far: TilePlan }

export const planDem = (lat: number, lng: number, source: DemSource): DemPlan => ({
  source,
  near: tilesForBox(lat, lng, NEAR_HALF_KM, zoomForResolution(lat, source.target.near, source.tileSize, source.maxZoom)),
  far: tilesForBox(lat, lng, FAR_HALF_KM, zoomForResolution(lat, source.target.far, source.tileSize, source.maxZoom))
})

export const demUrls = (plan: DemPlan): { near: string[]; far: string[] } => ({
  near: plan.near.tiles.map(t => tileUrl(plan.source.url, t)),
  far: plan.far.tiles.map(t => tileUrl(plan.source.url, t))
})

export const estimateBytes = (plan: DemPlan, missing: { near: number; far: number }): number =>
  missing.near * plan.source.assumedBytes.near + missing.far * plan.source.assumedBytes.far

/** One decimal, never below 0.1 MB, so a small download does not read "0.0 MB". */
export const formatMegabytes = (bytes: number): string => `${Math.max(0.1, bytes / 1_000_000).toFixed(1)} MB`
