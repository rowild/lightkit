/**
 * The Sky line: the cloud forecast at the spot for the chosen time (spec 13).
 *
 * Off by default. While off the page sends no weather request at all. When on,
 * it asks Open-Meteo (no key) once per spot, about 1 km wide, and keeps the
 * answer in memory for an hour. Moving the needle reads the same answer again:
 * only a new spot asks again.
 *
 * Nothing here can stop or slow the sun, the shadow or Mountains: every fetch
 * is wrapped, and a failure only changes this line's own status.
 */
import { computed, onScopeDispose, ref, shallowRef, watch, type ComputedRef, type Ref, type WritableComputedRef } from 'vue'
import { usePersistedRef } from './usePersistedRef'
import { SKY_CACHE_SPOTS, SKY_DEBOUNCE_MS, SKY_TIMEOUT_MS } from '../utils/shadow/constants'
import { isFresh, openMeteoSkyUrl, openWeatherSkyUrl, parseOpenMeteo, parseOpenWeatherSky, skyReading, spotKey, type SkyReading, type SkySeries, type SkySource } from '../utils/shadow/sky'

export type SkyStatus = 'off' | 'loading' | 'ready' | 'none' | 'error'

// Shared by every page visit, so going to the Solar Planner and back does not
// ask again. Insertion order is age order: the first entry is the oldest.
const cache = new Map<string, SkySeries>()

/** How often an open page checks whether its forecast is too old. */
const AGE_CHECK_MS = 60_000

const remember = (key: string, series: SkySeries) => {
  cache.delete(key)
  cache.set(key, series)
  while (cache.size > SKY_CACHE_SPOTS) cache.delete(cache.keys().next().value!)
}

export function useShadowSky (opts: {
  lat: Ref<number>
  lng: Ref<number>
  instant: Ref<number>
  /**
   * The map's forecast source switch. OpenWeather is used only with a key;
   * otherwise Open-Meteo. Leave out for Open-Meteo.
   */
  source?: Ref<SkySource>
  apiKey?: Ref<string | null>
}): {
  enabled: WritableComputedRef<boolean>
  status: ComputedRef<SkyStatus>
  reading: ComputedRef<SkyReading | null>
  retry(): void
} {
  // Anything stored that is not exactly `true` counts as off.
  const stored = usePersistedRef<unknown>('shadow-sky', false)
  const enabled = computed({
    get: () => stored.value === true,
    set: (on: boolean) => { stored.value = on }
  })

  const source = computed<SkySource>(() =>
    opts.source?.value === 'openweather' && (opts.apiKey?.value ?? '').trim() ? 'openweather' : 'open-meteo'
  )
  // The source is part of the key: an Open-Meteo answer is never shown as OpenWeather's.
  const key = computed(() => `${source.value}|${spotKey(opts.lat.value, opts.lng.value)}`)
  /** The answer for the spot that is shown, tagged with its key. */
  const current = shallowRef<{ key: string; series: SkySeries } | null>(null)
  const failedKey = ref<string | null>(null)

  let timer: ReturnType<typeof setTimeout> | null = null
  let controller: AbortController | null = null

  const stop = () => {
    if (timer) clearTimeout(timer)
    timer = null
    controller?.abort()
    controller = null
  }

  const load = async (k: string, lat: number, lng: number) => {
    controller?.abort()
    const mine = new AbortController()
    controller = mine
    failedKey.value = null
    // A request that hangs would say "Loading" for ever: give up and offer Retry.
    let timedOut = false
    const limit = setTimeout(() => { timedOut = true; mine.abort() }, SKY_TIMEOUT_MS)
    try {
      const ow = k.startsWith('openweather|')
      const url = ow ? openWeatherSkyUrl(lat, lng, (opts.apiKey?.value ?? '').trim()) : openMeteoSkyUrl(lat, lng)
      const response = await fetch(url, { signal: mine.signal })
      if (!response.ok) throw new Error(`${ow ? 'openweather' : 'open-meteo'}: status ${response.status}`)
      const json = await response.json()
      const series = ow ? parseOpenWeatherSky(json, Date.now()) : parseOpenMeteo(json, Date.now())
      remember(k, series)
      // An answer for a spot that is no longer chosen is kept, not shown.
      if (k === key.value) current.value = { key: k, series }
    } catch {
      if (mine.signal.aborted && !timedOut) return
      if (k === key.value) failedKey.value = k
    } finally {
      clearTimeout(limit)
      if (controller === mine) controller = null
    }
  }

  const schedule = () => {
    if (!import.meta.client) return
    stop()
    if (!enabled.value) return
    const k = key.value
    const cached = cache.get(k)
    if (isFresh(cached, Date.now())) {
      current.value = { key: k, series: cached! }
      failedKey.value = null
      return
    }
    const lat = opts.lat.value
    const lng = opts.lng.value
    timer = setTimeout(() => {
      timer = null
      void load(k, lat, lng)
    }, SKY_DEBOUNCE_MS)
  }

  watch([enabled, key], schedule, { immediate: true })
  onScopeDispose(stop)

  // A PWA stays open for days. The answer on screen is checked for its age every
  // minute and when the page comes back into view; an old one is asked for again,
  // and until the new one arrives the row says "Loading", never an old forecast.
  const clock = ref(Date.now())
  const tick = () => {
    clock.value = Date.now()
    if (enabled.value && current.value && !isFresh(current.value.series, clock.value) && !timer && !controller) schedule()
  }
  if (import.meta.client) {
    const every = setInterval(tick, AGE_CHECK_MS)
    const onVisible = () => { if (document.visibilityState === 'visible') tick() }
    document.addEventListener('visibilitychange', onVisible)
    onScopeDispose(() => {
      clearInterval(every)
      document.removeEventListener('visibilitychange', onVisible)
    })
  }

  const series = computed(() => {
    const c = current.value
    return c && c.key === key.value && isFresh(c.series, clock.value) ? c.series : null
  })

  const reading = computed(() =>
    enabled.value && series.value ? skyReading(series.value, opts.instant.value) : null
  )

  const status = computed<SkyStatus>(() => {
    if (!enabled.value) return 'off'
    if (failedKey.value === key.value) return 'error'
    if (!series.value) return 'loading'
    return reading.value ? 'ready' : 'none'
  })

  const retry = () => {
    if (!enabled.value) return
    stop()
    void load(key.value, opts.lat.value, opts.lng.value)
  }

  return { enabled, status, reading, retry }
}
