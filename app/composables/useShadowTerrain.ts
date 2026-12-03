/**
 * Mountains for the Shadow Planner (spec 8.2, 8.3): decides whether to load a
 * place, loads its heights, and keeps the horizon, the day at the spot, the
 * state at the chosen moment and the shadow mask up to date.
 *
 * Every answer is checked against the request it belongs to (a counter that
 * grows with each new spot or toggle) before it is stored: a late answer is
 * dropped. A new spot clears the old results and leaves "ready" at once, so
 * nothing is asked of the old place's grids.
 */
import { onScopeDispose, ref, shallowRef, watch, type Ref, type ShallowRef } from 'vue'
import { useSun } from './useSun'
import { MASK_SIZE_DRAG, MASK_SIZE_FAR, MASK_SIZE_REST } from '../utils/shadow/constants'
import { DEM_SOURCES, estimateBytes, planDem } from '../utils/shadow/demSources'
import type { ShadowDay } from '../utils/shadow/day'
import type { ShadowEngine } from '../utils/shadow/engine'
import { buildSpotDay, spotStateAt, type SpotDay, type SpotState } from '../utils/shadow/spotTimeline'
import { decideLoad } from '../utils/shadow/terrainText'
import { MAX_TILE_LAT } from '../utils/shadow/tiles'

export type TerrainStatus = 'off' | 'checking' | 'ask' | 'loading' | 'ready' | 'offline' | 'failed' | 'unavailable'

export interface TerrainMask { data: Uint8Array; size: number; extent: [number, number, number, number] }

/** The mask sharpens this long after the last change. */
const MASK_REST_DELAY_MS = 150
/** At rest, a new mask only when the sun has moved this far (a live clock ticks every second). */
const MASK_SUN_STEP_DEG = 0.25

const isAbort = (error: unknown) => (error as { name?: string })?.name === 'AbortError'

