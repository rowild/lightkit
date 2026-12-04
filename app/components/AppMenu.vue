<template>
  <div>
    <!-- Trigger. The negative margin cancels the padding, so the 44px touch
         target does not push the wordmark around. The icon turns into a cross
         while the menu is open, so the same button visibly closes it. -->
    <button
      ref="triggerEl"
      @click="toggle"
      class="tap -m-2 p-2 grid items-center justify-end rounded-lg text-ink-faint hover:text-brand-petrol-800 dark:hover:text-brand-glow transition-colors duration-200 cursor-pointer shrink-0 wordmark-icon"
      :class="isOpen ? '!text-brand-petrol-800 dark:!text-brand-glow' : ''"
      aria-label="Menu"
      v-tooltip="isOpen ? 'Close the menu' : 'Open the menu'"
      :aria-expanded="isOpen"
      :aria-controls="panelId"
    >
      <span class="menu-trigger-icon" :data-open="isOpen || undefined" aria-hidden="true">
        <Menu :size="20" :stroke-width="1.75" class="menu-trigger-bars" />
        <X :size="20" :stroke-width="1.75" class="menu-trigger-cross" />
      </span>
    </button>

    <ClientOnly>
      <Teleport to="body">
        <Transition name="menu-fade">
          <!-- A disclosure, not role="menu": these are links to pages, and a
               screen reader should announce them as links in a navigation. -->
          <nav
            v-if="isOpen"
            :id="panelId"
            ref="panelEl"
            aria-label="Main"
            class="menu-sheet fixed z-7000 rounded-2xl overflow-y-auto overscroll-contain"
            :style="panelStyle"
            @keydown="onKeydown"
            @focusout="onFocusOut"
          >
            <!-- The way home, set apart from the tools: it is not one of them,
                 it is the page that shows them all. Its own row at the top,
                 with a grid icon and a line under it. -->
            <NuxtLink
              to="/"
              data-menu-item
              @click="close()"
              :aria-current="homeActive ? 'page' : undefined"
              class="group tap w-full flex items-center justify-start gap-2.5 px-4 py-3 text-left cursor-pointer border-b border-brand-petrol-800/10 dark:border-white/8 transition-colors"
              :class="homeActive
                ? 'bg-brand-petrol-800/8 dark:bg-brand-green-800/30'
                : 'hover:bg-brand-petrol-800/5 dark:hover:bg-brand-green-800/15'"
            >
              <LayoutGrid
                :size="16"
                :stroke-width="1.75"
                aria-hidden="true"
                class="shrink-0 transition-colors"
                :class="homeActive ? 'text-brand-glow-amber' : 'text-ink-faint group-hover:text-ink'"
              />
              <span
                class="t-body transition-colors"
                :class="homeActive ? '!text-brand-glow-amber' : '!text-ink'"
              >All tools</span>
            </NuxtLink>

            <p :id="`${panelId}-tools`" class="t-label-xs px-4 pt-3 pb-1.5">Tools</p>
            <ul :aria-labelledby="`${panelId}-tools`">
              <li
                v-for="row in toolRows"
                :key="row.path"
                class="menu-row group flex items-stretch"
                :class="row.active
                  ? 'bg-brand-petrol-800/8 dark:bg-brand-green-800/30'
                  : 'hover:bg-brand-petrol-800/5 dark:hover:bg-brand-green-800/15'"
              >
                <NuxtLink
                  :to="row.path"
                  data-menu-item
                  @click="close()"
                  :aria-current="row.active ? 'page' : undefined"
                  class="tap grow flex items-center justify-start px-4 py-2.5 text-left min-w-0 cursor-pointer"
                >
                  <span
                    class="font-display font-light text-lg leading-none truncate transition-colors duration-200"
                    :class="row.active
                      ? 'text-brand-glow-amber'
                      : 'text-ink group-hover:text-brand-petrol-800 dark:group-hover:text-brand-glow'"
                  >{{ row.label }}</span>
                </NuxtLink>

                <!-- Sibling of the link, never inside it: a button in an <a>
                     is invalid and its click would navigate. -->
                <button
                  @click="openInfo(row.tool, $event)"
                  class="tap px-3.5 grid place-items-center text-ink-faint hover:text-ink transition-colors cursor-pointer shrink-0"
                  :aria-label="`About ${row.label}`"
                  v-tooltip="`What ${row.label} is for`"
                >
                  <Info :size="16" :stroke-width="1.75" />
                </button>
              </li>
            </ul>

            <div class="border-t border-brand-petrol-800/10 dark:border-white/8 mt-1">
              <p :id="`${panelId}-more`" class="t-label-xs px-4 pt-3 pb-1.5">More</p>
            </div>
            <ul :aria-labelledby="`${panelId}-more`" class="pb-1.5">
              <li
                v-for="item in extras"
                :key="item.event"
                class="menu-row"
              >
                <button
                  data-menu-item
                  @click="fire(item.event)"
                  class="group tap w-full flex items-center justify-between gap-3 px-4 py-2.5 text-left cursor-pointer hover:bg-brand-petrol-800/5 dark:hover:bg-brand-green-800/15 transition-colors"
                >
                  <span class="t-body !text-ink">{{ item.label }}</span>
                  <ChevronRight
                    :size="16"
                    :stroke-width="1.75"
                    class="menu-chevron text-ink-faint group-hover:text-ink shrink-0"
                  />
                </button>
              </li>
            </ul>
          </nav>
        </Transition>

        <!-- Elevated above the menu, so the menu stays open behind it and the
             reader keeps their place in the list. -->
        <InfoModal
          elevated
          :open="!!infoTool"
          :title="infoTool?.label ?? ''"
          @update:open="closeInfo"
        >
          <div v-if="infoTool" class="flex flex-col gap-4">
            <p class="t-body !text-ink">{{ infoTool.note }}</p>
            <p v-for="para in infoTool.about" :key="para" class="t-body-sm">
              {{ para }}
            </p>
          </div>
        </InfoModal>
      </Teleport>
    </ClientOnly>
  </div>
