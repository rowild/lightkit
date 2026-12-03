<template>
  <!-- The solar page's grid: on a phone the bar, the map and the reading stack
       in that order and fill the screen; from lg the map takes 7 columns on the
       left and the bar and the reading stack in 5 on the right. -->
  <main class="flex flex-col gap-3 sm:gap-4 lg:grid lg:grid-cols-12 lg:gap-6 items-stretch grow min-h-0 h-0">

    <div class="contents lg:order-2 lg:col-span-5 lg:flex lg:flex-col lg:h-full lg:min-h-0 lg:overflow-y-auto lg:pr-2 lg:pb-1 lg:gap-4">
      <div class="order-1 shrink-0 animate-panel">
        <ClientOnly>
          <ShadowBar
            :day="day"
            :instant="instant"
            :live="live"
            :shade="shadeBands(terrain.spotDay.value)"
            @update:instant="onPick"
            @dragging="onDragging"
            @now="goLive"
          />
        </ClientOnly>
      </div>

      <div class="order-3 shrink-0 animate-panel">
        <ClientOnly>
          <ShadowReading
            :sun="sun"
            :shadow="shadow"
            :height="heightValue"
            :level="levelValue"
            :terrain-status="terrain.status.value"
            :spot-state="terrain.state.value"
            :spot-day="terrain.spotDay.value"
            :instant="instant"
            :progress="terrain.progress.value"
            @update:height="setHeight"
            @update:level="setLevel"
            @open-about="aboutOpen = true"
            @retry="terrain.retry"
            @cancel="onCancelLoad"
          />
        </ClientOnly>
      </div>
    </div>

    <div class="order-2 lg:order-1 lg:col-span-7 flex flex-col grow min-h-0 lg:h-full animate-panel">
      <ClientOnly>
        <LocationPicker
          v-model:dateStr="dateStr"
          :lat="lat"
          :lng="lng"
          :isDark="isDark"
          :apiKey="null"
          :weather="false"
          :extra-attribution="terrain.attribution.value"
          @update:location="setLocation"
          @ready="onMapReady"
        />
      </ClientOnly>
    </div>

    <ShadowLoadDialog
      :open="terrain.status.value === 'ask'"
      :bytes="terrain.missingBytes.value"
      @confirm="terrain.confirm"
      @decline="onDeclineLoad"
    />

    <InfoModal v-model:open="aboutOpen" title="About the Shadow Planner">
      <AboutShadow />
    </InfoModal>
  </main>
</template>

<script setup lang="ts">
/**
 * The Shadow Planner: Flat and Mountains.
 *
 * One instant on one day at one spot. The sun's position comes from useSun, as
 * everywhere in LightKit; the shadow on flat ground is plain math in
 * app/utils/shadow/. The map only draws the result.
 */
import { computed, onBeforeUnmount, onMounted, ref, watch, watchEffect } from 'vue'
import ShadowBar from '../components/shadow/ShadowBar.vue'
import ShadowReading from '../components/shadow/ShadowReading.vue'
import AboutShadow from '../components/shadow/AboutShadow.vue'
import ShadowLoadDialog from '../components/shadow/ShadowLoadDialog.vue'
import { useShadowTerrain } from '../composables/useShadowTerrain'
import { shadeBands } from '../utils/shadow/terrainText'
import InfoModal from '../components/InfoModal.vue'
import LocationPicker from '../components/LocationPicker.vue'
import { useTheme } from '../composables/useTheme'
import { useSun } from '../composables/useSun'
import { useNow } from '../composables/useNow'
import { usePersistedRef } from '../composables/usePersistedRef'
import { useLaunchSite } from '../composables/useLaunchSite'
import { useFollowedDate } from '../composables/useFollowedDate'
import { HEIGHT_DEFAULT_M } from '../utils/shadow/constants'
import { clampHeight, clampLevel, flatShadow, type ShadowLevel } from '../utils/shadow/flat'
import { buildShadowDay, dayContaining, defaultInstant, followSpot, isToday } from '../utils/shadow/day'
import { toLocalDateString } from '../utils/localDate'
import type { ShadowMapLayers } from '../utils/shadow/mapLayers'

definePageMeta({ fitViewport: true })
useHead({ title: 'Shadow Planner // LightKit' })

const { isDark } = useTheme()
const { dateStr, selectedDate } = useFollowedDate()
const { lat, lng, setLocation } = useLaunchSite()
const sunCalc = useSun()
const now = useNow()

// Stored values are clamped on every read: localStorage is user-writable.
const height = usePersistedRef<unknown>('shadow-height', HEIGHT_DEFAULT_M)
const level = usePersistedRef<unknown>('shadow-level', 'flat')
const heightValue = computed(() => clampHeight(height.value))
const levelValue = computed(() => clampLevel(level.value))
const setHeight = (value: number) => { height.value = clampHeight(value) }
const setLevel = (value: ShadowLevel) => { level.value = clampLevel(value) }

