/**
 * Clouds, rain and snow drawn over the map from the forecast field.
 *
 * Why drawn: no free service sends forecast map pictures (OpenWeather's free
 * tiles show only now, its forecast tiles cost 140 GBP a month, Open-Meteo has
 * data but no tiles for OpenLayers). The forecast gives cloud cover, rain and
 * snow at a grid of points; this turns them into something that looks like
 * weather from above, the way satellite-style weather maps do:
 *
 *   - **Clouds** are a cloud texture (fractal noise) fixed to the ground. Where
 *     the forecast says 60 % cover, the texture's top 60 % is drawn: its values
 *     are spread evenly (see `makeCloudTexture`), so the share of the ground
 *     under cloud matches the forecast. Thick and wet cloud is drawn greyer.
 *   - **Rain** is short slanted streaks, **snow** small flakes that sway. The
 *     more mm per hour, the more of them.
 *   - The clouds drift slowly with the wind. With "reduce motion" one still
 *     picture is drawn and nothing moves.
 *
 * The clouds are computed at a third of the screen's size and scaled up with
 * smoothing: soft edges for free, and 9 times less work.
 */
import { sampleSky, type SkyGrid } from './weatherForecast'
import type { WindGrid } from './windParticles'

/** Texture side in texels. Tileable. */
export const CLOUD_TEXTURE_SIZE = 256

/** Small random number generator, so the clouds look the same on every visit. */
const mulberry32 = (seed: number) => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/**
 * Tileable fractal value noise, with its values spread evenly over 0..1 (each
 * value replaced by its rank). Then "draw where value > 1 − cover" covers
 * exactly `cover` of the texture.
 */
export function makeCloudTexture (size = CLOUD_TEXTURE_SIZE, seed = 7): Float32Array {
  const rand = mulberry32(seed)
  const out = new Float32Array(size * size)
  const octaves = [4, 8, 16, 32, 64]
  let amp = 1
  for (const cells of octaves) {
    const lattice = new Float32Array(cells * cells)
    for (let i = 0; i < lattice.length; i++) lattice[i] = rand()
    const step = size / cells
    for (let y = 0; y < size; y++) {
      const gy = y / step
      const y0 = Math.floor(gy) % cells
      const y1 = (y0 + 1) % cells
      let ty = gy - Math.floor(gy)
      ty = ty * ty * (3 - 2 * ty)
      for (let x = 0; x < size; x++) {
        const gx = x / step
        const x0 = Math.floor(gx) % cells
        const x1 = (x0 + 1) % cells
        let tx = gx - Math.floor(gx)
        tx = tx * tx * (3 - 2 * tx)
        const a = lattice[y0 * cells + x0]!
        const b = lattice[y0 * cells + x1]!
        const c = lattice[y1 * cells + x0]!
        const d = lattice[y1 * cells + x1]!
        const top = a + (b - a) * tx
        const bottom = c + (d - c) * tx
        out[y * size + x] = out[y * size + x]! + (top + (bottom - top) * ty) * amp
      }
    }
    amp *= 0.5
  }
  // Rank transform: the k-th smallest value becomes k / n.
  const order = Array.from(out.keys()).sort((i, j) => out[i]! - out[j]!)
  const ranked = new Float32Array(out.length)
  order.forEach((idx, k) => { ranked[idx] = k / (out.length - 1) })
  return ranked
}

/** Bilinear, wrapping texture read. `u`, `v` in texels. */
const texel = (tex: Float32Array, size: number, u: number, v: number) => {
  const fu = Math.floor(u)
  const fv = Math.floor(v)
  const tu = u - fu
  const tv = v - fv
  const x0 = ((fu % size) + size) % size
  const y0 = ((fv % size) + size) % size
  const x1 = (x0 + 1) % size
  const y1 = (y0 + 1) % size
  const a = tex[y0 * size + x0]!
  const b = tex[y0 * size + x1]!
  const c = tex[y1 * size + x0]!
  const d = tex[y1 * size + x1]!
  const top = a + (b - a) * tu
  return top + (c + (d - c) * tu - top) * tv
}

