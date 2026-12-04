/**
 * The cloud forecast at the spot, read for one moment (spec 13, Phase 5).
 *
 * The planner knows whether a mountain hides the sun. It cannot know whether a
 * cloud does. This reads an hourly forecast and says, for the chosen time,
 * how much cloud stands between the spot and the sun.
 *
 * Only low and mid cloud count as blocking: thin high cloud (cirrus) dims the
 * sun but still throws a shadow. Pure functions; node-tested.
 */
import {
  SKY_CACHE_MS,
  SKY_BLOCKED_FROM,
  SKY_CLEAR_BELOW,
  SKY_FOG_PROBABILITY,
  SKY_FOG_VISIBILITY_M
} from './constants'

export type SkySource = 'open-meteo' | 'openweather'

export interface SkySample {
  /** Epoch ms, the first instant of the step. */
  start: number
  /** Epoch ms, the first instant after the step. */
  end: number
  /** Cloud cover in percent, 0 to 100. */
  low: number | null
  mid: number | null
  high: number | null
  total: number | null
  /** Percent. */
  fogProbability: number | null
  /** Metres. */
  visibility: number | null
}

export interface SkySeries { source: SkySource; fetchedAt: number; samples: SkySample[] }
export type SkyVerdict = 'clear' | 'mixed' | 'blocked'
export interface SkyReading { verdict: SkyVerdict; blocking: number; fog: boolean; sample: SkySample; source: SkySource }

const HOUR_MS = 3_600_000

/** A forecast is used for one hour after it was fetched, then asked for again. */
export function isFresh (series: SkySeries | null | undefined, now: number): boolean {
  return !!series && now - series.fetchedAt < SKY_CACHE_MS
}

/** The step that holds the instant; never the nearest one outside the forecast. */
export function sampleAt (series: SkySeries, instant: number): SkySample | null {
  return series.samples.find((s) => s.start <= instant && instant < s.end) ?? null
}

export function skyReading (series: SkySeries, instant: number): SkyReading | null {
  const sample = sampleAt(series, instant)
  if (!sample) return null
  const { low, mid, total } = sample
  const blocking =
    low !== null && mid !== null ? Math.max(low, mid)
    : low !== null ? low
    : total
  if (blocking === null) return null
  const verdict: SkyVerdict =
    blocking < SKY_CLEAR_BELOW ? 'clear'
    : blocking >= SKY_BLOCKED_FROM ? 'blocked'
    : 'mixed'
  const fog =
    (sample.fogProbability !== null && sample.fogProbability >= SKY_FOG_PROBABILITY) ||
    (sample.visibility !== null && sample.visibility < SKY_FOG_VISIBILITY_M)
  return { verdict, blocking, fog, sample, source: series.source }
}

const VERDICT_TEXT: Record<SkyVerdict, string> = {
  clear: 'Clear sky likely',
  mixed: 'Sun on and off',
  blocked: 'Sun unlikely'
}

export function skyText (reading: SkyReading): string {
  let text = `${VERDICT_TEXT[reading.verdict]} · cloud ${Math.round(reading.blocking)} %`
  if (reading.fog) text += ' · fog likely'
  return text
}

/* ---- Open-Meteo ------------------------------------------------------------ */
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const pct = (v: unknown): number | null => {
  const n = num(v)
  return n === null ? null : Math.min(100, Math.max(0, n))
}

/** Reads an hourly Open-Meteo answer (`timeformat=unixtime`). Throws on a broken one. */
export function parseOpenMeteo (json: unknown, fetchedAt: number): SkySeries {
  const hourly = (json as { hourly?: Record<string, unknown> } | null)?.hourly
  const time = hourly?.time
  if (!Array.isArray(time)) throw new Error('open-meteo: the answer has no hourly.time')
  const column = (name: string): unknown[] => {
    const values = hourly![name]
    if (values === undefined) return []
    if (!Array.isArray(values) || values.length !== time.length) {
      throw new Error(`open-meteo: hourly.${name} does not match hourly.time`)
    }
    return values
  }
  const total = column('cloud_cover')
  const low = column('cloud_cover_low')
  const mid = column('cloud_cover_mid')
  const high = column('cloud_cover_high')
  const fog = column('fog_probability')
  const visibility = column('visibility')
  const samples: SkySample[] = []
  time.forEach((t, i) => {
    const seconds = num(t)
    if (seconds === null) return
    const start = seconds * 1000
    samples.push({
      start,
      end: start + HOUR_MS,
      low: pct(low[i]),
      mid: pct(mid[i]),
      high: pct(high[i]),
      total: pct(total[i]),
      fogProbability: pct(fog[i]),
      visibility: num(visibility[i])
    })
  })
  return { source: 'open-meteo', fetchedAt, samples }
}

/* ---- OpenWeather ------------------------------------------------------------ */
const THREE_HOURS_MS = 3 * HOUR_MS

/**
 * Reads OpenWeather's free 5 day / 3 hour forecast. It has total cloud only
 * (no low or mid), so the reading uses the total; and visibility, for fog.
 */
export function parseOpenWeatherSky (json: unknown, fetchedAt: number): SkySeries {
  const list = (json as { list?: unknown } | null)?.list
  if (!Array.isArray(list)) throw new Error('openweather: the answer has no list')
  const samples: SkySample[] = []
  for (const step of list as any[]) {
    const seconds = num(step?.dt)
    if (seconds === null) continue
    const start = seconds * 1000
    samples.push({
      start,
      end: start + THREE_HOURS_MS,
      low: null,
      mid: null,
      high: null,
      total: pct(step?.clouds?.all),
      fogProbability: null,
      visibility: num(step?.visibility)
    })
  }
  return { source: 'openweather', fetchedAt, samples }
}

/** The free 5 day / 3 hour forecast of one spot. Never log it: it holds the key. */
export function openWeatherSkyUrl (lat: number, lng: number, apiKey: string): string {
  return `https://api.openweathermap.org/data/2.5/forecast?lat=${lat.toFixed(4)}&lon=${lng.toFixed(4)}&appid=${encodeURIComponent(apiKey)}`
}

/** Near spots (about 1 km) share one forecast. */
export function spotKey (lat: number, lng: number): string {
  return `${lat.toFixed(2)},${lng.toFixed(2)}`
}

/** No key: Open-Meteo is free for non-commercial use (CC BY 4.0). */
export function openMeteoSkyUrl (lat: number, lng: number): string {
  return (
    `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}` +
    '&hourly=cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,visibility' +
    '&forecast_days=16&timeformat=unixtime&timezone=UTC'
  )
}
