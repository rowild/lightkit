<template>
  <InfoModal :open="open" :title="view3d ? 'Load the 3D view?' : 'Load the mountains?'" @update:open="(v: boolean) => { if (!v) emit('decline') }">
    <div class="flex flex-col gap-4 t-body">
      <p v-if="view3d">
        The 3D view needs the height data and the pictures for this place: about
        <strong class="t-num">{{ formatMegabytes(bytes) }}</strong>.
        It needs internet now. After that this place works offline.
      </p>
      <p v-else>
        Mountains needs the height data for this place: about
        <strong class="t-num">{{ formatMegabytes(bytes) }}</strong>.
        It needs internet now. After that this place works offline.
      </p>
      <p v-if="view3d">It needs a strong phone or a computer.</p>
      <p v-if="view3d && slow" class="text-ink-faint">This device may be slow in 3D.</p>
      <div class="flex justify-end gap-2 pt-1">
        <button
          type="button"
          class="tap px-4 py-2 border border-brand-petrol-800/25 dark:border-brand-green-800/40 rounded-lg t-label-xs hover:bg-brand-petrol-800/8 dark:hover:bg-brand-green-950/30 transition-colors cursor-pointer"
          @click="emit('decline')"
        >
          Not now
        </button>
        <button
          type="button"
          class="tap px-4 py-2 bg-brand-petrol-800 dark:bg-brand-glow rounded-lg t-label-xs !text-white dark:!text-brand-petrol-950 hover:opacity-90 transition-opacity cursor-pointer"
          @click="emit('confirm')"
        >
          Load
        </button>
      </div>
    </div>
  </InfoModal>
</template>

<script setup lang="ts">
/** Asks before a big download of height data (spec 5, 8.2). */
import InfoModal from '../InfoModal.vue'
import { formatMegabytes } from '../../utils/shadow/demSources'

defineProps<{ open: boolean; bytes: number; view3d?: boolean; slow?: boolean }>()
const emit = defineEmits<{ (e: 'confirm'): void; (e: 'decline'): void }>()
</script>