const smoothstep = (e0: number, e1: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

/** How big one texture repeat is on screen, in CSS pixels, before snapping. */
const CLOUD_REPEAT_PX = 900
/** Seconds of wind per second of drift: slow enough to read as weather, not wind. */
const DRIFT_LAPSE = 400
/** The clouds are recomputed at most this often while they drift. */
const CLOUD_FRAME_MS = 90
/** Screen pixels per cell of the lattice the forecast is read on. */
const LATTICE_PX = 24
const DOWNSCALE = 3

interface Drop { x: number; y: number; on: boolean; snow: boolean; phase: number; size: number }

export interface SkyRendererOptions {
  getSky: () => SkyGrid | null
  getWind: () => WindGrid | null
  /** Pixel (CSS) -> lon/lat for the frame being drawn. */
  unproject: (x: number, y: number, frameState: any) => [number, number] | null
  reducedMotion: () => boolean
}

export function createSkyRenderer (o: SkyRendererOptions) {
  const canvas = document.createElement('canvas')
  canvas.style.position = 'absolute'
  canvas.style.top = '0'
  canvas.style.left = '0'
  canvas.style.pointerEvents = 'none'
  const ctx = canvas.getContext('2d')!
  const low = document.createElement('canvas')
  const lctx = low.getContext('2d')!
  let image: ImageData | null = null

  let tex: Float32Array | null = null
  let width = 0
  let height = 0
  let lastCloudAt = -Infinity
  let lastViewKey = ''
  let lastSky: SkyGrid | null = null
  let lastTime = 0
  let driftX = 0
  let driftY = 0
  let drops: Drop[] = []

  // The forecast read on a coarse screen lattice, refreshed with the clouds.
  let latCols = 0
  let latRows = 0
  let latCloud = new Float32Array(0)
  let latRain = new Float32Array(0)
  let latSnow = new Float32Array(0)
  let anyPrecip = false

  const readLattice = (sky: SkyGrid, frameState: any) => {
    latCols = Math.ceil(width / LATTICE_PX) + 1
    latRows = Math.ceil(height / LATTICE_PX) + 1
    const n = latCols * latRows
    if (latCloud.length !== n) {
      latCloud = new Float32Array(n)
      latRain = new Float32Array(n)
      latSnow = new Float32Array(n)
    }
    anyPrecip = false
    for (let j = 0; j < latRows; j++) {
      for (let i = 0; i < latCols; i++) {
        const ll = o.unproject(i * LATTICE_PX, j * LATTICE_PX, frameState)
        const k = j * latCols + i
        if (!ll) { latCloud[k] = 0; latRain[k] = 0; latSnow[k] = 0; continue }
        const s = sampleSky(sky, ll[0], ll[1])
        latCloud[k] = s.cloud
        latRain[k] = s.rain
        latSnow[k] = s.snow
        if (s.rain > 0.05 || s.snow > 0.05) anyPrecip = true
      }
    }
  }

  /** Lattice value at a CSS pixel. */
  const at = (a: Float32Array, x: number, y: number) => {
    const gx = Math.max(0, Math.min(latCols - 1.001, x / LATTICE_PX))
    const gy = Math.max(0, Math.min(latRows - 1.001, y / LATTICE_PX))
    const i = Math.floor(gx)
    const j = Math.floor(gy)
    const tx = gx - i
    const ty = gy - j
    const k = j * latCols + i
    const top = a[k]! + (a[k + 1]! - a[k]!) * tx
    const bottom = a[k + latCols]! + (a[k + latCols + 1]! - a[k + latCols]!) * tx
    return top + (bottom - top) * ty
  }

  const drawClouds = (frameState: any) => {
    tex ??= makeCloudTexture()
    const size = CLOUD_TEXTURE_SIZE
    const lw = Math.max(1, Math.ceil(width / DOWNSCALE))
    const lh = Math.max(1, Math.ceil(height / DOWNSCALE))
    if (low.width !== lw || low.height !== lh || !image) {
      low.width = lw
      low.height = lh
      image = lctx.createImageData(lw, lh)
    }
    const data = image.data

    // CSS pixel -> map metres is affine: [a, b, c, d, e, f].
    const [a, b, c, d, e, f] = frameState.pixelToCoordinateTransform as number[]
    const res = frameState.viewState.resolution as number
    // The repeat length snaps to powers of two and the two nearest are
    // blended, so cloud shapes keep a sensible size at every zoom and do not
    // jump while zooming.
    const level = Math.log2(Math.max(1, res * CLOUD_REPEAT_PX))
    const l0 = Math.floor(level)
    const blend = level - l0
    const len0 = 2 ** l0
    const len1 = 2 ** (l0 + 1)
    // Two blended evenly spread values bunch up in the middle; spread them out
    // again, so the drawn share still follows the forecast's cover.
    const spread = 1 / Math.sqrt((1 - blend) ** 2 + blend ** 2)

    for (let y = 0; y < lh; y++) {
      const py = (y + 0.5) * DOWNSCALE
      for (let x = 0; x < lw; x++) {
        const px = (x + 0.5) * DOWNSCALE
        const o4 = (y * lw + x) * 4
        const cover = at(latCloud, px, py)
        if (cover <= 0.01) { data[o4 + 3] = 0; continue }
        const mx = a! * px + c! * py + e! - driftX
        const my = b! * px + d! * py + f! - driftY
        const n0 = texel(tex, size, (mx / len0) * size, (-my / len0) * size)
        const n1 = texel(tex, size, (mx / len1) * size + 97, (-my / len1) * size + 41)
        // Fine detail for ragged, fluffy edges.
        const nd = texel(tex, size, (mx / len0) * size * 4 + 13, (-my / len0) * size * 4 + 71)
        let n = 0.5 + ((n0 * (1 - blend) + n1 * blend) - 0.5) * spread
        n = n * 0.85 + nd * 0.15
        const th = 1 - cover
        const alpha = smoothstep(th - 0.04, th + 0.08, n)
        if (alpha <= 0.003) { data[o4 + 3] = 0; continue }
        const core = smoothstep(th + 0.05, th + 0.45, n)
        const wet = Math.min(1, (at(latRain, px, py) + at(latSnow, px, py)) / 2.5)
        // Light from the top: the fine detail lifts or darkens the surface, so
        // even a closed cloud deck shows its lumps, as it does from above.
        const relief = (nd - 0.5) * 0.24
        const shade = Math.max(0.45, Math.min(1, 0.97 - 0.2 * core * cover - 0.3 * wet * core + relief))
        data[o4] = 250 * shade
        data[o4 + 1] = 252 * shade
        data[o4 + 2] = 255 * shade
        data[o4 + 3] = 255 * alpha * (0.78 + 0.17 * core)
      }
    }
    lctx.putImageData(image, 0, 0)
  }

  /** How much cloud is drawn at a CSS pixel, 0 to 1 (from the last cloud picture). */
  const cloudAt = (x: number, y: number) => {
    if (!image) return 0
    const lx = Math.min(image.width - 1, Math.max(0, Math.floor(x / DOWNSCALE)))
    const ly = Math.min(image.height - 1, Math.max(0, Math.floor(y / DOWNSCALE)))
    return image.data[(ly * image.width + lx) * 4 + 3]! / 255
  }

  /**
   * A new place for a drop. A few tries, so a fast raindrop that left the view
   * finds rain again at once instead of idling: without them rain looked far
   * thinner than snow, whose flakes live ten times longer on screen.
   */
  const respawn = (p: Drop, top = false) => {
    p.on = false
    for (let attempt = 0; attempt < 4 && !p.on; attempt++) {
      p.x = Math.random() * width
      p.y = top ? -10 - Math.random() * 30 : Math.random() * height
      const rain = at(latRain, p.x, Math.max(0, p.y))
      const snow = at(latSnow, p.x, Math.max(0, p.y))
      const total = rain + snow
      // More drops where it falls harder: 2 mm/h fills the slots it is given.
      // Only under a drawn cloud: rain out of a blue sky looks wrong, even
      // where the coarse forecast grid has some rain.
      p.on = total > 0.05 && cloudAt(p.x, Math.max(0, p.y + 20)) > 0.3 && Math.random() < Math.min(1, 0.2 + total / 2)
      p.snow = snow > rain
    }
    p.phase = Math.random() * Math.PI * 2
    p.size = 0.7 + Math.random() * 0.6
  }

  const drawPrecip = (dt: number) => {
    const target = Math.min(1200, Math.max(200, Math.round((width * height) / 1200)))
    while (drops.length < target) {
      const p: Drop = { x: 0, y: 0, on: false, snow: false, phase: 0, size: 1 }
      respawn(p)
      drops.push(p)
    }
    if (drops.length > target) drops.length = target

    const wind = o.getWind()
    let slant = 0
    if (wind) {
      let su = 0
      for (let i = 0; i < wind.u.length; i++) su += wind.u[i]!
      slant = Math.max(-0.5, Math.min(0.5, su / wind.u.length / 60))
    }

    ctx.lineCap = 'round'
    for (const p of drops) {
      if (!p.on) { if (Math.random() < 0.2) respawn(p); continue }
      if (p.snow) {
        p.y += 55 * p.size * dt
        p.x += (slant * 40 + Math.sin(p.phase + p.y / 30) * 18) * dt
        ctx.fillStyle = 'rgba(255, 255, 255, 0.95)'
        ctx.strokeStyle = 'rgba(40, 60, 90, 0.35)'
        ctx.lineWidth = 0.8
        ctx.beginPath()
        ctx.arc(p.x, p.y, 1.6 * p.size + 0.6, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
      } else {
        const speed = 700 * p.size
        p.y += speed * dt
        p.x += slant * speed * dt
        const len = 11 * p.size + 4
        ctx.strokeStyle = 'rgba(60, 120, 215, 0.8)'
        ctx.lineWidth = 1.3
        ctx.beginPath()
        ctx.moveTo(p.x, p.y)
        ctx.lineTo(p.x - slant * len, p.y - len)
        ctx.stroke()
      }
      if (p.y > height + 16 || p.x < -16 || p.x > width + 16) respawn(p, Math.random() < 0.5)
      // Now and then: a drop that drifted out of the rain or snow goes.
      else if (Math.random() < 0.03 && at(p.snow ? latSnow : latRain, p.x, Math.max(0, p.y)) < 0.05) respawn(p)
    }
  }

  const render = (frameState: any): HTMLCanvasElement => {
    const [w, h] = frameState.size as [number, number]
    const ratio = frameState.pixelRatio as number
    if (w !== width || h !== height) {
      width = w
      height = h
      canvas.width = Math.round(w * ratio)
      canvas.height = Math.round(h * ratio)
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      drops = []
      lastViewKey = ''
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, w, h)

    const sky = o.getSky()
    if (!sky) return canvas

    const now = frameState.time || performance.now()
    const still = o.reducedMotion()
    const dt = still ? 0 : Math.min(0.05, lastTime ? (now - lastTime) / 1000 : 0.016)
    lastTime = now

    // Drift with the mean wind of the view (km/h, the way it blows).
    const wind = o.getWind()
    if (wind && dt > 0) {
      let su = 0, sv = 0
      for (let i = 0; i < wind.u.length; i++) { su += wind.u[i]!; sv += wind.v[i]! }
      driftX += (su / wind.u.length / 3.6) * DRIFT_LAPSE * dt
      driftY += (sv / wind.v.length / 3.6) * DRIFT_LAPSE * dt
    }

    const view = frameState.viewState
    const viewKey = `${view.center[0]}|${view.center[1]}|${view.resolution}|${view.rotation}|${w}|${h}`
    const viewChanged = viewKey !== lastViewKey || sky !== lastSky
    if (viewChanged) {
      // New data (another time, another source): every drop starts again from
      // it. Old snow must not keep falling where the new forecast has none.
      if (sky !== lastSky) drops = []
      lastViewKey = viewKey
      lastSky = sky
      readLattice(sky, frameState)
    }
    if (viewChanged || (!still && now - lastCloudAt > CLOUD_FRAME_MS)) {
      lastCloudAt = now
      drawClouds(frameState)
    }

    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(low, 0, 0, low.width * DOWNSCALE, low.height * DOWNSCALE)

    if (anyPrecip) drawPrecip(dt)
    return canvas
  }

  /** True while there is something to move. */
  const animating = () => !!o.getSky() && !o.reducedMotion()

  const reset = () => {
    drops = []
    lastViewKey = ''
    lastTime = 0
    ctx.clearRect(0, 0, canvas.width, canvas.height)
  }

  return { canvas, render, animating, reset }
}
