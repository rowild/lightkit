<template>
  <ClientOnly>
    <Teleport to="body">
      <Transition
        enter-active-class="transition duration-300 ease-out"
        enter-from-class="opacity-0"
        leave-active-class="transition duration-200 ease-in"
        leave-to-class="opacity-0"
        @after-leave="stop"
      >
        <!-- Always dark, as the sky view. h-svh, not inset-0: a fixed box
             measures the LARGE viewport on a phone (see InfoModal). -->
        <div
          v-if="open"
          ref="rootEl"
          data-theme="dark"
          role="dialog"
          aria-modal="true"
          aria-label="3D view"
          tabindex="-1"
          class="fixed inset-x-0 top-0 h-svh z-5500 flex flex-col text-ink outline-none bg-[#05080a]"
        >
          <div
            class="absolute inset-0 transition-opacity duration-500"
            :class="status === 'ready' ? 'opacity-100' : 'opacity-0'"
          >
            <!-- A new canvas for each build: a disposed scene gives its context
                 up (forceContextLoss), and a lost context cannot draw again. -->
            <canvas :key="canvasKey" ref="canvasEl" class="block w-full h-full touch-none" aria-hidden="true"></canvas>
          </div>

          <div v-if="status !== 'ready'" class="absolute inset-0 grid place-items-center pointer-events-none" aria-live="polite">
            <p class="max-w-xs px-6 text-center t-body-sm text-ink-muted">{{ waitText }}</p>
          </div>

          <!-- Close in the far corner, the ⓘ beside it (spec 5). On glass: a
               day sky behind them is bright, and faint ink would vanish. -->
          <div class="relative z-20 flex items-center justify-end gap-2 px-3 sm:px-5 pt-[max(0.75rem,env(safe-area-inset-top))]">
            <div class="glass-panel rounded-full flex items-center shrink-0">
              <button
                type="button"
                aria-label="About the 3D view"
                v-tooltip="'About the 3D view'"
                class="tap w-10 h-10 grid place-items-center rounded-full text-ink-faint hover:text-ink transition-colors cursor-pointer"
                @click="aboutOpen = true"
              >
                <Info :size="20" :stroke-width="1.75" />
              </button>
              <button
                ref="closeEl"
                type="button"
                aria-label="Close the 3D view"
                v-tooltip="'Close the 3D view'"
                class="tap w-10 h-10 grid place-items-center rounded-full text-ink-faint hover:text-ink transition-colors cursor-pointer"
                data-stage-close
                @click="close"
              >
                <X :size="20" :stroke-width="1.75" />
              </button>
            </div>
          </div>

          <div class="grow"></div>

          <!-- The same day bar and moment as the page; the state at the spot. -->
          <div class="relative z-10 flex flex-col gap-2 px-3 sm:px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] w-full max-w-2xl mx-auto">
            <div class="glass-panel rounded-xl px-3 py-2 flex items-center justify-between gap-3">
              <!-- Only the state is live: the clock changes every minute and
                   would be read out every minute. -->
              <p class="t-body-sm text-ink" data-stage-line>
                <span class="t-num">{{ timeText }}</span>
                <span aria-live="polite"><template v-if="lineText"> · {{ lineText }}</template></span>
              </p>
              <button
                v-if="!live"
                type="button"
                class="relative -my-1.5 inline-flex items-center h-6 px-2 rounded-lg border border-brand-glow/40 bg-brand-glow/10 hover:bg-brand-glow/20 t-label-xs !text-brand-glow transition-colors cursor-pointer before:absolute before:content-[''] before:inset-x-0 before:-top-2.5 before:-bottom-1"
                @click="emit('now')"
              >
                Now
              </button>
            </div>
            <ShadowBar
              compact
              :day="day"
              :instant="instant"
              :live="live"
              :shade="shadeBands(spotDay)"
              @update:instant="(t: number) => emit('update:instant', t)"
              @dragging="(on: boolean) => emit('dragging', on)"
              @now="emit('now')"
            />
            <p class="text-center text-[10px] leading-tight text-ink-faint">{{ creditLine }}</p>
          </div>

          <InfoModal v-model:open="aboutOpen" title="About the 3D view">
            <div class="flex flex-col gap-3 t-body">
              <p>
                The ground round your spot in 3D. The dark parts are the calculated shadow: the same
                one as on the map, from the same height data. The 3D view draws it; it does not
                decide it.
              </p>
              <p>Drag to turn the view. Pinch or scroll to come closer. The ring marks your spot.</p>
              <p>The pictures are from one cloud-free summer (2017). Snow, leaves and new buildings can differ.</p>
              <p class="t-body-sm text-ink-faint">{{ IMAGERY.attribution }}. {{ attribution.join('. ') }}</p>
            </div>
          </InfoModal>
        </div>
      </Transition>
    </Teleport>
  </ClientOnly>