export const useShadowTerrain = (opts: {
  wanted: Ref<boolean>
  lat: Ref<number>
  lng: Ref<number>
  height: Ref<number>
  day: Ref<ShadowDay>
  instant: Ref<number>
  dragging: Ref<boolean>
  /** The 3D stage is open: it also needs the far ring's mask. */
  stage?: Ref<boolean>
}) => {
  const { wanted, lat, lng, height, day, instant, dragging } = opts
  const stageOpen = () => opts.stage?.value === true
  const sunCalc = useSun()

  const status = ref<TerrainStatus>('off')
  const missingBytes = ref(0)
  const progress = ref({ loaded: 0, total: 0 })
  const spotDay = shallowRef<SpotDay | null>(null)
  const state = ref<SpotState | null>(null)
  const mask = shallowRef<TerrainMask | null>(null)
  const farMask = shallowRef<TerrainMask | null>(null)
  const attribution = ref<string[]>([])
  const engine: ShallowRef<ShadowEngine | null> = shallowRef(null)

  let profile: Float32Array | null = null
  let controller: AbortController | null = null
  let restTimer: ReturnType<typeof setTimeout> | null = null
  let disposed = false
  /** Grows with every new spot, toggle or load: an answer for an older one is dropped. */
  let request = 0

  const clearSpot = () => {
    profile = null
    spotDay.value = null
    state.value = null
    mask.value = null
    lastMask = null
    farMask.value = null
    lastFar = null
    attribution.value = []
  }

  const abortLoad = () => {
    controller?.abort()
    controller = null
  }

  const getEngine = async (): Promise<ShadowEngine> => {
    if (!engine.value) {
      const { createShadowEngine } = await import('../utils/shadow/engine')
      engine.value = createShadowEngine()
    }
    return engine.value
  }

  // --- the state and the mask at the chosen moment ---------------------------

  const sunNow = () => sunCalc.getSunPosition(new Date(instant.value), lat.value, lng.value)

  const updateState = () => {
    state.value = profile ? spotStateAt(sunNow(), profile) : null
  }

  const rebuildDay = () => {
    spotDay.value = profile ? buildSpotDay(day.value.spanStart, day.value.spanEnd, lat.value, lng.value, profile) : null
  }

  // One mask in flight; a wish made meanwhile replaces the one before it.
  let maskBusy = false
  let maskWish: number | null = null
  let lastMask: { azimuth: number; altitude: number; height: number; size: number } | null = null

  const askMask = async (size: number) => {
    if (maskBusy) { maskWish = size; return }
    const e = engine.value
    if (!e || status.value !== 'ready') return
    const mine = request
    const sun = sunNow()
    maskBusy = true
    try {
      const data = await e.mask({ ring: 'near', sunAzimuth: sun.azimuth, sunAltitude: sun.altitude, size, height: height.value })
      if (data === undefined || mine !== request || status.value !== 'ready') return
      // The answer's own size: without a worker the engine cuts every mask to MASK_SIZE_DRAG.
      mask.value = data ? { data, size: Math.round(Math.sqrt(data.length)), extent: e.extent('near') } : null
      lastMask = { azimuth: sun.azimuth, altitude: sun.altitude, height: height.value, size }
    } catch {
      // A failed mask leaves the last one; the next change asks again.
    } finally {
      maskBusy = false
      const next = maskWish
      maskWish = null
      if (next !== null) askMask(next)
    }
  }

  /** Has the sun (or the height) moved enough since that mask to need a new one? */
  const sunMoved = (last: { azimuth: number; altitude: number; height: number } | null) => {
    if (!last || last.height !== height.value) return true
    const sun = sunNow()
    return Math.abs(sun.azimuth - last.azimuth) >= MASK_SUN_STEP_DEG ||
      Math.abs(sun.altitude - last.altitude) >= MASK_SUN_STEP_DEG
  }
  const restMaskIsStale = () => !lastMask || lastMask.size !== MASK_SIZE_REST || sunMoved(lastMask)

  // The far ring's mask, for the 3D stage only, at rest only. Same rules as the near one.
  let farBusy = false
  let farWish = false
  let lastFar: { azimuth: number; altitude: number; height: number } | null = null

  const askFar = async () => {
    if (farBusy) { farWish = true; return }
    const e = engine.value
    if (!e || status.value !== 'ready' || !stageOpen()) return
    const mine = request
    const sun = sunNow()
    farBusy = true
    try {
      const data = await e.mask({ ring: 'far', sunAzimuth: sun.azimuth, sunAltitude: sun.altitude, size: MASK_SIZE_FAR, height: height.value })
      if (data === undefined || mine !== request || status.value !== 'ready' || !stageOpen()) return
      farMask.value = data ? { data, size: Math.round(Math.sqrt(data.length)), extent: e.extent('far') } : null
      lastFar = { azimuth: sun.azimuth, altitude: sun.altitude, height: height.value }
    } catch {
      // As the near mask: the next change asks again.
    } finally {
      farBusy = false
      if (farWish) { farWish = false; askFar() }
    }
  }

  const scheduleMask = () => {
    if (status.value !== 'ready') return
    if (restTimer) clearTimeout(restTimer)
    if (dragging.value) askMask(MASK_SIZE_DRAG)
    restTimer = setTimeout(() => {
      restTimer = null
      if (dragging.value) return
      if (restMaskIsStale()) askMask(MASK_SIZE_REST)
      if (stageOpen() && sunMoved(lastFar)) askFar()
    }, MASK_REST_DELAY_MS)
  }

  const refreshHorizon = async () => {
    const e = engine.value
    if (!e || status.value !== 'ready') return
    const mine = request
    try {
      const p = await e.horizon({ lat: lat.value, lng: lng.value, height: height.value })
      if (!p || mine !== request || status.value !== 'ready') return
      profile = p
      lastMask = null
      lastFar = null
      rebuildDay()
      updateState()
      scheduleMask()
    } catch {
      // The engine failed; the next load starts it again.
    }
  }

  // --- loading ---------------------------------------------------------------

  const load = async () => {
    abortLoad()
    const mine = ++request
    const ctrl = new AbortController()
    controller = ctrl
    status.value = 'loading'
    progress.value = { loaded: 0, total: missingBytes.value }
    const current = () => mine === request && !ctrl.signal.aborted && !disposed
    try {
      const { loadDem } = await import('../utils/shadow/demLoader')
      const result = await loadDem(lat.value, lng.value, {
        signal: ctrl.signal,
        onProgress: (loaded, total) => { if (current()) progress.value = { loaded, total } }
      })
      if (!current()) return
      const e = await getEngine()
      await e.setGrids(result.near, result.far)
      if (!current()) return
      controller = null
      status.value = 'ready'
      attribution.value = [result.source.attribution]
      await refreshHorizon()
    } catch (error) {
      if (isAbort(error) || !current()) return
      controller = null
      status.value = navigator.onLine === false ? 'offline' : 'failed'
    }
  }

  /** Wanted, or a new spot while wanted: decide what to do (spec 8.2). */
  const evaluate = async () => {
    abortLoad()
    clearSpot()
    const mine = ++request
    if (!wanted.value) { status.value = 'off'; return }
    // The server has no network state and no caches: decide in the browser.
    if (import.meta.server) return
    status.value = 'checking'
    try {
      let bytes = 0
      if (Math.abs(lat.value) <= MAX_TILE_LAT) {
        // A place counts as saved when any source holds all of it.
        const { missingTiles } = await import('../utils/shadow/demLoader')
        const plans = DEM_SOURCES.map(s => planDem(lat.value, lng.value, s))
        const missing = await Promise.all(plans.map(p => missingTiles(p)))
        if (mine !== request || disposed) return
        bytes = missing.some(m => m.near + m.far === 0) ? 0 : estimateBytes(plans[0]!, missing[0]!)
      }
      missingBytes.value = bytes
      const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
      const decision = decideLoad({ lat: lat.value, bytes, saveData: connection?.saveData === true, online: navigator.onLine !== false })
      if (decision === 'load') load()
      else status.value = decision
    } catch {
      if (mine === request && !disposed) status.value = 'failed'
    }
  }

  watch([wanted, lat, lng], () => { evaluate() }, { immediate: true })
  watch(height, () => { refreshHorizon() })
  // Two numbers, not one new array: a getter that builds an array would fire
  // on every moment, and the day is 1440 sun positions.
  watch([() => day.value.spanStart, () => day.value.spanEnd], () => {
    rebuildDay()
    updateState()
  })
  watch(instant, () => {
    updateState()
    scheduleMask()
  })
  watch(dragging, scheduleMask)
  if (opts.stage) {
    watch(opts.stage, (open) => {
      if (open) { scheduleMask(); return }
      farMask.value = null
      lastFar = null
    })
  }

  onScopeDispose(() => {
    disposed = true
    abortLoad()
    if (restTimer) clearTimeout(restTimer)
    engine.value?.dispose()
    engine.value = null
  })

  return {
    status,
    missingBytes,
    progress,
    spotDay,
    state,
    mask,
    farMask,
    attribution,
    engine,
    confirm: () => { load() },
    decline: () => { abortLoad(); request++; status.value = 'off' },
    retry: () => { load() },
    cancel: () => { abortLoad(); request++; status.value = 'off' }
  }
}
