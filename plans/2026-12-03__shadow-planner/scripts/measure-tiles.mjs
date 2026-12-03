// Task 9, Step 5: how big is a place's height download, really?
//
//   node plans/2026-12-03__shadow-planner/scripts/measure-tiles.mjs
//
// Fetches every tile of both rings for 8 places and both sources, and writes
// plans/2026-12-03__shadow-planner/measurements/tiles.md. One request every
// 100 ms. Nothing is stored but the table.
//
// The plan math is repeated here from app/utils/shadow/tiles.ts and
// demSources.ts (zoomForResolution, tilesForBox): a plain .mjs cannot import
// the app's TypeScript without a build. Keep the two in step.
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const planDir = join(dirname(fileURLToPath(import.meta.url)), '..')
const R = 6378137, C = 2 * Math.PI * R, DEG = Math.PI / 180
const NEAR_HALF_KM = 5, FAR_HALF_KM = 40

const SOURCES = [
  { id: 'mapterhorn', url: 'https://tiles.mapterhorn.com/{z}/{x}/{y}.webp', tileSize: 512, maxZoom: 16, target: { near: 5, far: 40 } },
  { id: 'aws', url: 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png', tileSize: 256, maxZoom: 15, target: { near: 10, far: 80 } }
]
const PLACES = [
  ['Innsbruck', 47.27, 11.39], ['Zermatt', 46.02, 7.75], ['Chamonix', 45.92, 6.87], ['Hallstatt', 47.56, 13.65],
  ['Cortina', 46.54, 12.14], ['Vienna', 48.21, 16.37], ['Reykjavik', 64.15, -21.94], ['Queenstown', -45.03, 168.66]
]

const zoomFor = (lat, target, tileSize, maxZoom) =>
  Math.min(maxZoom, Math.max(0, Math.floor(Math.log2((C * Math.cos(lat * DEG)) / (tileSize * target)))))
const tilesFor = (lat, lng, halfKm, z) => {
  const n = 2 ** z, span = C / n
  const mx = R * lng * DEG, my = R * Math.log(Math.tan(Math.PI / 4 + (lat * DEG) / 2))
  const half = (halfKm * 1000) / Math.cos(lat * DEG)
  const x0 = Math.floor((mx - half + C / 2) / span), x1 = Math.floor((mx + half + C / 2) / span)
  const cy = y => Math.min(n - 1, Math.max(0, y))
  const y0 = cy(Math.floor((C / 2 - (my + half)) / span)), y1 = cy(Math.floor((C / 2 - (my - half)) / span))
  const out = []
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.push({ z, x: ((x % n) + n) % n, y })
  return out
}
const url = (t, tile) => t.replace('{z}', tile.z).replace('{x}', tile.x).replace('{y}', tile.y)
const sleep = ms => new Promise(r => setTimeout(r, ms))

const rows = []
const perTile = { mapterhorn: { near: [], far: [] }, aws: { near: [], far: [] } }
for (const [name, lat, lng] of PLACES) {
  for (const s of SOURCES) {
    const ring = {}
    for (const key of ['near', 'far']) {
      const z = zoomFor(lat, s.target[key], s.tileSize, s.maxZoom)
      const tiles = tilesFor(lat, lng, key === 'near' ? NEAR_HALF_KM : FAR_HALF_KM, z)
      let bytes = 0, failed = 0
      for (const tile of tiles) {
        try {
          const res = await fetch(url(s.url, tile))
          if (res.status !== 200) { failed++; continue }
          const size = (await res.arrayBuffer()).byteLength
          bytes += size
          perTile[s.id][key].push(size)
        } catch { failed++ }
        await sleep(100)
      }
      ring[key] = { z, tiles: tiles.length, bytes, failed }
    }
    const total = ring.near.bytes + ring.far.bytes
    const line = `| ${name} | ${s.id} | z${ring.near.z} · ${ring.near.tiles} · ${(ring.near.bytes / 1e6).toFixed(2)} MB${ring.near.failed ? ` · ${ring.near.failed} failed` : ''} | z${ring.far.z} · ${ring.far.tiles} · ${(ring.far.bytes / 1e6).toFixed(2)} MB${ring.far.failed ? ` · ${ring.far.failed} failed` : ''} | ${(total / 1e6).toFixed(2)} MB |`
    console.log(line)
    rows.push(line)
  }
}
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0
const means = Object.entries(perTile).map(([id, r]) => `| ${id} | ${Math.round(mean(r.near))} | ${Math.round(mean(r.far))} |`)
mkdirSync(join(planDir, 'measurements'), { recursive: true })
writeFileSync(join(planDir, 'measurements', 'tiles.md'), `# Height tile sizes, measured ${new Date().toISOString().slice(0, 10)}

Made by \`scripts/measure-tiles.mjs\`. Per ring: zoom · tiles · bytes.

| Place | Source | Near (±${NEAR_HALF_KM} km) | Far (±${FAR_HALF_KM} km) | Total |
|---|---|---|---|---|
${rows.join('\n')}

Mean bytes per tile:

| Source | Near | Far |
|---|---|---|
${means.join('\n')}
`)
console.log(means.join('\n'))
