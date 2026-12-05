/**
 * Real forecast weather maps: clouds, rain and snow for a chosen hour.
 *
 * Two sources, both free and without a key (checked 2026-12-05):
 *   - Open-Meteo: ECMWF IFS through Open-Meteo's own map layer
 *     (`@openmeteo/weather-map-layer`). One file per run and hour on S3, 15
 *     days ahead. Rain and snow are separate layers with their own colours.
 *   - MET Norway (yr.no) map tiles: plain pictures, about 2.5 days ahead,
 *     clouds and rain, no snow. CC BY 4.0.
 *
 * Pure: no browser, no network. The fetching lives in useForecastMap.
 */

export type ForecastMapLayer = 'fc-clouds' | 'fc-rain' | 'fc-snow'
export type ForecastMapSource = 'open-meteo' | 'met-norway'

export const FORECAST_MAP_LAYERS: readonly ForecastMapLayer[] = ['fc-clouds', 'fc-rain', 'fc-snow']
export const FORECAST_MAP_SOURCES: readonly ForecastMapSource[] = ['open-meteo', 'met-norway']
export const FORECAST_MAP_SOURCE_NAMES: Record<ForecastMapSource, string> = {
  'open-meteo': 'Open-Meteo',
  'met-norway': 'MET Norway'
}

export const isForecastMapLayer = (id: unknown): id is ForecastMapLayer =>
  typeof id === 'string' && (FORECAST_MAP_LAYERS as readonly string[]).includes(id)

const H = 3_600_000

// --- Open-Meteo ------------------------------------------------------------

export const OM_BASE = 'https://openmeteo.s3.amazonaws.com/data_spatial'
/** ECMWF IFS HRES, worldwide, 15 days. */
export const OM_MODEL = 'ecmwf_ifs'
export const omLatestUrl = () => `${OM_BASE}/${OM_MODEL}/latest.json`

/** The library derives `rain` and `snowfall` from what ECMWF stores. */
const OM_VARIABLE: Record<ForecastMapLayer, string> = {
  'fc-clouds': 'cloud_cover',
  'fc-rain': 'rain',
  'fc-snow': 'snowfall'
}
export const omVariable = (layer: ForecastMapLayer) => OM_VARIABLE[layer]

/**
 * Rain = all precipitation less the snow (as water). Put in front of the
 * library's own rules: its `rain` also takes off `showers`, and ECMWF puts most
 * rain into `showers`, so its rain map stayed empty (checked 2026-12-05).
 * Rain and snow are stored as sums per step; the library divides by the step.
 */
export const RAIN_RULE = {
  pattern: /^rain$/,
  provides: { directions: false, barbs: false },
  scaleFactor: 'primary' as const,
  getSourceVars: ({ variable, stored }: { variable: string; stored: Set<string> }) =>
    !stored.has(variable) && stored.has('precipitation') && stored.has('snowfall_water_equivalent')
      ? ['precipitation', 'snowfall_water_equivalent']
      : null,
  process: ([total, snow]: ArrayLike<number>[]) => ({
    values: Float32Array.from({ length: total!.length }, (_, i) => {
      const t = total![i]!
      return Number.isNaN(t) ? t : Math.max(t - (snow![i] || 0), 0)
    }),
    directions: undefined
  })
}

export interface OmRun { run: number; times: number[] }

/** `latest.json` of a model: the run it describes and its valid times. */
export const parseOmLatest = (json: unknown): OmRun | null => {
  if (!json || typeof json !== 'object') return null
  const j = json as { reference_time?: unknown; valid_times?: unknown }
  const run = typeof j.reference_time === 'string' ? Date.parse(j.reference_time) : NaN
  if (!Number.isFinite(run) || !Array.isArray(j.valid_times)) return null
  const times = j.valid_times
    .map(v => (typeof v === 'string' ? Date.parse(v) : NaN))
    .filter(Number.isFinite)
  return times.length ? { run, times } : null
}

const pad = (n: number) => String(n).padStart(2, '0')
const omStamp = (ms: number) => {
  const d = new Date(ms)
  return {
    folder: `${d.getUTCFullYear()}/${pad(d.getUTCMonth() + 1)}/${pad(d.getUTCDate())}/${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}Z`,
    file: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}`
  }
}

/**
 * Hours that one valid time sums over: the gap to the previous one, the first
 * takes the gap to the next. Rain and snow are stored as sums per step (1 h,
 * then 3 h, then 6 h); the library turns them into per-hour values with it.
 */
export const deltaHoursAt = (times: readonly number[], index: number) => {
  const here = times[index]
  if (here === undefined) return 1
  const other = index > 0 ? times[index - 1] : times[index + 1]
  if (other === undefined) return 1
  return Math.max(1, Math.round(Math.abs(here - other) / H))
}

/**
 * The address the om protocol reads: one run, one valid time, one variable.
 * A fixed file, not `latest.json?time_step=…`: that would cost an extra
 * request per tile and could jump to a newer run between two tiles.
 */
export const omFileUrl = (
  run: number,
  valid: number,
  layer: ForecastMapLayer,
  opts: { deltaHours: number; dark: boolean }
) => {
  const params = new URLSearchParams({ variable: omVariable(layer) })
  if (layer !== 'fc-clouds') params.set('delta_time_hours', String(opts.deltaHours))
  if (opts.dark) params.set('dark', 'true')
  return `om://${OM_BASE}/${OM_MODEL}/${omStamp(run).folder}/${omStamp(valid).file}.om?${params}`
}