</template>

<script setup lang="ts">
/**
 * The 3D stage (spec 5, 9): a full-screen dialog like the sky view. It shows
 * the terrain, its satellite picture and the calculated shadow. The scene is
 * utils/shadow/scene3d.ts, reached only through import() when the stage
 * opens, so three.js stays out of the page's first download.
 */
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { Info, X } from '@lucide/vue'
import ShadowBar from './ShadowBar.vue'
import InfoModal from '../InfoModal.vue'
import { useSun } from '../../composables/useSun'
import type { TerrainMask, TerrainStatus } from '../../composables/useShadowTerrain'
import { NEAR_HALF_KM } from '../../utils/shadow/constants'
import type { ShadowDay } from '../../utils/shadow/day'
import { formatMegabytes } from '../../utils/shadow/demSources'
import type { ShadowEngine } from '../../utils/shadow/engine'
import { IMAGERY } from '../../utils/shadow/imagery'
import type { ShadowScene } from '../../utils/shadow/scene3d'
import type { SpotDay, SpotState } from '../../utils/shadow/spotTimeline'
import { shadeBands, stageLine, sunMovedFor3d } from '../../utils/shadow/terrainText'

const props = defineProps<{
  open: boolean
  lat: number
  lng: number
  height: number
  day: ShadowDay
  instant: number
  live: boolean
  spotState: SpotState | null
  spotDay: SpotDay | null
  engine: ShadowEngine | null
  mask: TerrainMask | null
  farMask: TerrainMask | null
  terrainStatus: TerrainStatus
  progress: { loaded: number; total: number }
  attribution: string[]
}>()
const emit = defineEmits<{
  (e: 'update:open', value: boolean): void
  (e: 'update:instant', value: number): void
  (e: 'dragging', value: boolean): void
  (e: 'now'): void
}>()

/** Quads per edge (spec 9: 385 or 513 vertices near, 257 far). */
const SEGMENTS = { nearCoarse: 384, near: 512, far: 256 } as const
const NEAR_SKIRT_M = 200
/** The far ring's hole leaves half a kilometre under the near ring, so no gap shows. */
const FAR_HOLE_KM = NEAR_HALF_KM - 0.5

const rootEl = ref<HTMLElement | null>(null)
const canvasEl = ref<HTMLCanvasElement | null>(null)
const closeEl = ref<HTMLButtonElement | null>(null)
const aboutOpen = ref(false)
const canvasKey = ref(0)

type Status = 'loading' | 'ready' | 'no-webgl'
const status = ref<Status>('loading')

const sunCalc = useSun()
const clock = (t: number) => new Date(t).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false })
const timeText = computed(() => clock(props.instant))
const lineText = computed(() => props.spotState ? stageLine(props.spotState, props.spotDay, props.instant, clock) : '')

const waitText = computed(() => {
  if (status.value === 'no-webgl') return 'The 3D view is not available on this device.'
  switch (props.terrainStatus) {
    case 'loading': return `Loading mountains · ${(props.progress.loaded / 1_000_000).toFixed(1)} of ${formatMegabytes(props.progress.total)}`
    case 'offline': return 'Mountains needs internet the first time for a place.'
    case 'failed': return 'The height data did not load. Try again.'
    case 'unavailable': return 'No height data this close to the pole.'
    default: return 'Building the 3D view…'
  }
})

const creditLine = 'Imagery © EOX (Sentinel-2 cloudless 2017) · Terrain © Mapterhorn, Mapzen'

let scene: ShadowScene | null = null
/** The sun the scene shows; a live clock tick that moves it by less draws nothing. */
let shownSun: { azimuth: number; altitude: number } | null = null
/** The spot the scene is built for. */
const spotKey = () => `${props.lat},${props.lng}`
let session = 0
let building = false
let controller: AbortController | null = null
let resizeObserver: ResizeObserver | null = null

const close = () => emit('update:open', false)

const stop = () => {
  session++
  building = false
  controller?.abort()
  controller = null
  resizeObserver?.disconnect()
  resizeObserver = null
  scene?.dispose()
  scene = null
  shownSun = null
}

const sunAt = (t: number) => sunCalc.getSunPosition(new Date(t), props.lat, props.lng)

const failed = (error: unknown) => {
  console.error('[ShadowStage] The 3D view is not available', error)
  stop()
  status.value = 'no-webgl'
}

