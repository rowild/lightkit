<template>
  <div class="glass-panel p-3 sm:p-4 lg:p-6 rounded-2xl shadow-sm flex flex-col gap-2 sm:gap-3">

    <div v-if="!compact" class="row-kv">
      <h4 class="t-label text-[11px] sm:text-xs">Shadow day</h4>
      <span class="inline-flex items-baseline gap-2.5">
        <span class="t-num text-ink">{{ timeText }}</span>
        <!-- Only when the needle has left the clock. Not `.tap`: the row must
             not grow, the map pays for every pixel. The pseudo-element gives a
             38px target without changing what is drawn, as the Sky view button. -->
        <button
          v-if="!live"
          type="button"
          class="relative -my-1.5 inline-flex items-center h-6 px-2 rounded-lg border border-brand-petrol-800/30 dark:border-brand-glow/40 bg-brand-petrol-800/8 dark:bg-brand-glow/10 hover:bg-brand-petrol-800/16 dark:hover:bg-brand-glow/20 t-label-xs !text-brand-petrol-800 dark:!text-brand-glow transition-colors cursor-pointer before:absolute before:content-[''] before:inset-x-0 before:-top-2.5 before:-bottom-1"
          @click="emit('now')"
        >
          Now
        </button>
      </span>
    </div>

    <!-- The whole track is the slider. The segments are only paint: they carry
         the Day Schedule's colours, so the two tools read the same day. -->
    <div
      ref="track"
      class="relative h-11 sm:h-10 w-full cursor-pointer select-none touch-none rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-brand-petrol-700 dark:focus-visible:ring-brand-glow"
      role="slider"
      tabindex="0"
      aria-label="Time of day"
      :aria-valuemin="day.spanStart"
      :aria-valuemax="day.spanEnd"
      :aria-valuenow="instant"
      :aria-valuetext="timeText"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerEnd"
      @pointercancel="onPointerEnd"
      @keydown="onKey"
    >
      <div class="flex h-full w-full rounded-xl overflow-hidden border border-brand-petrol-800/15 dark:border-brand-green-800/40 bg-brand-petrol-800/5 dark:bg-brand-green-800/45 p-px">
        <div
          v-for="(segment, idx) in day.segments"
          :key="idx"
          class="h-full"
          :style="{ width: `${segmentShare(segment) * 100}%` }"
          :class="[
            segment.colorClass,
            idx === 0 ? 'rounded-l-[calc(var(--radius-xl)-1px)]' : '',
            idx === day.segments.length - 1 ? 'rounded-r-[calc(var(--radius-xl)-1px)]' : ''
          ]"
        ></div>
      </div>

      <!-- Terrain shade, from Phase 2: hatched over the hours when the sun is
           up but a mountain hides it. -->
      <div
        v-for="(band, i) in shade"
        :key="`shade-${i}`"
        class="absolute inset-y-px pointer-events-none shade-hatch"
        :style="{ left: `${shareOf(day, band.start) * 100}%`, width: `${(shareOf(day, band.end) - shareOf(day, band.start)) * 100}%` }"
      ></div>

      <!-- The needle: a line over the full track and a knob on its centre.
           Both are centred on the instant by translate, not by a width guess. -->
      <div
        class="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-brand-petrol-800 dark:bg-brand-glow pointer-events-none"
        :style="{ left: `${needleShare * 100}%` }"
       data-needle-line
      ></div>
      <div
        class="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-petrol-800 dark:bg-brand-glow ring-2 ring-white dark:ring-bg-dark shadow pointer-events-none"
        :style="{ left: `${needleShare * 100}%` }"
        data-needle-knob
      ></div>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * The Shadow day bar: the Day Schedule's track, with a needle the user drags
 * to choose the moment of the shadow. Emits epoch milliseconds.
 */
import { computed, ref } from 'vue'
import type { SolarSegment } from '../../composables/useSun'
import { instantAt, shareOf, stepInstant, type ShadowDay } from '../../utils/shadow/day'

const props = withDefaults(defineProps<{
  day: ShadowDay
  instant: number
  live: boolean
  shade?: { start: number; end: number }[]
  compact?: boolean
}>(), { shade: () => [], compact: false })

const emit = defineEmits<{
  (e: 'update:instant', value: number): void
  (e: 'dragging', value: boolean): void
  (e: 'now'): void
}>()

const track = ref<HTMLElement | null>(null)

const needleShare = computed(() => shareOf(props.day, props.instant))

const timeText = computed(() =>
  new Date(props.instant).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false })
)

const segmentShare = (segment: SolarSegment) => {
  const width = props.day.spanEnd - props.day.spanStart
  return width > 0 ? (segment.end.getTime() - segment.start.getTime()) / width : 0
}

const instantFromPointer = (event: PointerEvent) => {
  const box = track.value!.getBoundingClientRect()
  return instantAt(props.day, (event.clientX - box.left) / box.width)
}

let dragging = false

const onPointerDown = (event: PointerEvent) => {
  if (event.button !== 0 || !track.value) return
  dragging = true
  track.value.setPointerCapture(event.pointerId)
  emit('dragging', true)
  emit('update:instant', instantFromPointer(event))
}

const onPointerMove = (event: PointerEvent) => {
  if (!dragging) return
  emit('update:instant', instantFromPointer(event))
}

const onPointerEnd = (event: PointerEvent) => {
  if (!dragging) return
  dragging = false
  if (track.value?.hasPointerCapture(event.pointerId)) track.value.releasePointerCapture(event.pointerId)
  emit('dragging', false)
}

const KEY_MINUTES: Record<string, number> = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5, PageDown: -60, PageUp: 60 }

const onKey = (event: KeyboardEvent) => {
  let next: number | null = null
  if (event.key in KEY_MINUTES) next = stepInstant(props.day, props.instant, KEY_MINUTES[event.key]!)
  else if (event.key === 'Home') next = props.day.spanStart
  else if (event.key === 'End') next = props.day.spanEnd
  if (next === null) return
  event.preventDefault()
  emit('update:instant', next)
}
</script>

<style scoped>
.shade-hatch {
  background-image: repeating-linear-gradient(
    135deg,
    color-mix(in srgb, var(--color-ink) 35%, transparent) 0 2px,
    transparent 2px 6px
  );
}
</style>
