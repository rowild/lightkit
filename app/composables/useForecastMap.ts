/**
 * Which forecast map to draw for the chosen layer, source and time.
 *
 * Both sources publish a list of the hours they have (Open-Meteo: one
 * `latest.json` per model; MET Norway: one `available.json` per dataset). The
 * list is fetched once and kept for 15 minutes; moving the time only picks
 * another hour from it, so the needle costs no list request.
 */
import { computed, ref, shallowRef, watch, type Ref } from 'vue'
import {
  deltaHoursAt, metListUrl, omFileUrl, omLatestUrl, parseMetTimes, parseOmLatest,
  pickStep, sourceHasLayer, type ForecastMapLayer, type ForecastMapSource, type MetStep, type OmRun
} from '../utils/forecastMap'

const CACHE_MS = 15 * 60 * 1000

export type ForecastMapSpec =
  | { kind: 'om'; url: string; time: number }
  | { kind: 'met'; template: string; time: number; paint: 'rain' | 'clouds' }

export const useForecastMap = (opts: {
  layer: Ref<ForecastMapLayer | null>
  /** The stored choice. */
  source: Ref<ForecastMapSource>
  time: Ref<number>
}) => {
  /** MET has no snow: then the map uses Open-Meteo (the stored choice stays). */
  const effectiveSource = computed<ForecastMapSource>(() => {
    const layer = opts.layer.value
    return layer && !sourceHasLayer(opts.source.value, layer) ? 'open-meteo' : opts.source.value
  })

  const omRun = shallowRef<OmRun | null>(null)
  const metSteps = shallowRef<Partial<Record<ForecastMapLayer, MetStep[]>>>({})
  const status = ref<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const fetchedAt: Record<string, number> = {}
  let inFlight: AbortController | null = null

  const load = async () => {
    const layer = opts.layer.value
    if (!layer) return
    const source = effectiveSource.value
    const key = source === 'open-meteo' ? 'om' : `met:${layer}`
    const has = source === 'open-meteo' ? !!omRun.value : !!metSteps.value[layer]?.length
    if (has && Date.now() - (fetchedAt[key] ?? 0) < CACHE_MS) { status.value = 'ready'; return }

    inFlight?.abort()
    const mine = new AbortController()
    inFlight = mine
    status.value = 'loading'
    try {
      const url = source === 'open-meteo' ? omLatestUrl() : metListUrl(layer)
      if (!url) throw new Error('no list for this layer')
      const res = await fetch(url, { signal: mine.signal })
      if (!res.ok) throw new Error(`forecast map list: status ${res.status}`)
      const json = await res.json()
      if (source === 'open-meteo') {
        const run = parseOmLatest(json)
        if (!run) throw new Error('forecast map list: no times')
        omRun.value = run
      } else {
        const steps = parseMetTimes(json)
        if (!steps.length) throw new Error('forecast map list: no times')
        metSteps.value = { ...metSteps.value, [layer]: steps }
      }
      fetchedAt[key] = Date.now()
      if (inFlight === mine) status.value = 'ready'
    } catch {
      if (mine.signal.aborted) return
      // An older list of the same source stays in use: better than nothing.
      if (inFlight === mine) status.value = 'error'
    } finally {
      if (inFlight === mine) inFlight = null
    }
  }

  watch([opts.layer, effectiveSource], load, { immediate: true })
  // A long session: the list goes stale, and a new run brings new hours.
  watch(opts.time, () => { void load() })

  /** The hour to draw, or null (no layer, no list yet, or no forecast for the time). */
  const spec = computed<ForecastMapSpec | null>(() => {
    const layer = opts.layer.value
    if (!layer) return null
    const at = opts.time.value
    if (effectiveSource.value === 'open-meteo') {
      const run = omRun.value
      if (!run) return null
      const i = pickStep(run.times, at)
      if (i < 0) return null
      const time = run.times[i]!
      return { kind: 'om', time, url: omFileUrl(run.run, time, layer, { deltaHours: deltaHoursAt(run.times, i), dark: false }) }
    }
    const steps = metSteps.value[layer]
    if (!steps?.length) return null
    const i = pickStep(steps.map(s => s.time), at)
    if (i < 0) return null
    return { kind: 'met', time: steps[i]!.time, template: steps[i]!.url, paint: layer === 'fc-clouds' ? 'clouds' : 'rain' }
  })

  /** Why nothing is drawn, in a few words; null when a map is drawn or loading. */
  const note = computed<string | null>(() => {
    const layer = opts.layer.value
    if (!layer || spec.value) return null
    if (status.value === 'error') return 'No forecast map (no connection)'
    if (status.value !== 'ready') return null
    if (effectiveSource.value === 'met-norway') {
      const steps = metSteps.value[layer] ?? []
      const last = steps[steps.length - 1]?.time ?? 0
      if (opts.time.value > last) return 'MET Norway forecasts 2 days ahead'
    }
    return 'No forecast for this time'
  })

  return { effectiveSource, spec, note, status, reload: load }
}
