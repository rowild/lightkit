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
import { SKY_CACHE_MS, SKY_CACHE_SPOTS, SKY_DEBOUNCE_MS, SKY_TIMEOUT_MS } from '../utils/shadow/constants'
import { openMeteoSkyUrl, parseOpenMeteo, skyReading, spotKey, type SkyReading, type SkySeries } from '../utils/shadow/sky'

export type SkyStatus = 'off' | 'loading' | 'ready' | 'none' | 'error'

// Shared by every page visit, so going to the Solar Planner and back does not
// ask again. Insertion order is age order: the first entry is the oldest.
const cache = new Map<string, SkySeries>()

const fresh = (series: SkySeries | undefined, now: number) =>
  !!series && now - series.fetchedAt < SKY_CACHE_MS

const remember = (key: string, series: SkySeries) => {
  cache.delete(key)
  cache.set(key, series)
  while (cache.size > SKY_CACHE_SPOTS) cache.delete(cache.keys().next().value!)
}

export function useShadowSky (opts: {
  lat: Ref<number>
  lng: Ref<number>
  instant: Ref<number>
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

  const key = computed(() => spotKey(opts.lat.value, opts.lng.value))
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
      const response = await fetch(openMeteoSkyUrl(lat, lng), { signal: mine.signal })
      if (!response.ok) throw new Error(`open-meteo: status ${response.status}`)
      const series = parseOpenMeteo(await response.json(), Date.now())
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
    if (fresh(cached, Date.now())) {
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

  const series = computed(() => (current.value?.key === key.value ? current.value.series : null))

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
