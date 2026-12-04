/**
 * The weather forecast as a field over the map, for one chosen time.
 *
 * The map's weather layers used to show only "now": OpenWeather's free map
 * tiles have no time, and a map of now does not tell you whether a spot is in
 * the sun in three days. So the app asks for a FORECAST at a grid of points
 * across the visible map and draws clouds, rain, snow and wind from it itself.
 *
 * Two sources, picked by the user:
 *   - Open-Meteo: no key, hourly, 16 days, many points in one request.
 *   - OpenWeather: the free "5 day / 3 hour" forecast, one request per point,
 *     with the user's own key.
 *
 * Pure functions; node-tested in test/weather-forecast.spec.ts.
 */
import type { WindSample } from './windParticles'

export type WeatherSource = 'open-meteo' | 'openweather'

export const WEATHER_SOURCES: readonly WeatherSource[] = ['open-meteo', 'openweather']

export const WEATHER_SOURCE_NAMES: Record<WeatherSource, string> = {
  'open-meteo': 'Open-Meteo',
  openweather: 'OpenWeather'
}

/** One point of the grid with its forecast over time. */
export interface ForecastPoint {
  lat: number
  lon: number
  /** Epoch ms of each step, ascending. */
  times: number[]
  /** Total cloud cover, percent 0 to 100. */
  cloud: number[]
  /** Rain, mm per hour. */
  rain: number[]
  /** Snow as water, mm per hour. */
  snow: number[]
  /** km/h. */
  windSpeed: number[]
  /** km/h. */
  gust: number[]
  /** Degrees the wind blows FROM. */
  windDir: number[]
}

/** The values of one point at one instant. */
export interface ForecastValues {
  cloud: number
  rain: number
  snow: number
  windSpeed: number
  gust: number
  windDir: number
}

/** The sky (clouds, rain, snow) as a lattice, for drawing. */
export interface SkyGrid {
  west: number
  south: number
  east: number
  north: number
  cols: number
  rows: number
  /** 0 to 1. */
  cloud: Float32Array
  /** mm per hour. */
  rain: Float32Array
  /** mm per hour of water. */
  snow: Float32Array
}

const HOUR_MS = 3_600_000

/** Keep the outermost points off the map's edge (the wind layer's value). */
export const GRID_INSET = 0.08

/** Points per side: Open-Meteo answers 64 points in one request. */
export const OPEN_METEO_GRID = 8
/**
 * Points per side for OpenWeather: one request per point, and the free plan
 * allows 60 a minute. 7 × 7 = 49 leaves room for the Sky line and a retry.
 */
export const OPEN_WEATHER_GRID = 7

export const gridSize = (source: WeatherSource) =>
  source === 'open-meteo' ? OPEN_METEO_GRID : OPEN_WEATHER_GRID

/**
 * The points to ask for, row-major from the south-west, as the wind layer
 * always did (`buildWindGrid` relies on that order).
 * @param extent [west, south, east, north] in degrees.
 */
export function gridCoordinates (extent: [number, number, number, number], n: number): { lat: number; lon: number }[] {
  const [west, south, east, north] = extent
  const out: { lat: number; lon: number }[] = []
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      const fy = GRID_INSET + (1 - 2 * GRID_INSET) * (row / (n - 1))
      const fx = GRID_INSET + (1 - 2 * GRID_INSET) * (col / (n - 1))
      // Clamped: a map panned past a pole or across the date line would ask
      // for coordinates the APIs reject, and take the whole grid down.
      out.push({
        lat: Math.min(85, Math.max(-85, south + (north - south) * fy)),
        lon: Math.min(180, Math.max(-180, west + (east - west) * fx))
      })
    }
  }
  return out
}

/** `YYYY-MM-DD` of an instant, in UTC. */
export const utcDay = (ms: number) => new Date(ms).toISOString().slice(0, 10)

/**
 * The days Open-Meteo is asked for: the chosen UTC day and one on each side,
 * so the needle can move a day either way without a new request. Clamped to
 * what Open-Meteo serves (92 days back, 16 days ahead counting today).
 */
export function openMeteoWindow (time: number, now: number): { start: string; end: string } {
  const DAY = 24 * HOUR_MS
  const first = now - 90 * DAY
  const last = now + 15 * DAY
  const t = Math.min(last, Math.max(first, time))
  return {
    start: utcDay(Math.max(first, t - DAY)),
    end: utcDay(Math.min(last, t + DAY))
  }
}