// The chosen moment. On today it follows the clock until the user takes the
// needle; "Now" gives it back to the clock.
const startInstant = (t: Date) => isToday(selectedDate.value, t)
  ? t.getTime()
  : defaultInstant(buildShadowDay(selectedDate.value, lat.value, lng.value), selectedDate.value, lat.value, lng.value, t)
const instant = ref(startInstant(new Date()))
const live = ref(isToday(selectedDate.value, new Date()))

// The bar shows the day whose span holds the instant. The span runs nadir to
// nadir, so shortly after midnight "now" still belongs to yesterday's span.
const day = computed(() => dayContaining(selectedDate.value, lat.value, lng.value, instant.value))

// Only a new date resets the moment (spec 6).
const reset = () => {
  const t = new Date()
  live.value = isToday(selectedDate.value, t)
  instant.value = startInstant(t)
}
watch(dateStr, reset)
onMounted(reset)

// A new spot keeps the chosen time, or the clock when live.
watch([lat, lng], () => {
  instant.value = followSpot(day.value, instant.value, live.value, new Date())
})

watch(now, (t) => {
  if (live.value) instant.value = t.getTime()
})

const onPick = (t: number) => {
  live.value = false
  instant.value = t
}
const dragging = ref(false)
const onDragging = (on: boolean) => {
  dragging.value = on
  if (on) live.value = false
}
// "Now" on another date goes back to today; the date watch then resets.
const goLive = () => {
  const t = new Date()
  const today = toLocalDateString(t)
  if (dateStr.value !== today) { dateStr.value = today; return }
  live.value = true
  instant.value = t.getTime()
}

// Mountains (spec 8.2). A remembered 'terrain' follows the same rules as a
// tap: it may open the dialog, it never downloads above the limit by itself.
const terrain = useShadowTerrain({
  wanted: computed(() => levelValue.value === 'terrain'),
  lat,
  lng,
  height: heightValue,
  day,
  instant,
  dragging
})
const onDeclineLoad = () => {
  terrain.decline()
  setLevel('flat')
}
const onCancelLoad = () => {
  terrain.cancel()
  setLevel('flat')
}
const terrainReady = computed(() => levelValue.value === 'terrain' && terrain.status.value === 'ready')

const sun = computed(() => sunCalc.getSunPosition(new Date(instant.value), lat.value, lng.value))
const shadow = computed(() => flatShadow(heightValue.value, sun.value))

const azimuthAt = (time: Date | undefined) =>
  time && !isNaN(time.getTime()) ? sunCalc.getSunPosition(time, lat.value, lng.value).azimuth : null
const times = computed(() => sunCalc.getSolarTimes(new Date((day.value.spanStart + day.value.spanEnd) / 2), lat.value, lng.value))

const aboutOpen = ref(false)

// The map's own layers, once the map exists.
let layers: ShadowMapLayers | null = null
let disposed = false
const onMapReady = async (map: any) => {
  const { createShadowMapLayers } = await import('../utils/shadow/mapLayers')
  const created = await createShadowMapLayers(map)
  if (disposed) { created.dispose(); return }
  layers = created
  drawFlat()
  drawMask()
}
// In Mountains the mask answers for the ground: the flat arrow and the
// sunrise and sunset lines go; the sun line stays.
const flatDrawing = computed(() => ({
  spot: { lat: lat.value, lng: lng.value },
  sunAzimuth: sun.value.azimuth,
  shadow: terrainReady.value ? { ...shadow.value, length: 0 } : shadow.value,
  sunriseAzimuth: terrainReady.value ? null : azimuthAt(times.value.sunrise),
  sunsetAzimuth: terrainReady.value ? null : azimuthAt(times.value.sunset)
}))
// Read the drawing before the guard, so the effect tracks it from the start.
const drawFlat = () => {
  const drawing = flatDrawing.value
  layers?.setFlat(drawing)
}
watchEffect(drawFlat)

/** Shade is a dark veil, sun is clear (spec 5). */
const MASK_SHADE_RGBA = [8, 16, 32, 128] as const
const drawMask = () => {
  const m = terrainReady.value ? terrain.mask.value : null
  if (!layers) return
  if (!m) { layers.setMask(null); return }
  const canvas = document.createElement('canvas')
  canvas.width = m.size
  canvas.height = m.size
  const ctx = canvas.getContext('2d')!
  const image = ctx.createImageData(m.size, m.size)
  for (let k = 0; k < m.data.length; k++) {
    if (m.data[k] !== 255) continue
    image.data.set(MASK_SHADE_RGBA, k * 4)
  }
  ctx.putImageData(image, 0, 0)
  layers.setMask({ canvas, extent: m.extent })
}
watchEffect(drawMask)
onBeforeUnmount(() => {
  disposed = true
  layers?.dispose()
  layers = null
})
</script>
