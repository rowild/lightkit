/**
 * Mountains for the Shadow Planner (spec 8.2, 8.3): decides whether to load a
 * place, loads its heights, and keeps the horizon, the day at the spot, the
 * state at the chosen moment and the shadow mask up to date.
 *
 * Every answer is checked against the spot it was asked for before it is
 * stored: a late answer for an old spot is dropped. A new spot clears the old
 * results at once.
 */
import { onBeforeUnmount, ref, shallowRef, watch, type Ref, type ShallowRef } from 'vue'
import { useSun } from './useSun'
import { MASK_SIZE_DRAG, MASK_SIZE_REST } from '../utils/shadow/constants'
import { DEM_SOURCES, estimateBytes, planDem } from '../utils/shadow/demSources'
import type { ShadowDay } from '../utils/shadow/day'
import type { ShadowEngine } from '../utils/shadow/engine'
import { buildSpotDay, spotStateAt, type SpotDay, type SpotState } from '../utils/shadow/spotTimeline'
import { decideLoad } from '../utils/shadow/terrainText'
import { MAX_TILE_LAT } from '../utils/shadow/tiles'

export type TerrainStatus = 'off' | 'ask' | 'loading' | 'ready' | 'offline' | 'failed' | 'unavailable'

export interface TerrainMask { data: Uint8Array; size: number; extent: [number, number, number, number] }

/** The mask sharpens this long after the last change. */
const MASK_REST_DELAY_MS = 150

const isAbort = (error: unknown) => (error as { name?: string })?.name === 'AbortError'

export const useShadowTerrain = (opts: {
  wanted: Ref<boolean>
  lat: Ref<number>
  lng: Ref<number>
  height: Ref<number>
  day: Ref<ShadowDay>
  instant: Ref<number>
  dragging: Ref<boolean>
}) => {
  const { wanted, lat, lng, height, day, instant, dragging } = opts
  const sunCalc = useSun()

  const status = ref<TerrainStatus>('off')
  const missingBytes = ref(0)
  const progress = ref({ loaded: 0, total: 0 })
  const spotDay = shallowRef<SpotDay | null>(null)
  const state = ref<SpotState | null>(null)
  const mask = shallowRef<TerrainMask | null>(null)
  const attribution = ref<string[]>([])
  const engine: ShallowRef<ShadowEngine | null> = shallowRef(null)

  let profile: Float32Array | null = null
  let controller: AbortController | null = null
  let restTimer: ReturnType<typeof setTimeout> | null = null
  let disposed = false

  const spotKey = () => `${lat.value},${lng.value}`

  const clearSpot = () => {
    profile = null
    spotDay.value = null
    state.value = null
    mask.value = null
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

  const updateState = () => {
    if (!profile) { state.value = null; return }
    state.value = spotStateAt(sunCalc.getSunPosition(new Date(instant.value), lat.value, lng.value), profile)
  }

  const rebuildDay = () => {
    spotDay.value = profile ? buildSpotDay(day.value.spanStart, day.value.spanEnd, lat.value, lng.value, profile) : null
  }

  const askMask = async (size: number) => {
    const e = engine.value
    if (!e || status.value !== 'ready') return
    const key = spotKey()
    const sun = sunCalc.getSunPosition(new Date(instant.value), lat.value, lng.value)
    const data = await e.mask({ ring: 'near', sunAzimuth: sun.azimuth, sunAltitude: sun.altitude, size, height: height.value })
    if (data === undefined || key !== spotKey() || status.value !== 'ready') return
    mask.value = data ? { data, size, extent: e.extent('near') } : null
  }

  const scheduleMask = () => {
    if (status.value !== 'ready') return
    if (restTimer) clearTimeout(restTimer)
    if (dragging.value) askMask(MASK_SIZE_DRAG).catch(() => {})
    restTimer = setTimeout(() => {
      restTimer = null
      if (!dragging.value) askMask(MASK_SIZE_REST).catch(() => {})
    }, MASK_REST_DELAY_MS)
  }

  const refreshHorizon = async () => {
    const e = engine.value
    if (!e || status.value !== 'ready') return
    const key = spotKey()
    const p = await e.horizon({ lat: lat.value, lng: lng.value, height: height.value })
    if (!p || key !== spotKey() || status.value !== 'ready') return
    profile = p
    rebuildDay()
    updateState()
    scheduleMask()
  }

  // --- loading ---------------------------------------------------------------

  const load = async () => {
    abortLoad()
    const key = spotKey()
    const ctrl = new AbortController()
    controller = ctrl
    status.value = 'loading'
    progress.value = { loaded: 0, total: missingBytes.value }
    try {
      const { loadDem } = await import('../utils/shadow/demLoader')
      const result = await loadDem(lat.value, lng.value, {
        signal: ctrl.signal,
        onProgress: (loaded, total) => {
          if (key === spotKey()) progress.value = { loaded, total }
        }
      })
      if (ctrl.signal.aborted || key !== spotKey() || disposed) return
      const e = await getEngine()
      await e.setGrids(result.near, result.far)
      if (ctrl.signal.aborted || key !== spotKey() || disposed) return
      controller = null
      status.value = 'ready'
      attribution.value = [result.source.attribution]
      await refreshHorizon()
    } catch (error) {
      if (isAbort(error) || ctrl.signal.aborted || key !== spotKey() || disposed) return
      controller = null
      status.value = navigator.onLine === false ? 'offline' : 'failed'
    }
  }

  /** Wanted, or a new spot while wanted: decide what to do (spec 8.2). */
  const evaluate = async () => {
    abortLoad()
    clearSpot()
    if (!wanted.value) { status.value = 'off'; return }
    // The server has no network state and no caches: decide in the browser.
    if (!import.meta.client) return
    const key = spotKey()
    let bytes = 0
    if (Math.abs(lat.value) <= MAX_TILE_LAT) {
      const { missingTiles } = await import('../utils/shadow/demLoader')
      const plan = planDem(lat.value, lng.value, DEM_SOURCES[0]!)
      bytes = estimateBytes(plan, await missingTiles(plan))
      if (key !== spotKey() || !wanted.value || disposed) return
    }
    missingBytes.value = bytes
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
    const decision = decideLoad({ lat: lat.value, bytes, saveData: connection?.saveData === true, online: navigator.onLine !== false })
    if (decision === 'load') load()
    else status.value = decision
  }

  watch([wanted, lat, lng], () => { evaluate() }, { immediate: true })
  watch(height, () => { refreshHorizon().catch(() => {}) })
  watch(() => [day.value.spanStart, day.value.spanEnd], () => {
    rebuildDay()
    updateState()
  })
  watch(instant, () => {
    updateState()
    scheduleMask()
  })
  watch(dragging, scheduleMask)

  onBeforeUnmount(() => {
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
    attribution,
    engine,
    confirm: () => { load() },
    decline: () => { abortLoad(); status.value = 'off' },
    retry: () => { load() },
    cancel: () => { abortLoad(); status.value = 'off' }
  }
}