export function openMeteoFieldUrl (points: { lat: number; lon: number }[], window: { start: string; end: string }): string {
  return 'https://api.open-meteo.com/v1/forecast'
    + `?latitude=${points.map((p) => p.lat.toFixed(4)).join(',')}`
    + `&longitude=${points.map((p) => p.lon.toFixed(4)).join(',')}`
    + '&hourly=cloud_cover,precipitation,snowfall,wind_speed_10m,wind_direction_10m,wind_gusts_10m'
    + '&wind_speed_unit=kmh&timeformat=unixtime&timezone=UTC'
    + `&start_date=${window.start}&end_date=${window.end}`
}

const num = (v: unknown): number => {
  const n = Number(v)
  return Number.isFinite(n) ? n : NaN
}

/**
 * Open-Meteo's answer: one object for one point, a list for several.
 * Snowfall comes in cm of snow; Open-Meteo's own rule is water mm = cm × 10 / 7.
 * Its precipitation holds rain AND snow water, so rain is the rest.
 */
export function parseOpenMeteoField (json: unknown): ForecastPoint[] {
  const rows = Array.isArray(json) ? json : [json]
  const out: ForecastPoint[] = []
  for (const row of rows as any[]) {
    const h = row?.hourly
    if (!h || !Array.isArray(h.time)) throw new Error('open-meteo: no hourly data')
    const p: ForecastPoint = { lat: num(row.latitude), lon: num(row.longitude), times: [], cloud: [], rain: [], snow: [], windSpeed: [], gust: [], windDir: [] }
    h.time.forEach((t: unknown, i: number) => {
      const cloud = num(h.cloud_cover?.[i])
      const speed = num(h.wind_speed_10m?.[i])
      const dir = num(h.wind_direction_10m?.[i])
      if (!Number.isFinite(cloud) || !Number.isFinite(speed) || !Number.isFinite(dir)) return
      const precip = Math.max(0, num(h.precipitation?.[i]) || 0)
      const snow = Math.max(0, (num(h.snowfall?.[i]) || 0) * 10 / 7)
      p.times.push(num(t) * 1000)
      p.cloud.push(cloud)
      p.snow.push(snow)
      p.rain.push(Math.max(0, precip - snow))
      p.windSpeed.push(speed)
      p.gust.push(num(h.wind_gusts_10m?.[i]) || speed)
      p.windDir.push(dir)
    })
    out.push(p)
  }
  return out
}

/** The free 5 day / 3 hour forecast of one point. Never log it: it holds the key. */
export function openWeatherForecastUrl (lat: number, lon: number, apiKey: string): string {
  return `https://api.openweathermap.org/data/2.5/forecast?lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}&appid=${encodeURIComponent(apiKey)}`
}

/**
 * OpenWeather's answer for one point. Wind is m/s (× 3.6 = km/h); rain and
 * snow are mm over the 3 hours before the step (÷ 3 = mm per hour).
 * @param at the point that was asked for: the answer's own `city.coord` is a
 *   rounded place, not the grid point, and the grid needs the asked-for spot.
 */
export function parseOpenWeatherForecast (json: unknown, at: { lat: number; lon: number }): ForecastPoint {
  const list = (json as any)?.list
  if (!Array.isArray(list)) throw new Error('openweather: no forecast list')
  const p: ForecastPoint = { lat: at.lat, lon: at.lon, times: [], cloud: [], rain: [], snow: [], windSpeed: [], gust: [], windDir: [] }
  for (const step of list) {
    const t = num(step?.dt)
    const cloud = num(step?.clouds?.all)
    const speed = num(step?.wind?.speed)
    const dir = num(step?.wind?.deg)
    if (!Number.isFinite(t) || !Number.isFinite(cloud) || !Number.isFinite(speed) || !Number.isFinite(dir)) continue
    p.times.push(t * 1000)
    p.cloud.push(cloud)
    p.rain.push(Math.max(0, num(step?.rain?.['3h']) || 0) / 3)
    p.snow.push(Math.max(0, num(step?.snow?.['3h']) || 0) / 3)
    p.windSpeed.push(speed * 3.6)
    p.gust.push((num(step?.wind?.gust) || speed) * 3.6)
    p.windDir.push(dir)
  }
  return p
}

/** Length of one step: 1 hour for Open-Meteo, 3 for OpenWeather. */
const stepOf = (p: ForecastPoint) => (p.times.length > 1 ? p.times[1]! - p.times[0]! : HOUR_MS)