</template>

<script setup lang="ts">
/**
 * The app's only navigation: a dropdown that hangs from the menu button.
 *
 * Every tool is a route, so the rows are real links: a pilot can bookmark the ND
 * calculator, share it, or land on it from history. The active row is read from
 * the URL rather than from a ref, so there is no second source of truth.
 *
 * Keyboard: opening moves focus to the current page's link (or the first one).
 * Arrow keys, Home and End move between the rows. Escape, a click outside, or
 * tabbing past either end closes it and puts focus back on the button. The
 * panel is teleported to <body>, so without that the Tab order would skip it.
 */
import { ref, computed, watch, nextTick, onUnmounted, useId } from 'vue'
import { Menu, X, ChevronRight, Info, LayoutGrid } from '@lucide/vue'
import InfoModal from './InfoModal.vue'
import { tools, toolForPath, type Tool } from '../data/tools'

type ExtraEvent = 'open-settings' | 'open-about-nd' | 'open-phase-info'

const emit = defineEmits<{
  (e: ExtraEvent): void
}>()

const route = useRoute()
const activeTool = computed(() => toolForPath(route.path))

const homeActive = computed(() => route.path === '/')
const toolRows = computed(() =>
  tools.map((tool) => ({ path: tool.path, label: tool.label, tool, active: tool.id === activeTool.value?.id }))
)

// "Light phases" lives here rather than behind an ⓘ on the solar panel: the
// panel header it used to sit in carried no information a pilot needed twice.
const extras: { event: ExtraEvent; label: string }[] = [
  { event: 'open-phase-info', label: 'Light phases' },
  { event: 'open-about-nd', label: 'About ND filters' },
  { event: 'open-settings', label: 'Settings' }
]

const panelId = useId()
const isOpen = ref(false)
const triggerEl = ref<HTMLButtonElement | null>(null)
const panelEl = ref<HTMLElement | null>(null)

// The tool whose info dialog is open, or null. Not persisted: a dialog that
// reopens itself on every visit is a bug.
const infoTool = ref<Tool | null>(null)
let infoReturn: HTMLElement | null = null

