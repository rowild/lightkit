/**
 * The weather forecast across the visible map, for the chosen time.
 *
 * Replaces `useWindField` (which asked for the wind of NOW only). One fetch
 * holds many hours, so moving the time reads the same answer again: only a new
 * view, a new source, or a time outside the fetched days asks again.
 *
 * The wind field's rules carry over, because they were paid for:
 *   - Open-Meteo counts every POINT as a call (5,000 an hour), so the view must
 *     really move (a third of its span, or zoom × 1.4) before a new grid.
 *   - After a 429, stop asking for 10 minutes: the window is hourly.
 *   - A new request aborts the old one, so an old answer never paints over a
 *     new view.
 *
 * OpenWeather is one request per point (its free forecast has no multi-point
 * form), so it uses a 7 × 7 grid, at most 6 requests at a time: 49 calls, under
 * the free plan's 60 a minute. Its request addresses hold the user's key and
 * are never logged.
 */
import { computed, ref, shallowRef, watch, type Ref } from 'vue'
import { buildWindGrid, type WindGrid } from '../utils/windParticles'
import {
  beyondForecast, gridCoordinates, gridSize, openMeteoFieldUrl, openMeteoWindow,
  openWeatherForecastUrl, parseOpenMeteoField, parseOpenWeatherForecast, skyGridAt,
  utcDay, windAt, type ForecastPoint, type SkyGrid, type WeatherSource
} from '../utils/weatherForecast'

export type WeatherFieldStatus = 'idle' | 'loading' | 'ready' | 'error' | 'no-key' | 'busy'

type Extent = [number, number, number, number]

/** A forecast is good for half an hour before the same view asks again. */
const CACHE_MS = 30 * 60 * 1000
const MOVE_FRACTION = 0.34
const ZOOM_FACTOR = 1.4
const COOLDOWN_MS = 10 * 60 * 1000
const OPEN_WEATHER_PARALLEL = 6

class QuotaError extends Error {}

