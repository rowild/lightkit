<template>
  <div class="glass-panel p-3 sm:p-4 lg:p-6 rounded-2xl shadow-sm flex flex-col gap-2.5 sm:gap-3">

    <!-- Heading row: the step switch and the ⓘ. The switch is a radio group;
         Mountains waits for Phase 2 and says so on a long press or hover. -->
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

    <!-- The reading: two short lines, numbers in the digit face. -->
    <div class="flex flex-col gap-1" aria-live="polite">
      <template v-if="shadow.sunUp">
        <p class="t-body-sm text-ink">
          Sun <span class="t-num">{{ round(sun.azimuth) }}°</span> {{ compassPoint(sun.azimuth) }}
          · <span class="t-num">{{ round(sun.altitude) }}°</span> up
        </p>
        <p class="t-body-sm text-ink">
          <template v-if="shadow.capped">Shadow over <span class="t-num">2 km</span></template>
          <template v-else-if="shadow.length === 0">No shadow from the ground itself</template>
          <template v-else>Shadow <span class="t-num">{{ lengthText }}</span></template>
          <template v-if="shadow.length > 0">
            toward <span class="t-num">{{ round(shadow.bearing) }}°</span> {{ compassPoint(shadow.bearing) }}
          </template>
        </p>
      </template>
      <p v-else class="t-body-sm text-ink">The sun is down.</p>
    </div>

    <!-- The one height of the tool (spec rule 3): a label row with the exact
         number, and four chips in one even row under it. -->
    <div class="flex flex-col gap-1.5">
      <div class="row-kv">
        <span class="t-label-xs">Height</span>
        <label class="inline-flex items-center gap-1 h-7 pl-2 pr-1.5 rounded-lg border border-brand-petrol-800/20 dark:border-brand-green-800/50">
          <span class="sr-only">Height in metres</span>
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
          <span class="t-num-sm text-ink-faint">m</span>
        </label>
      </div>
      <div class="grid grid-cols-4 gap-1.5">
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
import { computed } from 'vue'
import { Info } from '@lucide/vue'
import { clampHeight, compassPoint, type FlatShadow, type ShadowLevel } from '../../utils/shadow/flat'

const props = defineProps<{
  sun: { azimuth: number; altitude: number }
  shadow: FlatShadow
  height: number
  level: ShadowLevel
}>()

const emit = defineEmits<{
  (e: 'update:height', value: number): void
  (e: 'update:level', value: ShadowLevel): void
  (e: 'open-about'): void
}>()

const steps: { id: ShadowLevel; label: string; ready: boolean; hint: string }[] = [
  { id: 'flat', label: 'Flat', ready: true, hint: '' },
  { id: 'terrain', label: 'Mountains', ready: false, hint: 'Mountains comes next' }
]

const chips = [
  { label: 'Ground', value: 0 },
  { label: 'Person', value: 2 },
  { label: 'Tree', value: 15 },
  { label: 'Drone', value: 120 }
]

const round = (n: number) => Math.round(n)

const lengthText = computed(() => {
  const m = props.shadow.length
  if (m < 10) return `${m.toFixed(1)} m`
  if (m < 1000) return `${Math.round(m)} m`
  return `${(m / 1000).toFixed(1)} km`
})

const onHeightInput = (event: Event) => {
  const input = event.target as HTMLInputElement
  const value = clampHeight(input.value === '' ? NaN : Number(input.value))
  input.value = String(value)
  emit('update:height', value)
}
</script>