/** Meshes from the worker, imagery from the cache or the network, then the scene. */
const build = async () => {
  const engine = props.engine
  if (!props.open || building || scene || status.value === 'no-webgl' || !engine || props.terrainStatus !== 'ready') return
  building = true
  const id = ++session
  const ctrl = new AbortController()
  controller = ctrl
  status.value = 'loading'
  try {
    const [sceneModule, imagery] = await Promise.all([
      import('../../utils/shadow/scene3d'),
      import('../../utils/shadow/imagery')
    ])
    const builtFor = spotKey()
    const coarse = window.matchMedia('(pointer: coarse)').matches
    const centre = { lat: props.lat, lng: props.lng }
    const plan = imagery.planImagery(props.lat, props.lng)
    const urls = imagery.imageryUrls(plan)
    const [nearMesh, farMesh, nearTiles, farTiles] = await Promise.all([
      engine.mesh({ ring: 'near', centre, segments: coarse ? SEGMENTS.nearCoarse : SEGMENTS.near, skirtMetres: NEAR_SKIRT_M, holeHalfKm: 0 }),
      engine.mesh({ ring: 'far', centre, segments: SEGMENTS.far, skirtMetres: 0, holeHalfKm: FAR_HOLE_KM }),
      imagery.loadImageryRing(urls.near, ctrl.signal),
      imagery.loadImageryRing(urls.far, ctrl.signal)
    ])
    if (id !== session || !canvasEl.value || builtFor !== spotKey()) return
    // New grids arrived meanwhile: the next "ready" builds again.
    if (!nearMesh || !farMesh) { building = false; return }
    try {
      scene = sceneModule.createShadowScene({ canvas: canvasEl.value, coarsePointer: coarse, onError: failed })
    } catch (error) {
      failed(error)
      return
    }
    const ring = (mesh: typeof nearMesh, tilePlan: typeof plan.near, tiles: (ImageBitmap | null)[], which: 'near' | 'far') => ({
      mesh,
      imagery: imagery.drawMosaic(tilePlan, tiles, IMAGERY.tileSize),
      uv: imagery.uvTransform(engine.extent(which), imagery.planExtent(tilePlan, IMAGERY.tileSize))
    })
    scene.setTerrain(ring(nearMesh, plan.near, nearTiles, 'near'), ring(farMesh, plan.far, farTiles, 'far'))
    scene.setSpotHeight(props.height)
    showSun(props.instant)
    scene.setMask('near', props.mask)
    scene.setMask('far', props.farMask)
    resizeObserver = new ResizeObserver(() => scene?.resize())
    resizeObserver.observe(canvasEl.value)
    building = false
    status.value = 'ready'
  } catch (error) {
    building = false
    if (id !== session || ctrl.signal.aborted) return
    failed(error)
  }
}

watch(() => [props.open, props.terrainStatus, props.engine] as const, () => { build() })
const showSun = (t: number) => {
  if (!scene) return
  const sun = sunAt(t)
  if (!sunMovedFor3d(shownSun, sun)) return
  shownSun = sun
  scene.setSun(sun)
}
watch(() => props.instant, showSun)
// A new spot while open (a late first location, for example): the old
// terrain goes, and the stage builds again once the new place is ready.
watch(spotKey, async () => {
  if (!props.open) return
  stop()
  status.value = 'loading'
  canvasKey.value++
  await nextTick()
  build()
})
watch(() => props.mask, (m) => scene?.setMask('near', m))
watch(() => props.farMask, (m) => scene?.setMask('far', m))
watch(() => props.height, (h) => scene?.setSpotHeight(h))

/** Escape closes the stage, unless a dialog opened on top of it has the focus. */
const onKeydown = (event: KeyboardEvent) => {
  if (event.key !== 'Escape' || !props.open || aboutOpen.value) return
  const target = event.target as Node | null
  if (target && target !== document.body && !rootEl.value?.contains(target)) return
  close()
}

let returnFocusTo: HTMLElement | null = null
watch(() => props.open, async (isOpen) => {
  if (!isOpen) {
    // Opened through "Load the 3D view?": that dialog's button is gone, so
    // the focus goes back to the door it came from.
    const back = returnFocusTo?.isConnected ? returnFocusTo : document.querySelector<HTMLElement>('[data-open-3d]')
    back?.focus()
    returnFocusTo = null
    return
  }
  returnFocusTo = document.activeElement instanceof HTMLElement ? document.activeElement : null
  aboutOpen.value = false
  status.value = 'loading'
  await nextTick()
  closeEl.value?.focus()
  build()
})

onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
  stop()
})
</script>