/* ---- Position --------------------------------------------------------------
   Under the button, its right edge on the icon's right edge. The button's
   8px padding is cancelled by a negative margin, so the icon ends 8px inside
   the button's box. */
const anchor = ref({ top: 0, right: 0 })
const GAP = 10
const ICON_INSET = 8

const place = () => {
  const r = triggerEl.value?.getBoundingClientRect()
  if (!r) return
  anchor.value = {
    top: Math.round(r.bottom + GAP - ICON_INSET),
    right: Math.max(12, Math.round(window.innerWidth - r.right + ICON_INSET))
  }
}

const panelStyle = computed(() => ({
  top: `${anchor.value.top}px`,
  right: `${anchor.value.right}px`,
  width: 'min(20rem, calc(100vw - 1.5rem))',
  maxHeight: `calc(100svh - ${anchor.value.top}px - 0.75rem)`
}))

/* ---- Open and close ------------------------------------------------------- */
const items = () => [...(panelEl.value?.querySelectorAll<HTMLElement>('[data-menu-item]') ?? [])]
const focusables = () => [...(panelEl.value?.querySelectorAll<HTMLElement>('a[href], button') ?? [])]

const open = async () => {
  place()
  isOpen.value = true
  await nextTick()
  const current = panelEl.value?.querySelector<HTMLElement>('[aria-current="page"]')
  ;(current ?? items()[0])?.focus()
}

const close = (returnFocus = false) => {
  if (!isOpen.value) return
  isOpen.value = false
  if (returnFocus) triggerEl.value?.focus()
}

const toggle = () => (isOpen.value ? close(true) : open())

const fire = (event: ExtraEvent) => {
  close()
  emit(event)
}

const openInfo = (tool: Tool, e: MouseEvent) => {
  infoReturn = e.currentTarget as HTMLElement
  infoTool.value = tool
}

// The dialog does not hand focus back on its own; the menu is still open
// behind it, so return to the ⓘ that opened it.
const closeInfo = async () => {
  infoTool.value = null
  await nextTick()
  if (isOpen.value) infoReturn?.focus()
}

/* ---- Keyboard ------------------------------------------------------------- */
const onKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Escape') {
    e.preventDefault()
    close(true)
    return
  }

  if (e.key === 'Tab') {
    const list = focusables()
    const first = list[0]
    const last = list[list.length - 1]
    if ((!e.shiftKey && document.activeElement === last) || (e.shiftKey && document.activeElement === first)) {
      e.preventDefault()
      close(true)
    }
    return
  }

  const keys = ['ArrowDown', 'ArrowUp', 'Home', 'End']
  if (!keys.includes(e.key)) return
  const list = items()
  if (!list.length) return
  e.preventDefault()
  const at = list.indexOf(document.activeElement as HTMLElement)
  const next =
    e.key === 'Home' ? 0
    : e.key === 'End' ? list.length - 1
    : e.key === 'ArrowDown' ? (at + 1) % list.length
    : (at - 1 + list.length) % list.length
  list[next]?.focus()
}

// Focus that leaves for somewhere else on the page (a click, a screen reader's
// own navigation) closes the menu. Going into the info dialog does not.
const onFocusOut = (e: FocusEvent) => {
  const to = e.relatedTarget as Node | null
  if (!to || infoTool.value) return
  if (panelEl.value?.contains(to) || triggerEl.value?.contains(to)) return
  close()
}

const onPointerDown = (e: PointerEvent) => {
  if (infoTool.value) return
  const t = e.target as Node
  if (panelEl.value?.contains(t) || triggerEl.value?.contains(t)) return
  close()
}

watch(isOpen, (openNow) => {
  if (!import.meta.client) return
  const method = openNow ? 'addEventListener' : 'removeEventListener'
  window[method]('resize', place)
  window[method]('scroll', place, true)
  window[method]('pointerdown', onPointerDown as EventListener, true)
})

// A link in the list, the browser's back button: any new page closes the menu.
watch(() => route.fullPath, () => close())

onUnmounted(() => {
  if (!import.meta.client) return
  window.removeEventListener('resize', place)
  window.removeEventListener('scroll', place, true)
  window.removeEventListener('pointerdown', onPointerDown as EventListener, true)
})
</script>