/** True when the series reaches the instant (one step of slack at each end). */
export function covers (p: ForecastPoint, time: number): boolean {
  if (!p.times.length) return false
  const step = stepOf(p)
  return time >= p.times[0]! - step && time < p.times[p.times.length - 1]! + step
}

/**
 * The values at an instant: a straight-line mix of the two steps around it.
 * Wind is mixed as a vector, so 350° and 10° give 0°, not 180°.
 * Null when the series does not reach the instant.
 */
export function valuesAt (p: ForecastPoint, time: number): ForecastValues | null {
  if (!covers(p, time)) return null
  const n = p.times.length
  let i = 0
  while (i < n - 1 && p.times[i + 1]! <= time) i++
  const j = Math.min(n - 1, i + 1)
  const span = p.times[j]! - p.times[i]!
  const t = span > 0 ? Math.max(0, Math.min(1, (time - p.times[i]!) / span)) : 0
  const mix = (a: number[]) => a[i]! + (a[j]! - a[i]!) * t

  const rad = (d: number) => (d * Math.PI) / 180
  const u = (k: number) => p.windSpeed[k]! * Math.sin(rad(p.windDir[k]!))
  const v = (k: number) => p.windSpeed[k]! * Math.cos(rad(p.windDir[k]!))
  const uu = u(i) + (u(j) - u(i)) * t
  const vv = v(i) + (v(j) - v(i)) * t
  const dir = ((Math.atan2(uu, vv) * 180) / Math.PI + 360) % 360

  return {
    cloud: mix(p.cloud),
    rain: mix(p.rain),
    snow: mix(p.snow),
    windSpeed: Math.hypot(uu, vv),
    gust: mix(p.gust),
    windDir: dir
  }
}

/** True when the forecast has no data for the instant anywhere on the grid. */
export function beyondForecast (points: ForecastPoint[], time: number): boolean {
  return points.length > 0 && points.every((p) => !covers(p, time))
}

/** The wind of every point at an instant, for the arrows and moving lines. */
export function windAt (points: ForecastPoint[], time: number): (WindSample & { gust: number })[] {
  const out: (WindSample & { gust: number })[] = []
  for (const p of points) {
    const v = valuesAt(p, time)
    if (!v) return []
    out.push({ lat: p.lat, lon: p.lon, direction: v.windDir, speed: v.windSpeed, gust: v.gust })
  }
  return out
}

/** The sky of the grid at an instant; null when any point lacks data. */
export function skyGridAt (points: ForecastPoint[], time: number, cols: number, rows: number): SkyGrid | null {
  if (points.length !== cols * rows || cols < 2 || rows < 2) return null
  const cloud = new Float32Array(cols * rows)
  const rain = new Float32Array(cols * rows)
  const snow = new Float32Array(cols * rows)
  let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity
  for (let k = 0; k < points.length; k++) {
    const p = points[k]!
    const v = valuesAt(p, time)
    if (!v) return null
    cloud[k] = Math.max(0, Math.min(1, v.cloud / 100))
    rain[k] = v.rain
    snow[k] = v.snow
    if (p.lon < west) west = p.lon
    if (p.lon > east) east = p.lon
    if (p.lat < south) south = p.lat
    if (p.lat > north) north = p.lat
  }
  if (!(east > west) || !(north > south)) return null
  return { west, south, east, north, cols, rows, cloud, rain, snow }
}

/** Bilinear sample; outside the lattice the edge values carry on. */
export function sampleSky (g: SkyGrid, lon: number, lat: number): { cloud: number; rain: number; snow: number } {
  const fx = Math.max(0, Math.min(g.cols - 1, ((lon - g.west) / (g.east - g.west)) * (g.cols - 1)))
  const fy = Math.max(0, Math.min(g.rows - 1, ((lat - g.south) / (g.north - g.south)) * (g.rows - 1)))
  const x0 = Math.min(g.cols - 2, Math.floor(fx))
  const y0 = Math.min(g.rows - 2, Math.floor(fy))
  const tx = fx - x0
  const ty = fy - y0
  const at = (a: Float32Array) => {
    const i = y0 * g.cols + x0
    const top = a[i]! + (a[i + 1]! - a[i]!) * tx
    const bottom = a[i + g.cols]! + (a[i + g.cols + 1]! - a[i + g.cols]!) * tx
    return top + (bottom - top) * ty
  }
  return { cloud: at(g.cloud), rain: at(g.rain), snow: at(g.snow) }
}