// --- MET Norway ------------------------------------------------------------

export const MET_LIST_URL = 'https://tiles.yr.no/met'
const MET_DATASET: Partial<Record<ForecastMapLayer, string>> = {
  'fc-clouds': 'cloud-area-fraction',
  'fc-rain': 'precipitation-amount'
}
/** The time list of one dataset (the `/met/` form: `/api/` answers 404 for clouds). */
export const metListUrl = (layer: ForecastMapLayer) => {
  const dataset = MET_DATASET[layer]
  return dataset ? `${MET_LIST_URL}/${dataset}/available.json` : null
}
/** MET draws its tiles up to zoom 5; above it OpenLayers enlarges them. */
export const MET_MAX_ZOOM = 5

export const sourceHasLayer = (source: ForecastMapSource, layer: ForecastMapLayer) =>
  source === 'open-meteo' || !!MET_DATASET[layer]

export interface MetStep { time: number; url: string }

/** A dataset's `available.json`: its hours and the png address of each. */
export const parseMetTimes = (json: unknown): MetStep[] => {
  const times = (json as { times?: unknown } | null)?.times
  if (!Array.isArray(times)) return []
  const out: MetStep[] = []
  for (const entry of times) {
    const time = typeof entry?.time === 'string' ? Date.parse(entry.time) : NaN
    const url = entry?.tiles?.png
    if (Number.isFinite(time) && typeof url === 'string' && url.startsWith('https://')) out.push({ time, url })
  }
  return out
}

// --- Both ------------------------------------------------------------------

/**
 * The step nearest the chosen time, or -1 when the time is more than an hour
 * before the first step or after the last one (no forecast for that time).
 */
export const pickStep = (times: readonly number[], at: number) => {
  if (!times.length) return -1
  if (at < times[0]! - H || at > times[times.length - 1]! + H) return -1
  let best = 0
  for (let i = 1; i < times.length; i++) {
    if (Math.abs(times[i]! - at) < Math.abs(times[best]! - at)) best = i
  }
  return best
}

/**
 * Rain below this (mm/h) is not drawn, by either source. Drizzle traces of
 * 0.01–0.2 mm/h lay a pale blue film over half a continent and hid where it
 * really rains (Robert's screenshot, 2026-12-05).
 */
export const RAIN_MIN_MM_H = 0.2

/** A breakpoint colour scale with every step below `min` made see-through. */
export const hideBelow = <T extends { breakpoints: number[]; colors: unknown }>(scale: T, min: number): T => {
  if (!Array.isArray(scale.colors)) return scale
  return {
    ...scale,
    colors: (scale.colors as number[][]).map((c, i) =>
      (scale.breakpoints[i + 1] ?? Infinity) <= min ? [c[0]!, c[1]!, c[2]!, 0] : c
    )
  }
}

/** MET's two lowest rain colours (0.03–0.2 mm/h), hidden like Open-Meteo's. */
const MET_DRIZZLE = new Set(['145,228,255', '94,215,255'])

/**
 * MET rain pictures: black is "no rain", white is "no data", and the two
 * drizzle colours are under RAIN_MIN_MM_H. All become see-through.
 */
export const metRainPixel = (r: number, g: number, b: number): [number, number, number, number] => {
  if (r < 8 && g < 8 && b < 8) return [0, 0, 0, 0]
  if (r > 247 && g > 247 && b > 247) return [0, 0, 0, 0]
  if (MET_DRIZZLE.has(`${r},${g},${b}`)) return [0, 0, 0, 0]
  return [r, g, b, 255]
}

/** MET cloud pictures carry the cover in red (0–200 = 0–100 %): white, that much opaque. */
export const metCloudPixel = (r: number): [number, number, number, number] => {
  const cover = Math.min(1, Math.max(0, r / 200))
  return [255, 255, 255, Math.round(cover * 230)]
}

/** MET's own rain colours (mm/h), from its documentation. */
export const MET_RAIN_KEY: { value: string; colour: string }[] = [
  { value: '0.2', colour: '#00AAFF' },
  { value: '1', colour: '#0080FF' },
  { value: '5', colour: '#0055FF' },
  { value: '15', colour: '#7A0087' }
]

/** The values the colour key shows, per layer, in the layer's unit. */
export const KEY_VALUES: Record<ForecastMapLayer, { values: number[]; unit: string }> = {
  'fc-clouds': { values: [20, 40, 60, 80, 100], unit: '%' },
  'fc-rain': { values: [0.2, 1, 2, 5, 10, 20], unit: 'mm/h' },
  'fc-snow': { values: [0.1, 0.5, 1, 2, 5], unit: 'cm/h' }
}