export const useWeatherField = (opts: {
  source: Ref<WeatherSource>
  apiKey: Ref<string | null>
  /** Epoch ms of the chosen time. */
  time: Ref<number>
}) => {
  const points = shallowRef<ForecastPoint[]>([])
  const status = ref<WeatherFieldStatus>('idle')

  let inFlight: AbortController | null = null
  let fetched: { extent: Extent; source: WeatherSource; at: number; window: { start: string; end: string } | null } | null = null
  let lastExtent: Extent | null = null
  const blockedUntil: Record<WeatherSource, number> = { 'open-meteo': 0, openweather: 0 }

  const n = computed(() => Math.round(Math.sqrt(points.value.length)))

  /** True when the last answer still describes this view, source and time. */
  const isCovered = (extent: Extent, source: WeatherSource) => {
    if (!fetched || fetched.source !== source) return false
    if (Date.now() - fetched.at > CACHE_MS) return false
    if (fetched.window) {
      const day = utcDay(opts.time.value)
      if (day < fetched.window.start || day > fetched.window.end) return false
    }
    const [west, south, east, north] = extent
    const [fw, fs, fe, fn] = fetched.extent
    const span = east - west
    const fSpan = fe - fw
    if (fSpan <= 0 || span <= 0) return false
    const zoomRatio = span / fSpan
    if (zoomRatio > ZOOM_FACTOR || zoomRatio < 1 / ZOOM_FACTOR) return false
    const movedLon = Math.abs((east + west) / 2 - (fe + fw) / 2)
    const movedLat = Math.abs((north + south) / 2 - (fn + fs) / 2)
    return movedLon < span * MOVE_FRACTION && movedLat < (north - south) * MOVE_FRACTION
  }

  const fetchOpenMeteo = async (coords: { lat: number; lon: number }[], window: { start: string; end: string }, signal: AbortSignal) => {
    const res = await fetch(openMeteoFieldUrl(coords, window), { signal })
    if (res.status === 429) throw new QuotaError()
    if (!res.ok) throw new Error(`open-meteo: status ${res.status}`)
    return parseOpenMeteoField(await res.json())
  }

  const fetchOpenWeather = async (coords: { lat: number; lon: number }[], key: string, signal: AbortSignal) => {
    const out: ForecastPoint[] = new Array(coords.length)
    let next = 0
    const worker = async () => {
      while (next < coords.length) {
        const k = next++
        const at = coords[k]!
        const res = await fetch(openWeatherForecastUrl(at.lat, at.lon, key), { signal })
        if (res.status === 429) throw new QuotaError()
        if (!res.ok) throw new Error(`openweather: status ${res.status}`)
        out[k] = parseOpenWeatherForecast(await res.json(), at)
      }
    }
    await Promise.all(Array.from({ length: OPEN_WEATHER_PARALLEL }, worker))
    return out
  }

  /** @param extent [west, south, east, north] in degrees. */
  const fetchField = async (extent: Extent) => {
    const [west, south, east, north] = extent
    if (!(east - west > 0) || !(north - south > 0)) return
    lastExtent = extent
    const source = opts.source.value
    const key = (opts.apiKey.value ?? '').trim()

    if (source === 'openweather' && !key) {
      inFlight?.abort()
      points.value = []
      fetched = null
      status.value = 'no-key'
      return
    }
    if (Date.now() < blockedUntil[source]) {
      status.value = 'busy'
      return
    }
    if (isCovered(extent, source)) return

    // An answer of the other source must not stay on screen as if it were this one.
    if (fetched && fetched.source !== source) points.value = []

    inFlight?.abort()
    const mine = new AbortController()
    inFlight = mine
    status.value = 'loading'

    const coords = gridCoordinates(extent, gridSize(source))
    const window = source === 'open-meteo' ? openMeteoWindow(opts.time.value, Date.now()) : null
    try {
      const result = source === 'open-meteo'
        ? await fetchOpenMeteo(coords, window!, mine.signal)
        : await fetchOpenWeather(coords, key, mine.signal)
      if (inFlight !== mine) return
      if (result.length !== coords.length) throw new Error('weather: wrong number of points')
      points.value = result
      // Only after a good answer, so a failed fetch does not mark the view as covered.
      fetched = { extent, source, at: Date.now(), window }
      status.value = 'ready'
    } catch (err) {
      if (mine.signal.aborted || inFlight !== mine) return
      if (err instanceof QuotaError) {
        blockedUntil[source] = Date.now() + COOLDOWN_MS
        status.value = 'busy'
      } else {
        status.value = 'error'
      }
      // Stop the other OpenWeather requests of this grid: they would be wasted calls.
      mine.abort()
      // The previous field of the same source stays on screen: a better answer
      // than a bare map.
    } finally {
      if (inFlight === mine) inFlight = null
    }
  }

  /** Ask again for the last view, when the source, key or time asks for it. */
  const refetch = () => { if (lastExtent) void fetchField(lastExtent) }

  watch(opts.source, refetch)
  watch(opts.apiKey, () => { if (opts.source.value === 'openweather') { fetched = null; refetch() } })
  watch(opts.time, () => {
    if (fetched?.window && lastExtent) {
      const day = utcDay(opts.time.value)
      if (day < fetched.window.start || day > fetched.window.end) refetch()
    }
  })

  const cancel = () => {
    inFlight?.abort()
    inFlight = null
  }

  /** The wind at the chosen time, in the shape the arrows and lines read. */
  const windPoints = computed(() => windAt(points.value, opts.time.value))
  const windGrid = computed<WindGrid | null>(() => buildWindGrid(windPoints.value, n.value, n.value))
  const skyGrid = computed<SkyGrid | null>(() => skyGridAt(points.value, opts.time.value, n.value, n.value))
  /** The answer is there but does not reach the chosen time (OpenWeather: 5 days). */
  const outOfRange = computed(() => beyondForecast(points.value, opts.time.value))

  return { points, status, windPoints, windGrid, skyGrid, outOfRange, fetchField, refetch, cancel }
}
