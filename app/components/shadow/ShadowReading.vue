<template>
  <div class="glass-panel p-3 sm:p-4 lg:p-6 rounded-2xl shadow-sm flex flex-col gap-2.5 sm:gap-3">

    <!-- Heading row: the step switch, the door to the 3D view and the ⓘ. -->
    <div class="flex items-center justify-between gap-3">
      <div role="radiogroup" aria-label="Shadow step" class="inline-flex items-stretch h-7 gap-0.5 p-0.5 rounded-xl border border-brand-petrol-800/15 dark:border-brand-green-800/40 bg-brand-petrol-800/5 dark:bg-brand-green-800/30">
        <button
          v-for="step in steps"
          :key="step.id"
          type="button"
          role="radio"
          :aria-checked="level === step.id"
          :aria-disabled="!step.ready"
          v-tooltip="step.ready ? undefined : step.hint"
          class="px-2.5 rounded-lg t-label-xs transition-colors"
          :class="level === step.id
            ? 'bg-brand-petrol-800 !text-white dark:bg-brand-glow dark:!text-brand-petrol-950'
            : step.ready ? 'hover:text-ink cursor-pointer' : 'opacity-45 cursor-not-allowed'"
          @click="step.ready && emit('update:level', step.id)"
        >
          {{ step.label }}
        </button>
      </div>
      <!-- A door, like "Sky view": named, not a bare icon. Always enabled;
           the page decides whether to ask before it loads (spec 5). -->
      <button
        type="button"
        aria-haspopup="dialog"
        class="relative mr-auto inline-flex items-center gap-1.5 h-6 px-2 rounded-lg border border-brand-petrol-800/30 dark:border-brand-glow/40 bg-brand-petrol-800/8 dark:bg-brand-glow/10 hover:bg-brand-petrol-800/16 dark:hover:bg-brand-glow/20 t-label-xs !text-brand-petrol-800 dark:!text-brand-glow transition-colors cursor-pointer before:absolute before:content-[''] before:inset-x-0 before:-top-2.5 before:-bottom-1"
        data-open-3d
        @click="emit('open-3d')"
      >
        <Box :size="13" :stroke-width="1.75" class="shrink-0" />
        3D view
      </button>
      <button
        type="button"
        class="tap-sm -m-1 p-1 grid place-items-center justify-end rounded-full text-ink-faint hover:text-ink transition-colors cursor-pointer shrink-0"
        aria-label="About the Shadow Planner"
        v-tooltip="'What the Shadow Planner knows and does not know'"
        @click="emit('open-about')"
      >
        <Info :size="15" :stroke-width="1.75" />
      </button>
    </div>

    <!-- Mountains: the state at the spot, its sun hours and the next change
         (spec 5), or what stands in the way (spec 8.3). -->
    <div v-if="level === 'terrain' && terrainStatus !== 'off'" class="flex flex-col gap-1" aria-live="polite">
      <template v-if="terrainStatus === 'ready' && spotState && spotDay">
        <p class="t-title text-ink" data-spot-state>{{ spotStateText(spotState) }}</p>
        <p v-if="spotDay.firstSun !== null && spotDay.lastSun !== null" class="t-body-sm text-ink">
          Sun here <span class="t-num">{{ clock(spotDay.firstSun) }}</span> to <span class="t-num">{{ clock(spotDay.lastSun) }}</span>
          · <span class="t-num">{{ durationText(spotDay.sunMinutes) }}</span>
        </p>
        <p v-else class="t-body-sm text-ink">No direct sun here today</p>
        <p v-if="changeText" class="t-body-sm text-ink-faint">{{ changeText }}</p>
      </template>
      <div v-else-if="terrainStatus === 'loading'" class="flex items-center justify-between gap-3">
        <p class="t-body-sm text-ink">
          Loading mountains · <span class="t-num">{{ mb(progress?.loaded ?? 0) }}</span> of <span class="t-num">{{ formatMegabytes(progress?.total ?? 0) }}</span>
        </p>
        <button type="button" class="tap-sm px-2 rounded-lg border border-brand-petrol-800/25 dark:border-brand-green-800/40 t-label-xs cursor-pointer" @click="emit('cancel')">Cancel</button>
      </div>
      <p v-else-if="terrainStatus === 'ready' || terrainStatus === 'checking'" class="t-body-sm text-ink-faint">Reading the mountains …</p>
      <p v-else-if="terrainStatus === 'ask'" class="t-body-sm text-ink-faint">Mountains waits for your answer.</p>
      <p v-else-if="terrainStatus === 'offline'" class="t-body-sm text-ink">Mountains needs internet the first time for a place.</p>
      <div v-else-if="terrainStatus === 'failed'" class="flex items-center justify-between gap-3">
        <p class="t-body-sm text-ink">The height data did not load. Try again.</p>
        <button type="button" class="tap-sm px-2 rounded-lg border border-brand-petrol-800/25 dark:border-brand-green-800/40 t-label-xs cursor-pointer" @click="emit('retry')">Try again</button>
      </div>
      <p v-else-if="terrainStatus === 'unavailable'" class="t-body-sm text-ink">No height data this close to the pole.</p>
    </div>

    <!-- The flat reading: two short lines, numbers in the digit face. Hidden
         while Mountains is ready; it answers the same question better. -->
    <div v-if="!(level === 'terrain' && terrainStatus === 'ready')" class="flex flex-col gap-1" aria-live="polite">
      <template v-if="shadow.sunUp">
        <p class="t-body-sm text-ink">
          Sun <span class="t-num">{{ degreesText(sun.azimuth) }}°</span> {{ compassPoint(sun.azimuth) }}
          · <span class="t-num">{{ altitudeText(sun.altitude) }}°</span> up
        </p>
        <p class="t-body-sm text-ink">
          <template v-if="shadow.capped">Shadow over <span class="t-num">2 km</span></template>
          <template v-else-if="shadow.length === 0">No shadow from the ground itself</template>
          <template v-else>Shadow <span class="t-num">{{ lengthText(shadow.length) }}</span></template>
          <template v-if="shadow.length > 0">
            toward <span class="t-num">{{ degreesText(shadow.bearing) }}°</span> {{ compassPoint(shadow.bearing) }}
          </template>
        </p>
      </template>
      <p v-else class="t-body-sm text-ink">The sun is down.</p>
    </div>

    <!-- The Sky line (spec 13): the cloud forecast for the chosen hour. Off
         until asked for; hidden at night, when a cloud changes no shadow. -->
    <div v-if="skyStatus && shadow.sunUp" class="flex items-center gap-3 min-h-6" data-sky aria-live="polite">
      <span class="t-label-xs shrink-0">Sky</span>
      <div class="min-w-0 grow flex items-baseline flex-wrap gap-x-2">
        <button
          v-if="skyStatus === 'off'"
          ref="skyShowEl"
          type="button"
          class="t-body-sm !text-brand-petrol-800 dark:!text-brand-glow underline decoration-1 underline-offset-2 hover:decoration-2 cursor-pointer text-left"
          @click="skyTo(true)"
        >Show the cloud forecast</button>
        <p v-else-if="skyStatus === 'loading'" class="t-body-sm text-ink-faint">Loading the forecast…</p>
        <template v-else-if="skyStatus === 'ready'">
          <p class="t-body-sm text-ink" data-sky-text>{{ skyText }}</p>
          <!-- The source, named as plain text (2026-12-04): the map's credit
               dialog has the link, and a link here only led away. -->
          <span v-if="skySource" class="t-label-xs !text-ink-faint" data-sky-source>{{ skySource === 'openweather' ? 'OpenWeather' : 'Open-Meteo' }}</span>
        </template>
        <p v-else-if="skyStatus === 'none'" class="t-body-sm text-ink">No forecast for this time</p>
        <template v-else-if="skyStatus === 'error'">
          <p class="t-body-sm text-ink">No forecast (no connection)</p>
          <button
            type="button"
            class="t-body-sm !text-brand-petrol-800 dark:!text-brand-glow underline decoration-1 underline-offset-2 hover:decoration-2 cursor-pointer"
            @click="skyRetry"
          >Retry</button>
        </template>
      </div>
      <button
        v-if="skyStatus !== 'off'"
        ref="skyHideEl"
        type="button"
        class="sky-hide tap-sm -my-1 size-6 shrink-0 grid place-items-center rounded-full text-ink-faint hover:text-ink transition-colors cursor-pointer"
        aria-label="Hide the cloud forecast"
        v-tooltip="'Hide the cloud forecast'"
        @click="skyTo(false)"
      >
        <X :size="14" :stroke-width="1.75" class="block" aria-hidden="true" />
      </button>
    </div>

    <!-- The one height of the tool (spec rule 3): a label row with the exact
         number, and three chips in one even row under it. -->
    <div class="flex flex-col gap-1.5">
      <div class="row-kv">
        <span class="t-label-xs">Subject height</span>
        <label class="inline-flex items-center gap-1 h-7 pl-2 pr-1.5 rounded-lg border border-brand-petrol-800/20 dark:border-brand-green-800/50">
          <span class="sr-only">Subject height in metres</span>
          <input
            type="number"
            inputmode="decimal"
            min="0"
            max="120"
            step="1"
            class="w-10 bg-transparent t-num-sm text-ink text-right outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            :value="height"
            @change="onHeightInput"
          />
          <span class="t-num-sm text-ink-faint" aria-hidden="true">m</span>
        </label>
      </div>
      <div class="grid grid-cols-3 gap-1.5">
        <button
          v-for="chip in chips"
          :key="chip.value"
          type="button"
          class="flex items-center justify-center gap-1 h-7 px-1 rounded-lg border transition-colors cursor-pointer"
          :class="height === chip.value
            ? 'border-brand-petrol-800 bg-brand-petrol-800 text-white dark:border-brand-glow dark:bg-brand-glow dark:text-brand-petrol-950'
            : 'border-brand-petrol-800/20 dark:border-brand-green-800/50 hover:text-ink'"
          :aria-pressed="height === chip.value"
          @click="emit('update:height', chip.value)"
        >
          <span class="t-label-xs !text-current">{{ chip.label }}</span>
          <span class="t-num-xs !text-current opacity-80">{{ chip.value }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * What the shadow is doing at the chosen moment, the height of the thing that
 * casts it, and the step of the ladder.
 */
import { Box, Info, X } from '@lucide/vue'
import { computed, nextTick, ref } from 'vue'
import { formatMegabytes } from '../../utils/shadow/demSources'
import type { SpotDay, SpotState } from '../../utils/shadow/spotTimeline'
import { durationText, nextChangeText, spotStateText } from '../../utils/shadow/terrainText'
import type { TerrainStatus } from '../../composables/useShadowTerrain'
import type { SkyStatus } from '../../composables/useShadowSky'
import type { SkySource } from '../../utils/shadow/sky'
import { altitudeText, clampHeight, compassPoint, degreesText, lengthText, type FlatShadow, type ShadowLevel } from '../../utils/shadow/flat'

const props = defineProps<{
  sun: { azimuth: number; altitude: number }
  shadow: FlatShadow
  height: number
  level: ShadowLevel
  terrainStatus?: TerrainStatus
  spotState?: SpotState | null
  spotDay?: SpotDay | null
  instant?: number
  progress?: { loaded: number; total: number }
  /** Not given: no Sky line at all. */
  skyStatus?: SkyStatus
  skyText?: string
  skySource?: SkySource | null
}>()

const emit = defineEmits<{
  (e: 'update:height', value: number): void
  (e: 'update:level', value: ShadowLevel): void
  (e: 'open-about'): void
  (e: 'open-3d'): void
  (e: 'retry'): void
  (e: 'cancel'): void
  (e: 'update:sky-enabled', value: boolean): void
  (e: 'sky-retry'): void
}>()

// The Sky row swaps its buttons: Show becomes Hide, Retry goes away. Focus
// follows to the button that now does the opposite, so a keyboard or screen
// reader user is not dropped at the top of the page.
const skyShowEl = ref<HTMLButtonElement | null>(null)
const skyHideEl = ref<HTMLButtonElement | null>(null)
const skyTo = async (on: boolean) => {
  emit('update:sky-enabled', on)
  await nextTick()
  ;(on ? skyHideEl : skyShowEl).value?.focus()
}
const skyRetry = async () => {
  emit('sky-retry')
  await nextTick()
  skyHideEl.value?.focus()
}

const clock = (t: number) => new Date(t).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false })
/** The loaded part, one decimal, so it counts up from 0.0. */
const mb = (bytes: number) => `${(bytes / 1_000_000).toFixed(1)}`
const changeText = computed(() =>
  props.spotDay && props.instant !== undefined ? nextChangeText(props.spotDay, props.instant, clock) : null
)

const steps: { id: ShadowLevel; label: string; ready: boolean; hint: string }[] = [
  { id: 'flat', label: 'Flat', ready: true, hint: '' },
  { id: 'terrain', label: 'Mountains', ready: true, hint: '' }
]

// No Drone chip (Robert, 2026-12-04): a drone films the ground, so whether the
// drone itself is in sun says nothing a pilot needs. The field still takes up
// to 120 m, for a tower or a building.
const chips = [
  { label: 'Ground', value: 0 },
  { label: 'Person', value: 2 },
  { label: 'Tree', value: 15 }
]

const onHeightInput = (event: Event) => {
  const input = event.target as HTMLInputElement
  const value = clampHeight(input.value === '' ? NaN : Number(input.value))
  input.value = String(value)
  emit('update:height', value)
}
</script>
