# Shadow Planner Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Shadow Planner at `/shadow`: it tells a pilot or photographer whether a spot is in sun or in shadow at a chosen time, in steps from a simple arrow to real mountain shadows to a 3D view.

**Architecture:** The answer is a calculation on height data in plain TypeScript (`app/utils/shadow/`), tested under node. A Web Worker runs the heavy parts. The 2D map, the 3D scene and the optional Cesium globe only draw the calculated result; no engine's shadow map decides anything.

**Tech Stack:** Nuxt 4, Vue 3, OpenLayers 10, three.js 0.186, SunCalc, Vitest (node). No new dependency in Phases 1 to 3 and in Phase 5. Phase 4 (optional) adds `cesium`.

**Spec:** `plans/2026-12-03__shadow-planner/spec.md`. Read it first; this plan argues from it. Research and sources: `plans/2026-12-03__shadow-planner/research.md`; for the weather part `plans/2026-12-03__shadow-planner/research/weather-overlay.md`; for the Cesium shadow fix `plans/2026-12-03__shadow-planner/cesium-shadow-fix/README.md`.

## How this plan is cut

| Phase | Ships | Tasks | Ends with |
|---|---|---|---|
| 1 | **Flat**: `/shadow` with the day bar, the sun line and the shadow arrow. No download. | 1–7 | fin-patch, stop, show Robert |
| 2 | **Mountains**: height data, sun or shade for the spot, sun hours, shadow mask on the map | 8–13 | fin-patch, stop, show Robert |
| 3 | **3D view**: the terrain and the calculated shadow as a three.js scene | 14–18 | fin-patch, stop, show Robert |
| 4 | **Globe** (optional): CesiumJS. Starts with a spike and a go/no-go from Robert | 19–23 | decided by the spike |
| 5 | **Weather** (optional): a cloud line for the chosen time, the weather map on the shadow map, meteoblue with the user's own key | 24–28 | fin-patch, stop, show Robert |

Each phase is working software by itself. Do not start a phase before Robert has seen the one before it. Phase 5 does not need Phases 2 to 4: it can run at any time after Phase 1. Robert says when.

## Global Constraints

- Before any `node`, `npm`, `npx` or test command: `source ~/.nvm/nvm.sh && nvm use` and check `node --version` against `.nvmrc` (24.11.1).
- Read `AGENTS.md` before touching a component. Its rules bind: `.tap` rules, no `title` attribute (use `v-tooltip`), secondary text behind an ⓘ in `InfoModal`, type role classes, `--color-ink*` colours, theme on `data-theme`.
- Anything centred is centred exactly. Measure it in the browser (under 0.5 px) before saying it is done.
- No new npm dependency in Phases 1 to 3 and in Phase 5.
- Secrets: never open, print, log or commit a key or a token (OpenWeather, meteoblue, Cesium ion). Name the variable or the storage key only. A URL that holds a key is never logged.
- Sun position only from `useSun().getSunPosition()`. Day span and segments only from `useSun().getSolarSegments()`.
- Constants only from `app/utils/shadow/constants.ts` (spec 7.1). No magic numbers elsewhere.
- Persisted keys (through `usePersistedRef`, so they get the `dpt:` prefix): `shadow-level` (`'flat' | 'terrain'`, default `'flat'`), `shadow-height` (number, default 2). Values are clamped on read: a bad level becomes `'flat'`, a bad height becomes 0 to 120.
- Restore persisted values on mount, never during setup (see AGENTS.md, Persistence).
- Unit tests are plain TypeScript under node (`test/*.spec.ts`, `environment: 'node'`). Files that need a browser are named in each task and are checked in the browser instead.
- Imports inside `app/` are relative, as in the rest of the codebase. The worker must use relative imports only.
- Every working file (screenshots, logs, scripts, measurements) goes into `plans/2026-12-03__shadow-planner/` and gets a row in `plans/2026-12-03__shadow-planner/CLEANUP.md`. Nothing goes to `/tmp`, a scratchpad or `~/`.
- **Never delete a file.** List it in `CLEANUP.md` instead.
- **Never push.** Commit after each task. Push only when Robert says so.
- Commit style: `feat(shadow): …`, `test(shadow): …`, `docs: …`, as in `git log`.

## Permissions to get from Robert before starting

1. Task 7 runs `node scripts/build-card-art.mjs shadow`, which **overwrites** `public/cards/shadow.webp` (the plate picture grows from 480 × 640 to 1200 × 1000).
2. Tasks 4 and 26 change `app/components/LocationPicker.vue`, which the Solar Planner uses.
3. Task 27 changes `app/components/ApiKeyModal.vue` (the settings drawer of every tool). It also needs a meteoblue key that **Robert** creates; the task waits for it.

## Review Focus

Inputs the spec implies and that will bite a user first. Each has a test in the task named.

1. **The sun is down, or it is polar night or polar day.** No arrow, no `NaN`, the bar still draws, the reading says so. (Tasks 2, 3, 10)
2. **The sun is almost on the horizon.** The shadow length explodes. The arrow is capped at 2 km and the reading says "over 2 km". (Task 2)
3. **The network fails in the middle of a download, or the device is offline.** A place is never calculated from a part of its tiles. Flat keeps working. (Tasks 9, 12)
4. **The user picks a new spot while the old one loads or calculates.** The old result must never paint over the new spot. (Tasks 11, 12)
5. **Edge places.** A box that crosses the 180° meridian, a latitude beyond ±84°, sea with heights at or below 0, a spot at the edge of a grid. (Tasks 8, 9, 10)
6. **Bad stored values.** `dpt:shadow-height` is `"banana"` or `9999`; `dpt:shadow-level` is `"3d"`. (Task 6)
7. **The chosen time has no forecast** (17 days ahead, or a past date). The Sky line says so. It never shows the nearest hour instead. (Task 24)
8. **The weather service fails, is slow, or refuses the key.** The shadow answer does not change and does not wait. The Sky line says why. (Tasks 25, 27)

## File map

```
app/utils/shadow/
  constants.ts      every number of spec 7.1
  flat.ts           shadow length, bearing, destination point, compass word        (node-tested)
  day.ts            the bar's span, the chosen instant, stepping                   (node-tested)
  tiles.ts          Web Mercator tile math, zoom per latitude, tiles for a box     (node-tested)
  terrarium.ts      pixel → metres                                                 (node-tested)
  demGrid.ts        the height grid: assemble, heightAt                            (node-tested)
  demSources.ts     Mapterhorn, AWS: URL, tile size, targets, credits, estimate    (node-tested)
  refraction.ts     the sun's upper edge as seen                                   (node-tested)
  horizon.ts        the horizon profile round a spot                               (node-tested)
  spotTimeline.ts   sun / shade / down per moment and per day                      (node-tested)
  mask.ts           the shadow mask of a ring for one moment                       (node-tested)
  mesh3d.ts         terrain mesh arrays from a grid                                (node-tested)
  imagery.ts        EOX source and mosaic plan                                     (node-tested, drawing part in browser)
  tileStore.ts      Cache API read/write, usage, clear                             (browser)
  demLoader.ts      plan a place, download, decode, fall back                      (browser)
  engine.ts         the worker's client: latest-wins requests                      (browser)
  mapLayers.ts      OpenLayers layers: sun line, arrow, mask                       (browser)
  sky.ts            cloud forecast: parse, pick the hour, verdict, text (Phase 5)  (node-tested)
  scene3d.ts        the three.js scene                                             (browser)
app/workers/shadow.worker.ts        holds the grids; answers horizon, mask, mesh
app/composables/
  useLaunchSite.ts      lat, lng and the first-visit location (moved out of solar.vue)
  useFollowedDate.ts    the date that follows today (moved out of solar.vue)
  useShadowTerrain.ts   Mountains state: ask, load, ready; spot day; mask
  useShadowSky.ts       the cloud forecast for the spot: on/off, fetch, cache (Phase 5)
  useMeteoblueKey.ts    the user's meteoblue key, like useApiKey.ts (Phase 5)
app/data/basemaps.ts    the basemap list (moved out of LocationPicker.vue)
app/components/shadow/
  ShadowBar.vue  ShadowReading.vue  ShadowLoadDialog.vue  AboutShadow.vue  ShadowStage.vue
app/components/home/ShadowOmen.vue
app/pages/shadow.vue
test/shadow-*.spec.ts
test/fixtures/open-meteo-sky.json, test/fixtures/meteoblue-clouds-3h.json   real answers, cut short (Phase 5)
```

---

# Phase 1: Flat

### Task 1: Shared page state

The Solar Planner owns the launch site and the followed date inside `app/pages/solar.vue`. The Shadow Planner needs the same two things. Move them out; change no behaviour.

**Files:**
- Create: `app/composables/useLaunchSite.ts`, `app/composables/useFollowedDate.ts`, `app/data/basemaps.ts`
- Modify: `app/pages/solar.vue` (the blocks under "The date always opens on today", "Location is remembered", `fallbackToIpGeolocation`, and the geolocation part of `onMounted`), `app/components/LocationPicker.vue:416-421` (`mapStyles`)

**Interfaces:**
- Produces:
  - `useLaunchSite(): { lat: Ref<number>; lng: Ref<number>; setLocation(lat: number, lng: number): void }`. It holds `usePersistedRef('lat', 64.1466)`, `usePersistedRef('lng', -21.9426)`, and on mount, when no location is stored, asks `navigator.geolocation` (3000 ms timeout) and falls back to the two IP services, exactly as `solar.vue` does today.
  - `useFollowedDate(): { dateStr: Ref<string>; selectedDate: ComputedRef<Date> }`. `dateStr` opens on `toLocalDateString(new Date())` and follows today through `followToday`, checked each minute and on `visibilitychange`. `selectedDate` is noon of `dateStr`.
  - `app/data/basemaps.ts`: `export interface Basemap { id: string; name: string; url: string; attribution: string }` and `export const basemaps: Basemap[]` with the four entries of `mapStyles`, same order, same strings.

- [ ] **Step 1:** Create the three files by moving the code. `LocationPicker.vue` keeps the local name: `const mapStyles = basemaps`.
- [ ] **Step 2:** Switch `solar.vue` to the two composables. `triggerWeatherFetch` and its watcher stay in `solar.vue`.
- [ ] **Step 3:** Run `npm test`. Expected: 15 files, 186 tests pass.
- [ ] **Step 4:** Run `npm run dev`, open `http://localhost:4000/solar`. Check: the map shows the remembered place, tapping the map moves the marker and the Day Schedule, the date field changes the schedule, no console error.
- [ ] **Step 5:** Commit: `refactor(solar): move the launch site, the followed date and the basemap list out of the page`

### Task 2: Flat shadow math

**Files:**
- Create: `app/utils/shadow/constants.ts`, `app/utils/shadow/flat.ts`
- Test: `test/shadow-flat.spec.ts`

**Interfaces:**
- Produces:
  - `constants.ts`: every name and value of spec 7.1, exported as `const`.
  - `shadowBearing(sunAzimuth: number): number`
  - `interface FlatShadow { sunUp: boolean; bearing: number; length: number; capped: boolean }`
  - `flatShadow(height: number, sun: { azimuth: number; altitude: number }): FlatShadow`. Rules of spec 7.2. With the sun down: `{ sunUp: false, bearing, length: 0, capped: false }`.
  - `destination(lat: number, lng: number, bearing: number, metres: number): { lat: number; lng: number }`
  - `compassPoint(degrees: number): string`, 16 points, `N NNE NE ENE E ESE SE SSE S SSW SW WSW W WNW NW NNW`.
  - `clampHeight(value: unknown): number`: a finite number clamped to 0–120, anything else `HEIGHT_DEFAULT_M`.

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from 'vitest'
import { clampHeight, compassPoint, destination, flatShadow, shadowBearing } from '../app/utils/shadow/flat'

describe('flatShadow', () => {
  it('gives the length of a shadow on flat ground', () => {
    expect(flatShadow(1.8, { azimuth: 243, altitude: 14 }).length).toBeCloseTo(7.219, 2)
    expect(flatShadow(1.8, { azimuth: 243, altitude: 45 }).length).toBeCloseTo(1.8, 5)
    expect(flatShadow(15, { azimuth: 90, altitude: 6 }).length).toBeCloseTo(142.72, 1)
  })
  it('points away from the sun', () => {
    expect(shadowBearing(243)).toBe(63)
    expect(shadowBearing(10)).toBe(190)
    expect(flatShadow(2, { azimuth: 243, altitude: 14 }).bearing).toBe(63)
  })
  it('casts nothing when the sun is down', () => {
    expect(flatShadow(2, { azimuth: 300, altitude: -5 })).toEqual({ sunUp: false, bearing: 120, length: 0, capped: false })
    expect(flatShadow(2, { azimuth: 300, altitude: -0.833 }).sunUp).toBe(false)
  })
  it('caps a shadow that runs to the horizon', () => {
    expect(flatShadow(2, { azimuth: 300, altitude: -0.3 })).toMatchObject({ sunUp: true, length: 2000, capped: true })
    expect(flatShadow(120, { azimuth: 300, altitude: 1 })).toMatchObject({ length: 2000, capped: true })
    expect(flatShadow(2, { azimuth: 300, altitude: 1 }).capped).toBe(false)
  })
  it('casts no length from the ground itself', () => {
    expect(flatShadow(0, { azimuth: 180, altitude: 30 })).toMatchObject({ sunUp: true, length: 0, capped: false })
  })
})

describe('destination', () => {
  it('walks a distance along a bearing', () => {
    const east = destination(47, 11, 90, 1000)
    expect(east.lat).toBeCloseTo(47.0, 4)
    expect(east.lng).toBeCloseTo(11.013187, 5)
    const north = destination(47, 11, 0, 1000)
    expect(north.lat).toBeCloseTo(47.008993, 5)
    expect(north.lng).toBeCloseTo(11, 6)
    const southWest = destination(47, 11, 225, 5000)
    expect(southWest.lat).toBeCloseTo(46.968195, 5)
    expect(southWest.lng).toBeCloseTo(10.953406, 5)
  })
})

describe('compassPoint', () => {
  it('names a bearing', () => {
    expect(compassPoint(0)).toBe('N')
    expect(compassPoint(63)).toBe('ENE')
    expect(compassPoint(243)).toBe('WSW')
    expect(compassPoint(359)).toBe('N')
    expect(compassPoint(-90)).toBe('W')
  })
})

describe('clampHeight', () => {
  it('keeps a stored height inside the control', () => {
    expect(clampHeight(15)).toBe(15)
    expect(clampHeight(9999)).toBe(120)
    expect(clampHeight(-4)).toBe(0)
    expect(clampHeight('banana')).toBe(2)
    expect(clampHeight(NaN)).toBe(2)
  })
})
```

- [ ] **Step 2:** Run `npx vitest run test/shadow-flat.spec.ts`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement `constants.ts` and `flat.ts`.
- [ ] **Step 4:** Run the test again. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(shadow): flat-ground shadow math`

### Task 3: The shadow day

**Files:**
- Create: `app/utils/shadow/day.ts`
- Test: `test/shadow-day.spec.ts`

**Interfaces:**
- Consumes: `useSun().getSolarSegments`, `sunTimeFor` from `app/utils/skyGeometry.ts`.
- Produces:
  - `interface ShadowDay { spanStart: number; spanEnd: number; segments: SolarSegment[] }`
  - `buildShadowDay(date: Date, lat: number, lng: number): ShadowDay`. Span = first segment's start to last segment's end. With no segments: `date ± 12 h` and `segments: []` (the same fallback as `buildSkyModel`).
  - `clampInstant(day: ShadowDay, t: number): number`
  - `defaultInstant(day: ShadowDay, date: Date, lat: number, lng: number, now: Date): number` = `clampInstant(day, sunTimeFor(date, lat, lng, now).getTime())`
  - `shareOf(day: ShadowDay, t: number): number` (0 to 1, clamped) and `instantAt(day: ShadowDay, share: number): number`
  - `stepInstant(day: ShadowDay, t: number, minutes: number): number` (clamped)
  - `isToday(date: Date, now: Date): boolean` on the device's calendar

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from 'vitest'
import { useSun } from '../app/composables/useSun'
import { buildShadowDay, clampInstant, defaultInstant, instantAt, isToday, shareOf, stepInstant } from '../app/utils/shadow/day'

const INNSBRUCK = [47.27, 11.39] as const
const june = new Date('2026-06-21T12:00:00')

describe('buildShadowDay', () => {
  it('spans the same day as the Day Schedule', () => {
    const day = buildShadowDay(june, ...INNSBRUCK)
    const segments = useSun().getSolarSegments(june, ...INNSBRUCK)
    expect(day.spanStart).toBe(segments[0]!.start.getTime())
    expect(day.spanEnd).toBe(segments.at(-1)!.end.getTime())
    expect(day.segments.map(s => s.name)).toEqual(segments.map(s => s.name))
  })
  it('still has a span where the sun never sets', () => {
    const day = buildShadowDay(june, 89.9, 0)
    expect(day.spanEnd - day.spanStart).toBeGreaterThan(20 * 3_600_000)
    expect(Number.isFinite(day.spanStart)).toBe(true)
  })
})

describe('the chosen instant', () => {
  const day = buildShadowDay(june, ...INNSBRUCK)
  it('stays inside the span', () => {
    expect(clampInstant(day, day.spanStart - 1)).toBe(day.spanStart)
    expect(clampInstant(day, day.spanEnd + 1)).toBe(day.spanEnd)
  })
  it('starts at now on today and at solar noon on another date', () => {
    const now = new Date('2026-06-21T09:30:00')
    expect(defaultInstant(day, june, ...INNSBRUCK, now)).toBe(now.getTime())
    const other = new Date('2026-06-25T08:00:00')
    const noon = useSun().getSolarTimes(june, ...INNSBRUCK).solarNoon.getTime()
    expect(defaultInstant(day, june, ...INNSBRUCK, other)).toBe(noon)
  })
  it('maps between the track and the clock', () => {
    expect(shareOf(day, day.spanStart)).toBe(0)
    expect(shareOf(day, day.spanEnd)).toBe(1)
    expect(instantAt(day, 0.5)).toBe((day.spanStart + day.spanEnd) / 2)
    expect(shareOf(day, instantAt(day, 0.25))).toBeCloseTo(0.25, 10)
  })
  it('steps by minutes and stops at the ends', () => {
    const t = instantAt(day, 0.5)
    expect(stepInstant(day, t, 5)).toBe(t + 300_000)
    expect(stepInstant(day, day.spanEnd, 60)).toBe(day.spanEnd)
  })
  it('knows today on the device calendar', () => {
    expect(isToday(new Date('2026-06-21T12:00:00'), new Date('2026-06-21T23:59:00'))).toBe(true)
    expect(isToday(new Date('2026-06-21T12:00:00'), new Date('2026-06-22T00:01:00'))).toBe(false)
  })
})
```

- [ ] **Step 2:** Run `npx vitest run test/shadow-day.spec.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `day.ts`.
- [ ] **Step 4:** Run again. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(shadow): the shadow day and its chosen instant`

### Task 4: The map takes a guest

`LocationPicker.vue` is the solar page's map. The shadow page reuses it without weather, and adds its own layers. (Phase 5, Task 26, turns the weather on for the shadow page, with its own stored choice. The `weather === false` mode of this task stays valid: Phase 5 is optional.)

**Files:**
- Modify: `app/components/LocationPicker.vue`

**Interfaces:**
- Produces, all optional so `solar.vue` needs no change:
  - prop `weather?: boolean`, default `true`.
  - prop `extraAttribution?: string[]`, default `[]`.
  - emit `(e: 'ready', map: any): void`, fired once, right after `new Map(...)` and before the first `moveend`.

Behaviour with `weather === false`:
- The weather button, its menu and the wind-mode button are not rendered.
- No weather layer is created: `restoreOverlay()` and `applyWeatherLayer()` are skipped, and the wind refresh on `moveend` is skipped.
- Shift-click and long press do nothing special: a click always picks the spot. The context-menu suppression is off.
- The persisted `dpt:weather-layer` value is **not written**. The Solar Planner's choice must survive a visit to the Shadow Planner. Read the layer through one computed, for example `activeWeatherId = computed(() => props.weather === false ? null : weatherLayerId.value)`, and use it wherever the template and the script read `weatherLayerId` for display or layer building.

`attributionLines` appends `props.extraAttribution` after its own lines.

- [ ] **Step 1:** Make the changes.
- [ ] **Step 2:** `npm test`. Expected: all pass.
- [ ] **Step 3:** Browser, `http://localhost:4000/solar`: turn the Wind layer on, reload, Wind is still on; shift-click shows the wind reading; the attribution dialog lists the basemap and Wind. Nothing changed for the solar page.
- [ ] **Step 4:** Commit: `feat(map): let a tool use the map without weather and add its own layers`

### Task 5: Map layers for the shadow

**Files:**
- Create: `app/utils/shadow/mapLayers.ts` (browser; no unit test)

**Interfaces:**
- Consumes: `destination`, `FlatShadow` (Task 2); the OpenLayers `map` from the `ready` event (Task 4).
- Produces:

```ts
export interface FlatDrawing {
  spot: { lat: number; lng: number }
  sunAzimuth: number
  shadow: FlatShadow
  sunriseAzimuth: number | null
  sunsetAzimuth: number | null
}
export interface MaskDrawing {
  canvas: HTMLCanvasElement | OffscreenCanvas   // already coloured, north up
  extent: [number, number, number, number]      // EPSG:3857: minX, minY, maxX, maxY
}
export interface ShadowMapLayers {
  setFlat(drawing: FlatDrawing | null): void
  setMask(drawing: MaskDrawing | null): void   // used from Task 12
  dispose(): void
}
export const createShadowMapLayers: (map: any) => Promise<ShadowMapLayers>
```

Decisions:
- OpenLayers classes are loaded with `import('ol/...')` inside `createShadowMapLayers`, as `LocationPicker.vue` does.
- One vector layer at `zIndex: 8` (the marker is at 10, weather at 5). One image layer at `zIndex: 6` for the mask, source `ol/source/ImageCanvas`, whose `canvasFunction` draws the mask canvas into the requested extent with `imageSmoothingEnabled = true`.
- Sun line: from the spot toward `sunAzimuth`, amber `#f5b942`, width 3. Its ground length is 35 % of the shorter edge of the current view, recomputed on `moveend`.
- Shadow arrow: from the spot along `shadow.bearing`, true ground length `shadow.length`, colour `#0b1420` at 85 % opacity, width 4, with an arrowhead (a short two-stroke head, drawn as geometry so it rotates with the map). Not drawn when `shadow.sunUp` is false or `shadow.length` is 0.
- Sunrise and sunset lines: same length rule as the sun line, width 1.5, amber `#f5b942` at 60 % opacity. Sunrise is dashed `[6, 6]`, sunset is dashed `[2, 6]`. A line is skipped when its azimuth is `null`.
- All end points come from `destination()` and go through `fromLonLat`.
- `dispose()` removes both layers from the map and removes the `moveend` listener.

- [ ] **Step 1:** Implement the file.
- [ ] **Step 2:** It is exercised in Task 6. Commit together with Task 6.

### Task 6: The page, the bar and the reading

**Files:**
- Create: `app/components/shadow/ShadowBar.vue`, `app/components/shadow/ShadowReading.vue`, `app/components/shadow/AboutShadow.vue`, `app/pages/shadow.vue`
- Test: `test/shadow-flat.spec.ts` (add `clampLevel`)

**Interfaces:**
- Consumes: Tasks 1 to 5.
- Produces:
  - `clampLevel(value: unknown): 'flat' | 'terrain'` in `flat.ts`: only `'terrain'` stays, everything else is `'flat'`. Tests: `clampLevel('terrain')` → `'terrain'`; `clampLevel('3d')`, `clampLevel(null)`, `clampLevel(7)` → `'flat'`.
  - `ShadowBar.vue`: props `day: ShadowDay`, `instant: number`, `live: boolean`, `shade?: { start: number; end: number }[]` (default `[]`), `compact?: boolean`. Emits `update:instant` (number), `dragging` (boolean), `now` (no payload).
  - `ShadowReading.vue`: props `sun: { azimuth: number; altitude: number }`, `shadow: FlatShadow`, `height: number`, `level: 'flat' | 'terrain'`. Emits `update:height`, `update:level`, `open-about`. (Task 12 adds the Mountains props.)
  - `AboutShadow.vue`: the text of spec rule 5, as three short paragraphs, for `InfoModal`.

Decisions for `ShadowBar.vue` (spec 5, item 1):
- Segments are drawn as in `DaySchedule.vue`: one `div` per segment, width = its share of the span, `segment.colorClass`. They are not buttons here; the whole track is the slider.
- The needle is positioned with `left: ${shareOf(day, instant) * 100}%`. Pointer events on the track: `pointerdown` sets the instant from the pointer's x, captures the pointer and emits `dragging: true`; `pointermove` updates; `pointerup` and `pointercancel` emit `dragging: false`. `touch-action: none` on the track.
- The track element carries `role="slider"`, `tabindex="0"`, `aria-valuemin`, `aria-valuemax`, `aria-valuenow` (epoch ms), `aria-valuetext` (the time as `HH:MM`), `aria-label="Time of day"`. Keys: Left/Right ±5 min, PageDown/PageUp ±60 min, Home/End to the ends (through `stepInstant`).
- Track height: `h-11 sm:h-10`, as Day Schedule. `compact` drops the header row.
- `shade` intervals are drawn as an absolutely positioned band over the track with a diagonal hatch (`repeating-linear-gradient`) in `--color-ink` at 35 % opacity. Unused in Phase 1.

Decisions for `shadow.vue`:
- `definePageMeta({ fitViewport: true })`, `useHead({ title: 'Shadow Planner // LightKit' })`.
- Layout: copy the grid of `solar.vue`. Order on a phone: bar (1), map (2), reading (3). From `lg`: map in 7 columns left, bar and reading in 5 columns right.
- State: `useLaunchSite()`, `useFollowedDate()`, `useTheme()`. `height = usePersistedRef('shadow-height', HEIGHT_DEFAULT_M)` and `level = usePersistedRef('shadow-level', 'flat')`, both passed through `clampHeight` / `clampLevel` when read.
- `day = computed(() => buildShadowDay(selectedDate, lat, lng))`.
- `instant`: a ref. `live` is true at the start when `isToday(selectedDate, now)`. While `live`, a watcher on `useNow()` sets `instant = clampInstant(day, now)`. A `dragging` or `update:instant` from the bar sets `live = false`. `now` from the bar sets `live = true`. A change of `dateStr`, `lat` or `lng` resets `instant = defaultInstant(...)` and `live = isToday(...)`.
- `sun = getSunPosition(new Date(instant), lat, lng)`, `shadow = flatShadow(height, sun)`.
- Sunrise and sunset azimuths: `getSunPosition(times.sunrise, …).azimuth` and the same for `sunset`, `null` when the time is not a valid date.
- `<LocationPicker :weather="false" :apiKey="null" … @ready="onMapReady" />`. `onMapReady` awaits `createShadowMapLayers(map)`; a `watchEffect` calls `setFlat(...)`. `onBeforeUnmount` calls `dispose()`.
- In Phase 1 the step switch shows `Flat | Mountains` with Mountains disabled and a tooltip `Mountains comes next`. No `3D view` button yet.

- [ ] **Step 1:** Add the `clampLevel` tests, run them, see them fail, implement, see them pass.
- [ ] **Step 2:** Build the three components and the page.
- [ ] **Step 3:** `npm test`. Expected: all pass.
- [ ] **Step 4:** Browser, `http://localhost:4000/shadow`, at 390 × 844 and 1440 × 900, light and dark. Save screenshots to `plans/2026-12-03__shadow-planner/screenshots/phase-1-*.png` (a tool that takes a target path) and add them to `CLEANUP.md`. Check each line:
  - The page fits one phone screen; nothing scrolls.
  - The needle follows the clock on today. Dragging it moves the sun line and the arrow at once. "Now" appears and brings it back.
  - Arrow keys move the needle by 5 minutes.
  - At a night time the arrow is gone and the reading says `The sun is down.`
  - Just after sunrise the reading says `Shadow over 2 km`.
  - Height chip `Tree 15` makes the arrow longer; the value survives a reload.
  - Set `localStorage['dpt:shadow-height'] = '"banana"'` and `localStorage['dpt:shadow-level'] = '"3d"'`, reload: height 2, Flat.
  - Picking a spot here, then opening `/solar`: the same spot.
  - On `/solar` the Wind layer choice is unchanged.
  - Measure the needle's centre against the track's centre line, and every icon button's icon against its box: under 0.5 px.
- [ ] **Step 5:** Commit: `feat(shadow): the Shadow Planner page with the day bar and the flat-ground shadow`

### Task 7: Register the tool, document it, close Phase 1

**Files:**
- Modify: `app/data/tools.ts`, `test/tools.spec.ts`, `app/pages/index.vue`, `scripts/build-card-art.mjs` (the `plates.shadow` entry), `README.md` (Features), `AGENTS.md` (new section), `BACKLOG.md`
- Create: `app/components/home/ShadowOmen.vue`
- Regenerate: `public/cards/shadow.webp` (permission 1)

- [ ] **Step 1:** In `test/tools.spec.ts` add `expect(toolForPath('/shadow')?.id).toBe('shadow')`. Run it: FAIL.
- [ ] **Step 2:** In `tools.ts` move the `shadow` entry from `plannedTools` into `tools`, with `path: '/shadow'`, the existing `label`, `note` and `art`, and `about`:
  1. `Pick a spot and a time. The planner shows where the sun stands and which way a shadow falls there, and how long it is for a thing of your height.`
  2. `Flat ground is the simple answer and needs no download. Mountains loads the height data for the place, a few megabytes, and then knows when a ridge hides the sun: it tells you the hours of direct sun at your spot.`
  3. `It does not know trees, buildings or clouds. Times in the mountains are good to a few minutes.`
- [ ] **Step 3:** Run the tools test: PASS.
- [ ] **Step 4:** `plates.shadow` becomes `{ paint: paintShadow, width: 1200, height: 1000, quality: 74 }`. Run `node scripts/build-card-art.mjs shadow` (needs ImageMagick's `magick`). Look at the picture: the standing stone and its shadow must still read at the new size; adjust `paintShadow` if the crop lost them.
- [ ] **Step 5:** `ShadowOmen.vue`: an SVG animation in the picture's own coordinates (viewBox `0 0 1200 1000`), like `SolarOmen.vue`: a low sun slides along the horizon and the stone's shadow swings and shortens with it. `ToolPlate` pauses it off screen. Honour `prefers-reduced-motion`.
- [ ] **Step 6:** `index.vue`: add `<ShadowOmen v-else-if="tool.id === 'shadow'" />`. Three active plates: the list becomes `grid md:grid-cols-2 lg:grid-cols-3`. Four planned plates: `grid grid-cols-2 md:grid-cols-4` and drop `last:col-span-2 md:last:col-span-1`. Check both grids in the browser at 390, 768 and 1440 px wide.
- [ ] **Step 7:** `AGENTS.md`: add a section `## Shadow Planner` before `## Routing`, holding the eight product rules of spec section 4, and these engineering notes: the math lives in `app/utils/shadow/` and is node-tested; `LocationPicker`'s `weather`, `extraAttribution` and `ready`; the persisted keys; "the answer is calculated, never rendered".
- [ ] **Step 8:** `README.md` Features: one bullet for the Shadow Planner. `BACKLOG.md`: tick the shadow item, point it to this plan, mark the August research table as replaced by `plans/2026-12-03__shadow-planner/research.md`, and add under a new heading the old risk "the service worker caches Esri and OpenStreetMap tiles for offline use; both terms speak against it".
- [ ] **Step 9:** `npm test`, then `npm run generate`. Expected: both succeed.
- [ ] **Step 10:** Run the `rowild-fin-patch` skill. Stop. Tell Robert that Phase 1 is ready to look at.

---

# Phase 2: Mountains

### Task 8: Tile math and the Terrarium formula

**Files:**
- Create: `app/utils/shadow/tiles.ts`, `app/utils/shadow/terrarium.ts`
- Test: `test/shadow-tiles.spec.ts`, `test/shadow-terrarium.spec.ts`

**Interfaces:**
- Produces:
  - `lngLatToMercator(lng: number, lat: number): [number, number]`, `mercatorToLngLat(mx: number, my: number): [number, number]`
  - `groundResolution(lat: number, z: number, tileSize: number): number` (ground metres per pixel)
  - `zoomForResolution(lat: number, targetMetres: number, tileSize: number, maxZoom: number): number` (spec 7.3, floored, clamped to 0…maxZoom)
  - `interface TilePlan { z: number; x0: number; y0: number; cols: number; rows: number; tiles: { z: number; x: number; y: number; col: number; row: number }[] }`
  - `tilesForBox(lat: number, lng: number, halfKm: number, z: number): TilePlan`. The box is ±`halfKm` ground kilometres. `x0` may be negative or beyond `2^z - 1`; each tile's `x` is wrapped into `0…2^z-1`; `col` counts from 0 at `x0`. `y` is clamped to `0…2^z-1`.
  - `tileUrl(template: string, tile: { z: number; x: number; y: number }): string` replacing `{z}`, `{x}`, `{y}`
  - `MAX_TILE_LAT = 84`
  - `decodeTerrarium(rgba: Uint8ClampedArray | Uint8Array): Float32Array` (one height per pixel)

- [ ] **Step 1: Write the failing tests**

```ts
// test/shadow-tiles.spec.ts
import { describe, expect, it } from 'vitest'
import { groundResolution, lngLatToMercator, mercatorToLngLat, tileUrl, tilesForBox, zoomForResolution } from '../app/utils/shadow/tiles'

describe('mercator', () => {
  it('projects and comes back', () => {
    const [mx, my] = lngLatToMercator(11.39, 47.27)
    expect(mx).toBeCloseTo(1267929.0, 0)
    expect(my).toBeCloseTo(5986256.8, 0)
    const [lng, lat] = mercatorToLngLat(mx, my)
    expect(lng).toBeCloseTo(11.39, 9)
    expect(lat).toBeCloseTo(47.27, 9)
  })
})

describe('zoomForResolution', () => {
  it('keeps the ground detail the same at every latitude', () => {
    expect(zoomForResolution(47.27, 5, 512, 17)).toBe(13)
    expect(zoomForResolution(47.27, 40, 512, 17)).toBe(10)
    expect(zoomForResolution(64.15, 5, 512, 17)).toBe(12)
    expect(zoomForResolution(0, 5, 512, 17)).toBe(13)
    expect(zoomForResolution(47.27, 10, 256, 15)).toBe(13)
    expect(zoomForResolution(47.27, 0.01, 512, 15)).toBe(15)
  })
  it('lands between the target and twice the target', () => {
    for (const lat of [0, 30, 47.27, 64.15, 80]) {
      const z = zoomForResolution(lat, 5, 512, 17)
      const res = groundResolution(lat, z, 512)
      expect(res).toBeGreaterThanOrEqual(5)
      expect(res).toBeLessThan(10)
    }
  })
})

describe('tilesForBox', () => {
  it('finds the tiles round Innsbruck', () => {
    const near = tilesForBox(47.27, 11.39, 5, 13)
    expect([near.x0, near.y0, near.cols, near.rows]).toEqual([4353, 2870, 4, 4])
    expect(near.tiles).toHaveLength(16)
    expect(near.tiles[0]).toEqual({ z: 13, x: 4353, y: 2870, col: 0, row: 0 })
    const far = tilesForBox(47.27, 11.39, 40, 10)
    expect([far.x0, far.y0, far.cols, far.rows]).toEqual([542, 357, 4, 4])
  })
  it('wraps across the 180° meridian', () => {
    const plan = tilesForBox(0, 179.99, 40, 10)
    const xs = new Set(plan.tiles.map(t => t.x))
    expect(xs.has(1023)).toBe(true)
    expect(xs.has(0)).toBe(true)
    expect(plan.tiles.every(t => t.x >= 0 && t.x <= 1023)).toBe(true)
    expect(plan.tiles.map(t => t.col)).toContain(plan.cols - 1)
  })
  it('never asks for a row outside the world', () => {
    const plan = tilesForBox(84, 0, 40, 10)
    expect(plan.tiles.every(t => t.y >= 0 && t.y <= 1023)).toBe(true)
  })
})

describe('tileUrl', () => {
  it('fills a template', () => {
    expect(tileUrl('https://t/{z}/{x}/{y}.webp', { z: 13, x: 4355, y: 2872 })).toBe('https://t/13/4355/2872.webp')
    expect(tileUrl('https://e/g/{z}/{y}/{x}.jpg', { z: 14, x: 8710, y: 5744 })).toBe('https://e/g/14/5744/8710.jpg')
  })
})
```

```ts
// test/shadow-terrarium.spec.ts
import { describe, expect, it } from 'vitest'
import { decodeTerrarium } from '../app/utils/shadow/terrarium'

describe('decodeTerrarium', () => {
  it('reads metres out of pixels', () => {
    const heights = decodeTerrarium(new Uint8ClampedArray([
      128, 0, 0, 255,      // sea level
      142, 214, 0, 255,    // 3798 m, the Grossglockner
      127, 255, 128, 255,  // half a metre below the sea
      128, 0, 64, 0        // alpha is ignored
    ]))
    expect(Array.from(heights)).toEqual([0, 3798, -0.5, 0.25])
  })
})
```

- [ ] **Step 2:** Run both. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run both. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(shadow): tile math and the Terrarium height formula`

### Task 9: Sources, the tile store, the grid, the loader

**Files:**
- Create: `app/utils/shadow/demSources.ts`, `app/utils/shadow/demGrid.ts`, `app/utils/shadow/tileStore.ts` (browser), `app/utils/shadow/demLoader.ts` (browser), `plans/2026-12-03__shadow-planner/scripts/measure-tiles.mjs`
- Modify: `public/sw.js` (the `activate` handler's keep list)
- Test: `test/shadow-sources.spec.ts`, `test/shadow-dem-grid.spec.ts`

**Interfaces:**
- Produces:

```ts
// demSources.ts
export interface DemSource {
  id: 'mapterhorn' | 'aws'
  url: string
  tileSize: 256 | 512
  maxZoom: number                               // mapterhorn 16, aws 15
  target: { near: number; far: number }         // metres per pixel, spec 8.1
  assumedBytes: { near: number; far: number }   // spec 8.1, corrected in step 6
  attribution: string
}
export const DEM_SOURCES: DemSource[]           // mapterhorn first, then aws
export interface DemPlan { source: DemSource; near: TilePlan; far: TilePlan }
export const planDem: (lat: number, lng: number, source: DemSource) => DemPlan
export const demUrls: (plan: DemPlan) => { near: string[]; far: string[] }
export const estimateBytes: (plan: DemPlan, missing: { near: number; far: number }) => number
export const formatMegabytes: (bytes: number) => string   // 4_100_000 → '4.1 MB'; below 100_000 → '0.1 MB'

// demGrid.ts
export interface DemGrid {
  data: Float32Array; width: number; height: number
  originX: number; originY: number   // Mercator metres of the top-left corner
  cell: number                       // Mercator metres per cell
  groundScale: number                // ground metres per Mercator metre
  maxHeight: number
}
export const assembleGrid: (plan: TilePlan, tileSize: number, parts: Float32Array[], lat0: number) => DemGrid
export const heightAt: (grid: DemGrid, mx: number, my: number) => number   // bilinear, NaN outside
export const gridExtent: (grid: DemGrid) => [number, number, number, number]   // minX, minY, maxX, maxY

// tileStore.ts
export const DEM_CACHE = 'shadow-dem'
export const IMAGERY_CACHE = 'shadow-imagery'
export const hasTile: (cacheName: string, url: string) => Promise<boolean>
export const getTile: (cacheName: string, url: string, signal?: AbortSignal) => Promise<Blob>
export const cacheBytes: (cacheNames: string[]) => Promise<number>
export const clearCaches: (cacheNames: string[]) => Promise<void>

// demLoader.ts
export const decodeTileImage: (blob: Blob, tileSize: number) => Promise<Float32Array>
export const missingTiles: (plan: DemPlan) => Promise<{ near: number; far: number }>
export const loadDem: (lat: number, lng: number, opts: {
  signal: AbortSignal
  onProgress: (loadedBytes: number, totalBytes: number) => void
}) => Promise<{ near: DemGrid; far: DemGrid; source: DemSource }>
```

Decisions:
- `planDem` picks each ring's zoom with `zoomForResolution(lat, source.target.near | far, source.tileSize, source.maxZoom)` and its tiles with `tilesForBox(lat, lng, NEAR_HALF_KM | FAR_HALF_KM, zoom)`.
- `heightAt`: a point inside the grid's extent but beyond the outermost cell centres reads the nearest cell (clamped). Only a point outside the extent is `NaN`.
- `parts` in `assembleGrid` are in the order of `plan.tiles`. `originX`, `originY` and `cell` come from `plan.z`, `plan.x0`, `plan.y0` and `tileSize`; an `x0` below 0 gives an `originX` west of −180°, which is right for a box across the meridian.
- `getTile`: look in the cache; else `fetch(url, { signal, mode: 'cors' })`, reject on a status that is not 200, `cache.put` a clone, return the blob. Where `caches` does not exist, plain `fetch`.
- `decodeTileImage`: `createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })`, draw to a 2D canvas (`OffscreenCanvas` where it exists, else a `<canvas>`) created with `{ willReadFrequently: true }`, `getImageData`, `decodeTerrarium`. Reject when the bitmap's width is not `tileSize`.
- `loadDem`: for each source in order: plan, download with at most 6 requests at a time, retry a failed tile once, decode, assemble both grids. If any tile still fails, throw away everything of this source and try the next source. If the signal aborts, reject with the `AbortError` at once and do not try the next source. `totalBytes` is `estimateBytes` of the missing tiles; `loadedBytes` adds each blob's `size`.
- `public/sw.js`: add `const SHADOW_CACHES = ['shadow-dem', 'shadow-imagery']` and keep them in the `activate` clean-up next to `CACHE_NAME` and `TILE_CACHE`. Do not add a fetch rule for the tile hosts; the page manages these caches. Do not bump `CACHE_NAME`.

- [ ] **Step 1: Write the failing tests**

```ts
// test/shadow-dem-grid.spec.ts
import { describe, expect, it } from 'vitest'
import { assembleGrid, gridExtent, heightAt } from '../app/utils/shadow/demGrid'
import { tilesForBox } from '../app/utils/shadow/tiles'

// Four 2×2 tiles: each part is filled with its own index × 100.
const plan = { z: 1, x0: 0, y0: 0, cols: 2, rows: 2, tiles: [
  { z: 1, x: 0, y: 0, col: 0, row: 0 }, { z: 1, x: 1, y: 0, col: 1, row: 0 },
  { z: 1, x: 0, y: 1, col: 0, row: 1 }, { z: 1, x: 1, y: 1, col: 1, row: 1 }
] }
const parts = [0, 100, 200, 300].map(h => new Float32Array(4).fill(h))
const C = 2 * Math.PI * 6378137

describe('assembleGrid', () => {
  const grid = assembleGrid(plan, 2, parts, 0)
  it('lays the tiles side by side, north on top', () => {
    expect([grid.width, grid.height]).toEqual([4, 4])
    expect(Array.from(grid.data.slice(0, 4))).toEqual([0, 0, 100, 100])
    expect(Array.from(grid.data.slice(8, 12))).toEqual([200, 200, 300, 300])
    expect(grid.maxHeight).toBe(300)
  })
  it('knows where it lies', () => {
    expect(grid.cell).toBeCloseTo(C / 4, 3)
    expect(grid.originX).toBeCloseTo(-C / 2, 3)
    expect(grid.originY).toBeCloseTo(C / 2, 3)
    expect(grid.groundScale).toBe(1)
    expect(gridExtent(grid)[2]).toBeCloseTo(C / 2, 3)
  })
  it('scales the ground with the latitude', () => {
    expect(assembleGrid(plan, 2, parts, 60).groundScale).toBeCloseTo(0.5, 10)
  })
})

describe('heightAt', () => {
  const grid = assembleGrid(plan, 2, parts, 0)
  const centre = (i: number, j: number) => [grid.originX + (i + 0.5) * grid.cell, grid.originY - (j + 0.5) * grid.cell] as const
  it('reads a cell centre exactly', () => {
    expect(heightAt(grid, ...centre(0, 0))).toBe(0)
    expect(heightAt(grid, ...centre(2, 0))).toBe(100)
    expect(heightAt(grid, ...centre(3, 3))).toBe(300)
  })
  it('blends between centres', () => {
    const [x1, y] = centre(1, 0)
    expect(heightAt(grid, x1 + grid.cell / 2, y)).toBeCloseTo(50, 5)
  })
  it('answers NaN outside', () => {
    expect(heightAt(grid, grid.originX - 1, grid.originY)).toBeNaN()
  })
  it('accepts a real plan', () => {
    const real = tilesForBox(47.27, 11.39, 5, 13)
    const g = assembleGrid(real, 4, real.tiles.map(() => new Float32Array(16).fill(574)), 47.27)
    const [mx, my] = [1267929, 5986256.8]
    expect(heightAt(g, mx, my)).toBe(574)
  })
})
```

```ts
// test/shadow-sources.spec.ts
import { describe, expect, it } from 'vitest'
import { DEM_SOURCES, demUrls, estimateBytes, formatMegabytes, planDem } from '../app/utils/shadow/demSources'

describe('the height sources', () => {
  const [mapterhorn, aws] = DEM_SOURCES
  it('plans two rings round a spot', () => {
    const plan = planDem(47.27, 11.39, mapterhorn!)
    expect(plan.near.z).toBe(13)
    expect(plan.far.z).toBe(10)
    expect(plan.near.tiles).toHaveLength(16)
    expect(demUrls(plan).near[0]).toBe('https://tiles.mapterhorn.com/13/4353/2870.webp')
  })
  it('keeps the tile count small at every latitude', () => {
    for (const lat of [0, 30, 47.27, 64.15, 80]) {
      for (const source of DEM_SOURCES) {
        const plan = planDem(lat, 11.39, source)
        expect(plan.near.tiles.length).toBeLessThanOrEqual(25)
        expect(plan.far.tiles.length).toBeLessThanOrEqual(25)
      }
    }
  })
  it('uses the same zooms for the fallback at half the detail', () => {
    const plan = planDem(47.27, 11.39, aws!)
    expect([plan.near.z, plan.far.z]).toEqual([13, 10])
    expect(demUrls(plan).far[0]).toBe('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/10/542/357.png')
  })
  it('names the download in megabytes', () => {
    const plan = planDem(47.27, 11.39, mapterhorn!)
    const bytes = estimateBytes(plan, { near: 16, far: 16 })
    expect(bytes).toBe(16 * mapterhorn!.assumedBytes.near + 16 * mapterhorn!.assumedBytes.far)
    expect(estimateBytes(plan, { near: 0, far: 0 })).toBe(0)
    expect(formatMegabytes(4_100_000)).toBe('4.1 MB')
    expect(formatMegabytes(40_000)).toBe('0.1 MB')
  })
})
```

- [ ] **Step 2:** Run both. Expected: FAIL.
- [ ] **Step 3:** Implement `demSources.ts` and `demGrid.ts`. Run the tests: PASS.
- [ ] **Step 4:** Implement `tileStore.ts`, `demLoader.ts`, and the `sw.js` change.
- [ ] **Step 5:** Write `plans/2026-12-03__shadow-planner/scripts/measure-tiles.mjs`: for Innsbruck (47.27, 11.39), Zermatt (46.02, 7.75), Chamonix (45.92, 6.87), Hallstatt (47.56, 13.65), Cortina (46.54, 12.14), Vienna (48.21, 16.37), Reykjavik (64.15, −21.94) and Queenstown (−45.03, 168.66), and for both sources, it fetches every tile of `planDem` (importing the plan functions is not possible from `.mjs` without a build, so the script repeats the two formulas and says so in a comment), prints tiles and bytes per ring and the total, and writes `plans/2026-12-03__shadow-planner/measurements/tiles.md`. Wait 100 ms between requests. Run it: `node plans/2026-12-03__shadow-planner/scripts/measure-tiles.mjs`.
- [ ] **Step 6:** Set `assumedBytes` of both sources to the measured mean per tile, rounded up to 5 KB. Update the numbers in spec 8.1 and section 3 if the Innsbruck total differs from 4.1 MB by more than 0.5 MB. Add the script and the measurement file to `CLEANUP.md` (the script stays; the measurement file can go after Phase 2 ships).
- [ ] **Step 7:** `npm test`. Commit: `feat(shadow): height sources, the tile store and the height grid`

### Task 10: The horizon and the day at the spot

**Files:**
- Create: `app/utils/shadow/refraction.ts`, `app/utils/shadow/horizon.ts`, `app/utils/shadow/spotTimeline.ts`
- Test: `test/shadow-horizon.spec.ts`, `test/shadow-timeline.spec.ts`

**Interfaces:**
- Consumes: `DemGrid`, `heightAt` (Task 9); `useSun().getSunPosition`.
- Produces:
  - `apparentUpperLimb(altitude: number): number` (spec 7.5; for `altitude < -2` return `altitude`)
  - `interface Observer { mx: number; my: number; height: number }`
  - `horizonProfile(observer: Observer, grids: DemGrid[], steps?: number): Float32Array` — `grids` finest first; degrees; a direction with no terrain sample at all gets `-90`
  - `horizonAt(profile: Float32Array, azimuth: number): number`
  - `type SpotState = 'sun' | 'shade' | 'down'`
  - `spotStateAt(sun: { altitude: number; azimuth: number }, profile: Float32Array): SpotState`
  - `interface SpotInterval { state: SpotState; start: number; end: number }`
  - `interface SpotDay { intervals: SpotInterval[]; firstSun: number | null; lastSun: number | null; sunMinutes: number }`
  - `buildSpotDay(spanStart: number, spanEnd: number, lat: number, lng: number, profile: Float32Array, stepMs?: number): SpotDay` (default step 60 000)
  - `nextChange(day: SpotDay, t: number): { at: number; to: SpotState } | null`

Test helper, put it in `test/shadow-fixtures.ts` and reuse it in Tasks 11 and 14:

```ts
import type { DemGrid } from '../app/utils/shadow/demGrid'

/** A square grid centred on Mercator (0, 0) at the equator, so ground metres = Mercator metres. */
export const makeGrid = (halfMetres: number, cell: number, heightOf: (x: number, y: number) => number): DemGrid => {
  const n = Math.round((2 * halfMetres) / cell)
  const data = new Float32Array(n * n)
  let maxHeight = -Infinity
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const h = heightOf(-halfMetres + (i + 0.5) * cell, halfMetres - (j + 0.5) * cell)
      data[j * n + i] = h
      if (h > maxHeight) maxHeight = h
    }
  }
  return { data, width: n, height: n, originX: -halfMetres, originY: halfMetres, cell, groundScale: 1, maxHeight }
}
```

- [ ] **Step 1: Write the failing tests**

```ts
// test/shadow-horizon.spec.ts
import { describe, expect, it } from 'vitest'
import { apparentUpperLimb } from '../app/utils/shadow/refraction'
import { horizonAt, horizonProfile } from '../app/utils/shadow/horizon'
import { makeGrid } from './shadow-fixtures'

describe('apparentUpperLimb', () => {
  it('puts the upper edge on a flat horizon at SunCalc\'s sunrise', () => {
    expect(apparentUpperLimb(-0.833)).toBeCloseTo(0.0, 1)
    expect(apparentUpperLimb(0)).toBeCloseTo(0.713, 2)
    expect(apparentUpperLimb(10)).toBeCloseTo(10.355, 2)
  })
  it('leaves a sun far below the horizon alone', () => {
    expect(apparentUpperLimb(-10)).toBe(-10)
  })
})

describe('horizonProfile', () => {
  const near = makeGrid(5_000, 50, () => 500)
  // A wall 1000 m high, everywhere east of 10 km.
  const far = makeGrid(40_000, 200, x => (x >= 10_000 ? 1500 : 500))
  const profile = horizonProfile({ mx: 0, my: 0, height: 0 }, [near, far])

  it('has one value per half degree', () => {
    expect(profile).toHaveLength(720)
  })
  it('sees the wall in the east, lowered by the curve of the earth', () => {
    // atan((1000 - 6.83) / 10000) = 5.672°; the grid edge is blended over one cell.
    expect(horizonAt(profile, 90)).toBeGreaterThan(5.4)
    expect(horizonAt(profile, 90)).toBeLessThan(5.7)
  })
  it('sees open ground in the west, just below level', () => {
    expect(horizonAt(profile, 270)).toBeLessThanOrEqual(0)
    expect(horizonAt(profile, 270)).toBeGreaterThan(-0.5)
  })
  it('sees less of the wall toward the north-east', () => {
    expect(horizonAt(profile, 45)).toBeGreaterThan(3.5)
    expect(horizonAt(profile, 45)).toBeLessThan(4.2)
  })
  it('looks over the wall from high enough', () => {
    const high = horizonProfile({ mx: 0, my: 0, height: 1100 }, [near, far])
    expect(horizonAt(high, 90)).toBeLessThan(0)
  })
  it('wraps round north', () => {
    expect(horizonAt(profile, 360)).toBeCloseTo(horizonAt(profile, 0), 10)
    expect(horizonAt(profile, -90)).toBeCloseTo(horizonAt(profile, 270), 10)
    expect(horizonAt(profile, 90.25)).toBeCloseTo((profile[180]! + profile[181]!) / 2, 10)
  })
  it('is shaded by its own slope', () => {
    // Ground rising to the east at 45°: from the ground you look into the hill.
    const slope = makeGrid(5_000, 50, x => 500 + Math.max(0, x))
    const p = horizonProfile({ mx: 0, my: 0, height: 0 }, [slope])
    expect(horizonAt(p, 90)).toBeGreaterThan(40)
  })
  it('answers for a spot at the very edge of its grid', () => {
    const p = horizonProfile({ mx: 4_990, my: 0, height: 0 }, [near])
    expect(Number.isNaN(horizonAt(p, 90))).toBe(false)
  })
})
```

```ts
// test/shadow-timeline.spec.ts
import { describe, expect, it } from 'vitest'
import { useSun } from '../app/composables/useSun'
import { buildShadowDay } from '../app/utils/shadow/day'
import { buildSpotDay, nextChange, spotStateAt } from '../app/utils/shadow/spotTimeline'

const flat = new Float32Array(720).fill(0)
const walled = new Float32Array(720).fill(10)
const pit = new Float32Array(720).fill(90)
const peak = new Float32Array(720).fill(-2)

describe('spotStateAt', () => {
  it('compares the sun with the terrain in its direction', () => {
    expect(spotStateAt({ altitude: 12, azimuth: 90 }, walled)).toBe('sun')
    expect(spotStateAt({ altitude: 5, azimuth: 90 }, walled)).toBe('shade')
    expect(spotStateAt({ altitude: -5, azimuth: 90 }, walled)).toBe('down')
  })
  it('sees the sun early from a peak', () => {
    expect(spotStateAt({ altitude: -0.9, azimuth: 90 }, peak)).toBe('sun')
  })
})

describe('buildSpotDay', () => {
  const date = new Date('2026-06-21T12:00:00')
  const [lat, lng] = [47.27, 11.39]
  const day = buildShadowDay(date, lat, lng)
  const times = useSun().getSolarTimes(date, lat, lng)

  it('on flat ground agrees with sunrise and sunset', () => {
    const spot = buildSpotDay(day.spanStart, day.spanEnd, lat, lng, flat)
    // Three minutes: one for the sampling step, two for SunCalc's own rounding of the event.
    expect(Math.abs(spot.firstSun! - times.sunrise.getTime())).toBeLessThanOrEqual(180_000)
    expect(Math.abs(spot.lastSun! - times.sunset.getTime())).toBeLessThanOrEqual(180_000)
    expect(spot.sunMinutes).toBeGreaterThan(15 * 60)
    expect(spot.intervals.some(i => i.state === 'shade')).toBe(false)
  })
  it('behind a 10° wall the sun comes later and leaves earlier', () => {
    const spot = buildSpotDay(day.spanStart, day.spanEnd, lat, lng, walled)
    expect(spot.firstSun! - times.sunrise.getTime()).toBeGreaterThan(30 * 60_000)
    expect(times.sunset.getTime() - spot.lastSun!).toBeGreaterThan(30 * 60_000)
    expect(spot.intervals.map(i => i.state)).toEqual(['down', 'shade', 'sun', 'shade', 'down'])
  })
  it('in a pit there is no direct sun', () => {
    const spot = buildSpotDay(day.spanStart, day.spanEnd, lat, lng, pit)
    expect(spot).toMatchObject({ firstSun: null, lastSun: null, sunMinutes: 0 })
  })
  it('covers the span without a gap', () => {
    const spot = buildSpotDay(day.spanStart, day.spanEnd, lat, lng, walled)
    expect(spot.intervals[0]!.start).toBe(day.spanStart)
    expect(spot.intervals.at(-1)!.end).toBe(day.spanEnd)
    for (let i = 1; i < spot.intervals.length; i++) {
      expect(spot.intervals[i]!.start).toBe(spot.intervals[i - 1]!.end)
    }
  })
  it('survives the polar night and the polar day', () => {
    const winter = new Date('2026-12-21T12:00:00')
    const night = buildShadowDay(winter, 78.2, 15.6)
    expect(buildSpotDay(night.spanStart, night.spanEnd, 78.2, 15.6, flat).sunMinutes).toBe(0)
    const summer = buildShadowDay(date, 78.2, 15.6)
    const polarDay = buildSpotDay(summer.spanStart, summer.spanEnd, 78.2, 15.6, flat)
    expect(polarDay.intervals.every(i => i.state === 'sun')).toBe(true)
  })
  it('names the next change', () => {
    const spot = buildSpotDay(day.spanStart, day.spanEnd, lat, lng, walled)
    expect(nextChange(spot, spot.firstSun! + 60_000)).toEqual({ at: spot.intervals[2]!.end, to: 'shade' })
    expect(nextChange(spot, day.spanEnd)).toBeNull()
  })
})
```

- [ ] **Step 2:** Run both. Expected: FAIL.
- [ ] **Step 3:** Implement the three files.
- [ ] **Step 4:** Run both. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(shadow): the horizon round a spot and its hours of sun`

### Task 11: The shadow mask and the worker

**Files:**
- Create: `app/utils/shadow/mask.ts`, `app/workers/shadow.worker.ts` (browser), `app/utils/shadow/engine.ts` (browser)
- Test: `test/shadow-mask.spec.ts`

**Interfaces:**
- Consumes: `DemGrid`, `heightAt`, `apparentUpperLimb`, `horizonProfile`, `spotStateAt`.
- Produces:

```ts
// mask.ts
export interface MaskRequest {
  target: DemGrid; occluders: DemGrid[]   // finest first; may include the target
  sunAzimuth: number; sunAltitude: number // true altitude of the sun's centre, as SunCalc gives it
  size: number                            // cells per edge, over the whole target extent, row 0 north
  height: number                          // metres above the ground
}
export const shadowMask: (request: MaskRequest) => Uint8Array | null   // 255 shade, 0 sun; null when the sun is down

// engine.ts
export interface ShadowEngine {
  setGrids(near: DemGrid, far: DemGrid): Promise<void>
  horizon(observer: { lat: number; lng: number; height: number }): Promise<Float32Array | null>
  mask(request: { ring: 'near' | 'far'; sunAzimuth: number; sunAltitude: number; size: number; height: number }): Promise<Uint8Array | null | undefined>
  mesh(request: TerrainMeshRequest): Promise<TerrainMesh | null>   // Task 14 defines both types
  extent(ring: 'near' | 'far'): [number, number, number, number]
  groundHeight(lat: number, lng: number): Promise<number>
  dispose(): void
}
export const createShadowEngine: () => ShadowEngine
```

Decisions:
- `shadowMask` follows spec 7.6. The march starts 1.5 target cells out, grows 3 % per step, never by less than one cell of the grid being read, and stops when the ray is above `max(occluder.maxHeight)` or leaves the last grid.
- The worker holds the two grids. `setGrids` transfers their buffers; the main thread keeps only the extents. Messages carry an `id`; replies echo it.
- **Latest wins.** `engine.mask()` resolves `undefined` when a newer `mask()` call for the same ring was made before its answer came. The same for `horizon()` (resolves `null`). `setGrids` makes every answer of the old grids resolve as stale.
- If `new Worker(...)` throws, the engine runs the same functions on the main thread, with `size` cut to `MASK_SIZE_DRAG`.
- Worker creation: `new Worker(new URL('../../workers/shadow.worker.ts', import.meta.url), { type: 'module' })`.

- [ ] **Step 1: Write the failing tests**

```ts
// test/shadow-mask.spec.ts
import { describe, expect, it } from 'vitest'
import { horizonProfile } from '../app/utils/shadow/horizon'
import { shadowMask } from '../app/utils/shadow/mask'
import { spotStateAt } from '../app/utils/shadow/spotTimeline'
import { makeGrid } from './shadow-fixtures'

// 5 km × 5 km, 50 m cells, a north-south ridge 1000 m high between x = 500 and 650 m.
const ridge = makeGrid(2_500, 50, x => (x >= 500 && x < 650 ? 1500 : 500))
const at = (mask: Uint8Array, i: number, j: number) => mask[j * 100 + i]
const request = (sunAzimuth: number, sunAltitude: number) =>
  ({ target: ridge, occluders: [ridge], sunAzimuth, sunAltitude, size: 100, height: 0 })

describe('shadowMask', () => {
  it('shades the ground behind a ridge, seen from the sun', () => {
    const morning = shadowMask(request(90, 10))!
    expect(at(morning, 30, 50)).toBe(255)   // 1.5 km west of the ridge
    expect(at(morning, 80, 50)).toBe(0)     // east of it, facing the sun
    const evening = shadowMask(request(270, 10))!
    expect(at(evening, 30, 50)).toBe(0)
    expect(at(evening, 80, 50)).toBe(255)
  })
  it('shortens the shadow as the sun climbs', () => {
    // 1000 m / tan(40°) = 1192 m: 1.5 km west of the ridge is in the sun again.
    expect(at(shadowMask(request(90, 40))!, 30, 50)).toBe(0)
    expect(at(shadowMask(request(90, 40))!, 55, 50)).toBe(255)
  })
  it('lifts a drone out of the shade', () => {
    const lifted = shadowMask({ ...request(90, 10), height: 900 })!
    expect(at(lifted, 30, 50)).toBe(0)
  })
  it('has no mask when the sun is down', () => {
    expect(shadowMask(request(90, -5))).toBeNull()
  })
  it('agrees with the spot state at the same place', () => {
    const [mx, my] = [-2_500 + 30.5 * 50, 2_500 - 50.5 * 50]
    const profile = horizonProfile({ mx, my, height: 0 }, [ridge])
    for (const altitude of [5, 20, 30, 40, 60]) {
      const state = spotStateAt({ altitude, azimuth: 90 }, profile)
      const cell = at(shadowMask(request(90, altitude))!, 30, 50)
      expect(cell === 255 ? 'shade' : 'sun').toBe(state)
    }
  })
  it('resamples to the size asked for', () => {
    const small = shadowMask({ ...request(90, 10), size: 25 })!
    expect(small).toHaveLength(625)
    expect(small[12 * 25 + 7]).toBe(255)
    expect(small[12 * 25 + 20]).toBe(0)
  })
})
```

- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement `mask.ts`. Run: PASS.
- [ ] **Step 4:** Implement the worker and `engine.ts`.
- [ ] **Step 5:** Commit: `feat(shadow): the shadow mask and its worker`

### Task 12: Mountains on the screen

**Files:**
- Create: `app/composables/useShadowTerrain.ts`, `app/components/shadow/ShadowLoadDialog.vue`
- Modify: `app/pages/shadow.vue`, `app/components/shadow/ShadowReading.vue`, `app/components/shadow/ShadowBar.vue` (feed `shade`), `app/components/ApiKeyModal.vue` (the Settings drawer: one new `AccordionItem` section "Saved mountains")

**Interfaces:**
- Consumes: Tasks 8 to 11; `ShadowMapLayers.setMask` (Task 5).
- Produces:

```ts
export type TerrainStatus = 'off' | 'ask' | 'loading' | 'ready' | 'offline' | 'failed' | 'unavailable'
export const useShadowTerrain: (opts: {
  wanted: Ref<boolean>             // level === 'terrain', or the 3D stage is open
  lat: Ref<number>; lng: Ref<number>; height: Ref<number>
  day: Ref<ShadowDay>; instant: Ref<number>; dragging: Ref<boolean>
}) => {
  status: Ref<TerrainStatus>
  missingBytes: Ref<number>
  progress: Ref<{ loaded: number; total: number }>
  spotDay: Ref<SpotDay | null>
  state: Ref<SpotState | null>
  mask: ShallowRef<{ data: Uint8Array; size: number; extent: [number, number, number, number] } | null>
  attribution: Ref<string[]>
  engine: ShallowRef<ShadowEngine | null>
  confirm(): void; decline(): void; retry(): void; cancel(): void
}
```

Behaviour (spec 8.2 and 8.3):
- `wanted` true, or a new spot while wanted: `|lat| > MAX_TILE_LAT` → `unavailable`. Else count the missing tiles. Missing bytes 0, or below `AUTO_LOAD_LIMIT_BYTES` and `navigator.connection?.saveData !== true` → load. Else, `navigator.onLine === false` → `offline`; otherwise `ask`.
- `confirm()` loads. `decline()` sets `status = 'off'` and the page sets `level = 'flat'`. `cancel()` aborts the download and behaves as `decline()`.
- Load failure that is not an abort → `failed`; `retry()` loads again.
- After a load: `engine.setGrids`, then `horizon` for the spot and the height, then `spotDay = buildSpotDay(...)`. `state = spotStateAt(sun at instant, profile)`. A change of `height` asks for a new horizon only. A change of the date rebuilds `spotDay` only.
- The mask: asked for the near ring at `MASK_SIZE_DRAG` while `dragging`, and at `MASK_SIZE_REST` 150 ms after the last change. `undefined` answers are ignored.
- **Every answer is checked against the spot it was asked for** (compare lat and lng) before it is stored. A new spot clears `spotDay`, `state` and `mask` at once.
- `attribution` holds the source's credit while `status === 'ready'`.

The page:
- The step switch is live: choosing Mountains sets `level = 'terrain'`. A remembered `'terrain'` on page load follows the same rules, so it can open the dialog but never downloads by itself above the limit.
- `ShadowLoadDialog.vue` (an `InfoModal`, title `Load the mountains?`): props `open`, `bytes: number` (everything this choice will download), `view3d?: boolean`; emits `confirm`, `decline`. Text of spec section 5, with `formatMegabytes(bytes)` in bold; with `view3d` it adds the strong-device sentence.
- The mask goes to the map: paint `mask.data` into a canvas of `size × size` (shade = `rgba(8, 16, 32, 0.5)`, sun = transparent) and call `layers.setMask({ canvas, extent })`. In Mountains the flat arrow and the sunrise and sunset lines are hidden; the sun line stays.
- `ShadowBar` gets `shade` = the `shade` intervals of `spotDay`.
- `ShadowReading` gets new optional props `terrainStatus`, `spotState`, `spotDay`, `instant`, `missingBytes`, `progress`, and emits `retry`, `cancel`. It shows the lines of spec section 5 and 8.3 for each status.
- `LocationPicker` gets `:extra-attribution="terrain.attribution.value"`.
- Settings: a section "Saved mountains" showing `formatMegabytes(await cacheBytes([DEM_CACHE, IMAGERY_CACHE]))` and a `Clear` button that calls `clearCaches`. The number is read when the section opens.

- [ ] **Step 1:** Implement.
- [ ] **Step 2:** `npm test`. Expected: all pass.
- [ ] **Step 3:** Browser, `http://localhost:4000/shadow`, spot in a deep valley (Hallstatt, 47.5622, 13.6493), date 21 December of the current year. Screenshots into the plan folder, listed in `CLEANUP.md`. Check each line:
  - Choosing Mountains opens the dialog with a number between 2 and 8 MB. `Not now` returns to Flat.
  - `Load` shows the progress line and ends in a state; the bar shows hatched bands; the map shows the shadow mask; the attribution dialog lists Mapterhorn.
  - Dragging the needle updates the state at once and the mask smoothly. The mask sharpens when the needle rests.
  - `Drone 120` gives more sun minutes than `Ground 0`.
  - Reload: no dialog (the tiles are cached), Mountains is ready within about two seconds.
  - DevTools → Network → Offline, reload: Mountains is still ready for this place. Pick a spot 200 km away: `Mountains needs internet the first time for a place.`
  - Network throttled to "Slow 4G": start a load, pick another spot during it. The first place's result never appears on the second spot.
  - DevTools → block `tiles.mapterhorn.com`: the place loads from AWS and the attribution names AWS.
  - Block both hosts: `The height data did not load. Try again.`
  - Latitude 85: `No height data this close to the pole.`
  - Settings shows the saved megabytes; `Clear` sets them to 0.0 MB and the next visit asks again.
  - Phone size 390 × 844: everything still fits one screen.
- [ ] **Step 4:** Commit: `feat(shadow): mountains — sun or shade for the spot, sun hours and the shadow on the map`

### Task 13: Check against reality, then close Phase 2

**Files:**
- Create: `plans/2026-12-03__shadow-planner/measurements/phase-2-validation.md`
- Modify: `AGENTS.md`, `README.md`, `plans/2026-12-03__shadow-planner/CLEANUP.md`

- [ ] **Step 1: Summit heights.** In `shadow.vue`, for this step only, put the engine on `window.__shadowEngine` when `import.meta.dev` is true. In the browser console on `/shadow`, with Mountains ready, read the terrain height through `__shadowEngine.groundHeight(lat, lng)` at the Patscherkofel (47.2086, 11.4606; 2246 m) and the Grossglockner (47.0742, 12.6947; 3798 m). Expected: within 20 m. A larger error means the decode is wrong (colour management, premultiplied alpha): fix `decodeTileImage` before going on. Do this in Chrome and in Safari. Remove the `window` line afterwards.
- [ ] **Step 2: A horizon from a second source.** For Hallstatt, fetch `https://re.jrc.ec.europa.eu/api/v5_3/printhorizon?lat=47.5622&lon=13.6493&outputformat=json` with `curl` into the measurements folder. Compare its horizon heights (one per 7.5°) with `horizonAt(profile, azimuth)`. PVGIS counts azimuth from south; convert. Expected: within 2° in most directions (PVGIS uses a 90 m grid). Write both rows into the validation file.
- [ ] **Step 3: A valley sunrise by eye.** Compare the first sun at Hallstatt on 21 December with one other tool (for example shademap.app or TPE Web, opened by hand). Expected: within 10 minutes. Write the two times into the validation file. If you cannot check this step, say so in the file; do not guess.
- [ ] **Step 4: Speed.** On a real phone if one is connected, else with CPU throttling 4× in DevTools: record the time of `horizon`, of a 192 mask and of a 512 mask (use `performance.now()` round the engine calls, temporarily). Targets: horizon under 300 ms, 192 mask under 120 ms, 512 mask under 800 ms. If the 512 mask misses, set `MASK_SIZE_REST` to 384 and record why. Remove the timing code.
- [ ] **Step 5:** `AGENTS.md`, section Shadow Planner: add the data sources and their credits, the two caches and that the page owns them, "a place is never calculated from a part of its tiles", "latest wins", the decode options and why, and the measured speeds. `README.md`: extend the feature bullet.
- [ ] **Step 6:** `npm test`, `npm run generate`. Run the `rowild-fin-patch` skill. Stop. Tell Robert that Phase 2 is ready, with the three validation numbers.

---

# Phase 3: 3D view

### Task 14: The terrain mesh

**Files:**
- Create: `app/utils/shadow/mesh3d.ts`
- Modify: `app/workers/shadow.worker.ts`, `app/utils/shadow/engine.ts` (the `mesh` request)
- Test: `test/shadow-mesh.spec.ts`

**Interfaces:**
- Produces:

```ts
export interface TerrainMeshRequest {
  ring: 'near' | 'far'
  centre: { lat: number; lng: number }
  segments: number                 // quads per edge
  skirtMetres: number              // 0 for none
  holeHalfKm: number               // 0 for none; quads fully inside ±holeHalfKm of the centre are left out
}
export interface TerrainMesh {
  positions: Float32Array          // km: x east, y up, z south; the centre's ground is the origin
  uvs: Float32Array                // 0…1 over the grid's extent, v = 0 at the north edge
  indices: Uint32Array
}
export const buildTerrainMesh: (grid: DemGrid, request: Omit<TerrainMeshRequest, 'ring'>) => TerrainMesh
```

Decisions:
- The mesh covers the grid's whole extent. Vertex `(i, j)` samples `heightAt` at the matching point (clamped half a cell inside the edge so it is never `NaN`).
- `y = (h - hCentre) / 1000 - d² / (2 * EARTH_RADIUS_M) / 1000`, with `d` the ground distance from the centre in metres and `hCentre = heightAt(grid, centre)`; when the centre is outside the grid, `hCentre` is passed in by the worker from the near ring. Add `baseHeight?: number` to the request for that.
- Skirt: one extra row of vertices round the edge, same x and z, `y` lowered by `skirtMetres / 1000`, with two triangles per edge quad.

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from 'vitest'
import { buildTerrainMesh } from '../app/utils/shadow/mesh3d'
import { makeGrid } from './shadow-fixtures'

const plane = makeGrid(5_000, 50, () => 500)
// A flat-topped hill, so the centre's height is exact.
const mesa = makeGrid(5_000, 50, (x, y) => (Math.hypot(x, y) < 1_000 ? 1500 : 500))
const centre = { lat: 0, lng: 0 }

describe('buildTerrainMesh', () => {
  it('makes a grid of quads', () => {
    const mesh = buildTerrainMesh(plane, { centre, segments: 4, skirtMetres: 0, holeHalfKm: 0 })
    expect(mesh.positions).toHaveLength(25 * 3)
    expect(mesh.uvs).toHaveLength(25 * 2)
    expect(mesh.indices).toHaveLength(16 * 6)
  })
  it('measures in kilometres from the centre, north toward -z', () => {
    const mesh = buildTerrainMesh(plane, { centre, segments: 4, skirtMetres: 0, holeHalfKm: 0 })
    expect(mesh.positions[0]).toBeCloseTo(-5, 1)   // west
    expect(mesh.positions[2]).toBeCloseTo(-5, 1)   // north
    expect(Array.from(mesh.uvs.slice(0, 2))).toEqual([0, 0])
    const mid = 12 * 3
    expect(mesh.positions[mid]).toBeCloseTo(0, 5)
    expect(mesh.positions[mid + 1]).toBeCloseTo(0, 5)
  })
  it('lifts the hill and drops the far ground with the curve of the earth', () => {
    const mesh = buildTerrainMesh(mesa, { centre, segments: 4, skirtMetres: 0, holeHalfKm: 0 })
    expect(mesh.positions[12 * 3 + 1]).toBeCloseTo(0, 2)          // the top is the origin
    // A corner: 1000 m lower and 7.04 km away, so 3.9 m more from the curvature.
    expect(mesh.positions[1]).toBeCloseTo(-1.0039, 3)
  })
  it('adds a skirt round the edge', () => {
    const mesh = buildTerrainMesh(plane, { centre, segments: 4, skirtMetres: 200, holeHalfKm: 0 })
    expect(mesh.positions).toHaveLength((25 + 16) * 3)
    // 16 terrain quads and 16 skirt quads, two triangles each.
    expect(mesh.indices).toHaveLength(192)
  })
  it('leaves a hole for the near ring', () => {
    const full = buildTerrainMesh(plane, { centre, segments: 10, skirtMetres: 0, holeHalfKm: 0 })
    const holed = buildTerrainMesh(plane, { centre, segments: 10, skirtMetres: 0, holeHalfKm: 2 })
    // Quads are 1 km; those fully inside ±2 km are 4 × 4 = 16.
    expect(full.indices.length - holed.indices.length).toBe(16 * 6)
  })
})
```

- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement `mesh3d.ts`, then the worker's `mesh` message (it transfers the three buffers).
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(shadow): terrain mesh from the height grid`

### Task 15: The imagery mosaic

**Files:**
- Create: `app/utils/shadow/imagery.ts`
- Test: `test/shadow-sources.spec.ts` (add a block)

**Interfaces:**
- Produces:

```ts
export const IMAGERY = {
  url: 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2017_3857/default/g/{z}/{y}/{x}.jpg',
  tileSize: 256, maxZoom: 14,
  target: { near: 5, far: 40 },   // metres per pixel; at latitude 47 this gives zoom 14 and 11
  assumedBytes: { near: 13_000, far: 18_000 },
  attribution: 'Imagery: Sentinel-2 cloudless by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2017)'
} as const
export interface ImageryPlan { near: TilePlan; far: TilePlan }
export const planImagery: (lat: number, lng: number) => ImageryPlan
export const imageryUrls: (plan: ImageryPlan) => { near: string[]; far: string[] }
export const planExtent: (plan: TilePlan, tileSize: number) => [number, number, number, number]   // Mercator
/** How the grid's 0…1 uv maps into the mosaic's 0…1 uv: uvMosaic = uvGrid * scale + offset. */
export const uvTransform: (gridExtent: [number, number, number, number], mosaicExtent: [number, number, number, number]) => { scale: [number, number]; offset: [number, number] }
export const drawMosaic: (plan: TilePlan, bitmaps: (ImageBitmap | null)[], tileSize: number) => HTMLCanvasElement   // browser
```

Tests to add: `planImagery(47.27, 11.39)` has `near.z === 14`, `far.z === 11`, 49 tiles each (zooms from `zoomForResolution(lat, target, 256, 14)`); `imageryUrls(...).near[0]` is `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2017_3857/default/g/14/5741/8707.jpg`; `uvTransform([0, 0, 10, 10], [-10, -10, 30, 30])` is `{ scale: [0.25, 0.25], offset: [0.25, 0.5] }` (v runs from the north edge, so the offset in v is `(mosaicMaxY - gridMaxY) / mosaicHeight`); a grid equal to the mosaic gives scale `[1, 1]` and offset `[0, 0]`.

- [ ] **Step 1:** Before writing code, check the source still answers: `curl -s -o /dev/null -w "%{http_code} %{size_download}\n" -H "Origin: https://lightkit.pages.dev" "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2017_3857/default/g/14/5744/8710.jpg"`. Expected: `200` and about 13000. (Checked 2026-12-03: 200, 13200 bytes, CORS echoes the origin.)
- [ ] **Step 2:** Write the tests, see them fail, implement, see them pass.
- [ ] **Step 3:** A missing imagery tile is drawn as a flat `#3a4a3f` square, and the scene still opens. The height data is required; imagery is not.
- [ ] **Step 4:** Commit: `feat(shadow): the imagery mosaic for the 3D view`

### Task 16: The scene

**Files:**
- Create: `app/utils/shadow/scene3d.ts` (browser)
- Modify: `nuxt.config.ts` (`vite.optimizeDeps.include`: nothing new is needed if only `three` and `OrbitControls` are used; add any other three add-on you import)

**Interfaces:**
- Consumes: `TerrainMesh` (Task 14), `drawMosaic`, `uvTransform` (Task 15), `skyDirection` from `app/utils/skyGeometry.ts`, `disposeTree` from `app/utils/sky/dispose.ts`.
- Produces:

```ts
export interface ShadowSceneOptions { canvas: HTMLCanvasElement; coarsePointer: boolean }
export interface RingInput {
  mesh: TerrainMesh
  imagery: HTMLCanvasElement
  uv: { scale: [number, number]; offset: [number, number] }
}
export interface ShadowScene {
  setTerrain(near: RingInput, far: RingInput): void
  setSun(sun: { azimuth: number; altitude: number }): void
  setMask(ring: 'near' | 'far', mask: { data: Uint8Array; size: number } | null): void   // null = no shade layer
  setSpotHeight(metres: number): void          // lifts the marker's "thing" line
  resize(): void
  dispose(): void
}
export const createShadowScene: (options: ShadowSceneOptions) => ShadowScene   // throws without WebGL
```

Decisions (spec section 9):
- `THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' })`, pixel ratio `Math.min(devicePixelRatio, 2)`, sRGB output, clear colour from `app/utils/sky/palette.ts` (`PALETTE.spaceOuter`), as the sky scene.
- One `ShaderMaterial` per ring with uniforms `uImagery`, `uUvScale`, `uUvOffset`, `uShade` (a `DataTexture`, `RedFormat`, `LinearFilter`, `flipY` false), `uHasShade`, `uSunDir`, `uSunDown`. The light formula is the one in spec section 9. Normals from `geometry.computeVertexNormals()`.
- The sky: a vertical gradient that goes from day blue to dusk to night with the sun's altitude. Keep it simple; no atmosphere library.
- The sun: a small disc sprite far along `skyDirection(azimuth, altitude)`, and a thin amber line from the spot toward it. Hidden when the sun is down.
- The marker: a ring and four ticks in the ground plane at the origin, sized in screen terms by scaling with the camera distance, plus a vertical line of the user's height.
- `OrbitControls`: target the origin, `enableDamping: false`, `minDistance 0.3`, `maxDistance 60`, `maxPolarAngle = Math.PI / 2 - 0.05`. Start position: 8 km from the origin, due south, 35° above the ground.
- Render on demand: one `render()` scheduled with `requestAnimationFrame` after a control `change`, after every setter, and after `resize()`. No loop.
- Listen for `webglcontextlost` and rethrow it to the stage through an `onError` option so the stage can show its note.
- `dispose()`: controls, both meshes through `disposeTree`, all textures, the renderer.

- [ ] **Step 1:** Implement.
- [ ] **Step 2:** It is exercised in Task 17. Commit together with Task 17.

### Task 17: The stage and its door

**Files:**
- Create: `app/components/shadow/ShadowStage.vue`
- Modify: `app/pages/shadow.vue`, `app/components/shadow/ShadowReading.vue` (the `3D view` button), `app/components/shadow/ShadowLoadDialog.vue` (already has `view3d`), `app/composables/useShadowTerrain.ts` (`wanted` is also true while the stage is open; a far-ring mask at `MASK_SIZE_REST / 2`)

**Interfaces:**
- Consumes: Tasks 12, 14, 15, 16.
- Produces: `ShadowStage.vue` with props `open: boolean`, `lat`, `lng`, `height`, `day: ShadowDay`, `instant: number`, `live: boolean`, `spotState: SpotState | null`, `spotDay: SpotDay | null`, `engine: ShadowEngine | null`, `mask` and `farMask`; emits `update:open`, `update:instant`, `dragging`, `now`.

Decisions:
- Model the dialog on `app/components/sky/SkyView.vue`: full screen, `data-theme="dark"`, teleported to body, focus handling, Escape closes, Close in the far top corner with the ⓘ beside it, the canvas sized by a `ResizeObserver`.
- `scene3d.ts` is reached only through `import()` and `import type`, when the stage opens. Three.js must stay out of the entry chunk.
- Opening: status `loading` with the text `Building the 3D view…`; ask the engine for the two meshes (near: `segments` 384 on a coarse pointer, else 512, `skirtMetres` 200; far: `segments` 256, `holeHalfKm` = `NEAR_HALF_KM - 0.5`); load the imagery tiles through `getTile(IMAGERY_CACHE, …)` with at most 6 at a time; `drawMosaic`; `setTerrain`; then `ready`. Any throw from the scene → status `no-webgl` with `The 3D view is not available on this device.`
- The bottom strip: `<ShadowBar compact …>` and one state line (`In sun · until 15:10`). They drive the same `instant` as the page.
- The `3D view` button in `ShadowReading`: a named button like the "Sky view" button in `DaySchedule.vue` (same classes, a `Box` or `Mountain` icon from `@lucide/vue`). It is always enabled. On a tap it adds up the missing height bytes and the missing imagery bytes for the place. A total below `AUTO_LOAD_LIMIT_BYTES` opens the stage at once. Otherwise it opens `ShadowLoadDialog` with `view3d` and `bytes` = that total (about 5.5 MB on a new place, about 1.5 MB when Mountains is already loaded there); `Load` loads the heights if needed and then opens the stage.
- The device hint in the dialog, one extra line, when `navigator.deviceMemory <= 4` or `navigator.hardwareConcurrency <= 4`: `This device may be slow in 3D.` It is a hint only; `Load` still works.
- Closing the stage disposes the scene. The page is untouched (rule 7).

- [ ] **Step 1:** Implement.
- [ ] **Step 2:** `npm test`, then `npm run generate`. Check that three.js is not in the entry: `grep -l "WebGLRenderer" dist/_nuxt/*.js` lists a chunk, and that chunk's name does not appear in `dist/index.html` or `dist/shadow/index.html`.
- [ ] **Step 3:** Browser, Hallstatt, 21 December. Screenshots into the plan folder, listed in `CLEANUP.md`. Check each line:
  - `3D view` shows the dialog with the megabytes; `Load` ends in a terrain with a lake, mountains and imagery.
  - The shadow in 3D matches the mask on the 2D map at the same time (compare the shadow line on the lake in both).
  - Dragging the bar in the stage moves the sun and the shadow; closing the stage shows the page at the same time.
  - Orbit, zoom and pan-free turning work with a mouse and with touch emulation. The camera never goes under the ground.
  - With nothing moving, the Performance panel shows no frames being drawn.
  - No crack between the near and the far ring from any angle.
  - Night: the scene is dark, no shade layer, no sun disc.
  - Open and close the stage 10 times: the JS heap returns to within 10 % of the start (Memory panel).
  - DevTools → Rendering → disable WebGL (or pass a canvas with a taken context): the note appears, Close works.
  - Offline with the place loaded: the stage opens.
  - 390 × 844 and 844 × 390: Close and ⓘ are reachable, the bar is usable. Measure the Close icon's centre against its button: under 0.5 px.
- [ ] **Step 4:** Commit: `feat(shadow): the 3D view of the terrain and its calculated shadow`

### Task 18: Close Phase 3

- [ ] **Step 1:** If a real phone is connected, open the stage on it and record frames per second while turning, and the seconds from `Load` to `ready`, in `plans/2026-12-03__shadow-planner/measurements/phase-3-phone.md`. Target: 30 fps while turning, ready within 15 s on a normal connection. If it misses, lower the near `segments` on a coarse pointer to 256 and record it. If no phone is connected, say so in the file.
- [ ] **Step 2:** `AGENTS.md`, section Shadow Planner: add "no three.js shadow map; the mask is the shadow", render on demand, the imagery source and credit, the mesh sizes, and the phone numbers. `README.md`: extend the feature bullet. `BACKLOG.md`: add "basemap.at Orthofoto as sharper 3D imagery inside Austria".
- [ ] **Step 3:** `npm test`, `npm run generate`. Run the `rowild-fin-patch` skill. Stop. Tell Robert that Phase 3 is ready, and ask the open decision of spec section 12: is the Cesium globe still wanted?

---

# Phase 4 (optional): Globe with CesiumJS

Do not start without Robert's yes. The phase begins with a spike, because three facts are not known and they decide everything after: how many megabytes a mountain view really costs, how it runs on a phone, and whether Cesium's own terrain shadows can be shown without lying.

**New on 2026-12-03: a fix for Cesium's shadow bug exists.** `plans/2026-12-03__shadow-planner/cesium-shadow-fix/cesium-9641-offscreen-terrain-shadows.patch` makes terrain outside the view cast its shadow (issue #9641). It passed a controlled test with one synthetic ridge on `cesium` 1.148.1. It is not tested on real terrain and not on a phone; the spike does that. Read `plans/2026-12-03__shadow-planner/cesium-shadow-fix/README.md` (the fix, the test, the nine limits) before Task 19. Product rule 1 stays: the words "in sun" and "in shade" come from `spotStateAt()`.

### Task 19: The spike

**Files (all inside the plan folder; nothing ships):**
- Create: `plans/2026-12-03__shadow-planner/spike-cesium/` (a tiny Vite page), `plans/2026-12-03__shadow-planner/measurements/spike-cesium.md`

- [ ] **Step 1:** Build a one-page Vite app in the spike folder with `cesium` pinned to the newest version. `CesiumWidget` only (no `Viewer`), `requestRenderMode: true`, `shadows: true`, `terrainShadows: ShadowMode.ENABLED`, the clock set by a slider, `scene.requestRender()` after every change. Camera on Hallstatt.
- [ ] **Step 2:** Try two terrain sources and record what works: (a) Mapterhorn through `@macrostrat/cesium-martini` (MIT, keyless); (b) Cesium World Terrain with an ion token that **Robert** creates and pastes into a local, git-ignored `.env.local` (never commit it, never print it).
- [ ] **Step 3:** Measure and write down: gzip size of the Cesium chunk; bytes of `Workers`, `Assets`, `ThirdParty` actually requested on first load (Network panel, cache disabled); megabytes of terrain and imagery for the Hallstatt view until `globe.tilesLoaded`; the same for Zermatt and Innsbruck.
- [ ] **Step 4:** Shadow honesty test, in two rounds. At Hallstatt on 21 December, for five times of day, compare Cesium's drawn shadow at the spot with `spotStateAt()` from Phase 2, at three camera distances (1 km, 5 km, 20 km) and with `shadowMap.maximumDistance` at 5000 and at 20000 (`ShadowMap.MAXIMUM_DISTANCE`). Write a table: agrees or not.
  - Round A: Cesium as it comes from npm. This shows issue #9641.
  - Round B: with the fix. Pin `cesium` to `1.148.1` exactly, run `patch -p3 -d node_modules/@cesium/engine < ../cesium-shadow-fix/cesium-9641-offscreen-terrain-shadows.patch` in the spike folder, start Vite once with `--force`, and set `scene.shadowMap.casterDistance = 30000`. Record also: the number of terrain tiles with and without the fix (`globe._surface._tilesToRender.length`), megabytes loaded, and frames per second on the phone. If `cesium` 1.148.1 is no longer the newest version, try the patch on the newest one too and record whether it applies.
- [ ] **Step 5:** Try the alternative: our near-ring mask as a `SingleTileImageryProvider` layer over the terrain, updated when the slider rests. Record whether it flickers and how long an update takes.
- [ ] **Step 6:** On a real phone: frames per second while turning, seconds to the first complete view, and whether the tab survives five minutes.
- [ ] **Step 7:** Write the recommendation in `spike-cesium.md`: go or no-go, the terrain source, shadows by patched Cesium, by Cesium as it is, or by our mask, and the real megabyte numbers for the dialog. Add the spike folder and its `node_modules` to `CLEANUP.md`. Stop and show Robert.

### Tasks 20 to 23: outline, to be detailed after the spike

These are fixed by what GEO-MOVER taught (research section 5) and by the spec (section 10). Their exact code decisions wait for the spike's numbers.

- **Task 20: Cesium in the build, lazily.** `cesium` pinned exactly. If the spike chose the patched shadows: copy the patch to `patches/cesium-9641-offscreen-terrain-shadows.patch` and apply it from `postinstall` with a script `scripts/patch-cesium.mjs` that runs `patch -p3 -N -d node_modules/@cesium/engine`, stops the install with a clear message when the patch does not apply, and does nothing when it is already applied. A unit test reads `node_modules/@cesium/engine/Source/Scene/ShadowMap.js` and expects the text `casterDistance`. A script `scripts/copy-cesium-assets.mjs` copies `Workers`, `Assets`, `ThirdParty`, `Widgets` into `public/cesium/` (git-ignored, run from `postinstall`). `window.CESIUM_BASE_URL = '/cesium/'` is set just before `await import('cesium')` inside the stage. **No `manualChunks` rule.** Test after `npm run generate`: no file under `dist/**/*.html` and no entry chunk mentions the Cesium chunk; Cloudflare Pages limits hold (no file over 25 MiB, under 20,000 files).
- **Task 21: `ShadowGlobe.vue`.** A second full-screen stage behind a `Globe` button. `CesiumWidget` with every default layer off, the terrain source the spike chose, imagery EOX. The widget reference is stored at once; a cancelled flag is checked after every await; "wait for tiles" has a 20 s timeout; `renderError` and `webglcontextlost` show the stage's note; `destroy()` on close.
- **Task 22: Time, sun and the honest shadow.** `clock.currentTime` from `instant` (`JulianDate.fromDate`), `clock.shouldAnimate = false`, `scene.requestRender()` on every change. The state line is `spotStateAt()`. Shadows as the spike decided.
- **Task 23: The dialog, the service worker, the docs.** The load dialog names the measured megabytes, "needs internet all the time" and "needs a strong device". `sw.js` must not cache `/cesium/**`, the Cesium chunk, or any ion host. With ion: the ion logo in the stage and the credit in the attribution; the token restricted to `lightkit.pages.dev` with `assets:read` only. `AGENTS.md`, `README.md`, fin-patch.

---

# Phase 5 (optional): Weather

Independent of Phases 2 to 4. Read spec section 13 and `plans/2026-12-03__shadow-planner/research/weather-overlay.md` first.

Three parts. Each is useful by itself.

| Part | Source | Key | Shows |
|---|---|---|---|
| **Sky line** (Tasks 24, 25) | Open-Meteo forecast | none | the cloud forecast at the spot **for the chosen time**: hourly, 16 days |
| **Weather map** (Task 26) | the app's existing layers: OpenWeather tiles, and the wind field | the OpenWeather key from the settings drawer (wind: none) | clouds, rain, wind, pressure and temperature of **now** on the shadow map |
| **meteoblue sky line** (Task 27) | meteoblue Forecast API, package `clouds-3h` | the user's own meteoblue key | low cloud and fog probability for the chosen time: 3-hour steps, 7 days |

Not built: **meteoblue map tiles.** They need a paid Maps API plan (Enterprise, 200 credits per tile, no caching). Task 28 puts the facts into `BACKLOG.md`.

### Task 24: Sky math

**Files:**
- Create: `app/utils/shadow/sky.ts`, `test/fixtures/open-meteo-sky.json`
- Modify: `app/utils/shadow/constants.ts`
- Test: `test/shadow-sky.spec.ts`

**Interfaces:**
- Produces, in `constants.ts`: `SKY_CLEAR_BELOW = 30`, `SKY_BLOCKED_FROM = 70`, `SKY_FOG_PROBABILITY = 50`, `SKY_FOG_VISIBILITY_M = 1000`, `SKY_CACHE_MS = 3_600_000`, `SKY_CACHE_SPOTS = 20`, `SKY_DEBOUNCE_MS = 400`, `SKY_METEOBLUE_CACHE_MS = 21_600_000`, `SKY_METEOBLUE_SPOTS = 5`.
- Produces, in `sky.ts`:

```ts
export type SkySource = 'open-meteo' | 'meteoblue'
export interface SkySample {
  start: number                   // epoch ms, the first instant of the step
  end: number                     // epoch ms, the first instant after the step
  low: number | null              // cloud cover in percent, 0 to 100
  mid: number | null
  high: number | null
  total: number | null
  fogProbability: number | null   // percent
  visibility: number | null       // metres
}
export interface SkySeries { source: SkySource; fetchedAt: number; samples: SkySample[] }
export type SkyVerdict = 'clear' | 'mixed' | 'blocked'
export interface SkyReading { verdict: SkyVerdict; blocking: number; fog: boolean; sample: SkySample; source: SkySource }

export function sampleAt(series: SkySeries, instant: number): SkySample | null
export function skyReading(series: SkySeries, instant: number): SkyReading | null
export function skyText(reading: SkyReading): string
export function parseOpenMeteo(json: unknown, fetchedAt: number): SkySeries
export function spotKey(lat: number, lng: number): string
export function openMeteoSkyUrl(lat: number, lng: number): string
```

Rules that the tests pin:
- `sampleAt`: the sample with `start <= instant < end`. Outside every sample: `null`. Never the nearest one (Review Focus 7).
- `blocking` is the cloud that hides the sun: `max(low, mid)` when both are numbers; else `low` when it is a number; else `total`; when `total` is no number either, `skyReading` gives `null`. High cloud alone does not block.
- `verdict`: `blocking < SKY_CLEAR_BELOW` is `clear`; `blocking >= SKY_BLOCKED_FROM` is `blocked`; between them `mixed`.
- `fog`: `fogProbability >= SKY_FOG_PROBABILITY`, or `visibility < SKY_FOG_VISIBILITY_M`.
- `skyText`: `Clear sky likely`, `Sun on and off` or `Sun unlikely`; then ` · cloud N %` with the rounded `blocking`; then ` · fog likely` when `fog`.
- `parseOpenMeteo`: `hourly.time` holds Unix seconds; each sample is one hour. A value that is not a finite number becomes `null`; percentages are clamped to 0 to 100. A variable that is missing counts as all `null`. It throws an `Error` whose message starts with `open-meteo` when `hourly.time` is not an array, or when a present array has another length than `time`.
- `spotKey`: both numbers with `toFixed(2)`, joined by a comma.

- [ ] **Step 1: Make the fixture.** Copy `plans/2026-12-03__shadow-planner/research/open-meteo-sky-sample.json` (a real answer of 2026-12-03 for 47° N, 11° E) to `test/fixtures/open-meteo-sky.json` and cut every array in `hourly` to its first 48 entries.

- [ ] **Step 2: Write the failing test** `test/shadow-sky.spec.ts`:

```ts
import { describe, expect, it } from 'vitest'
import fixture from './fixtures/open-meteo-sky.json'
import { openMeteoSkyUrl, parseOpenMeteo, sampleAt, skyReading, skyText, spotKey } from '../app/utils/shadow/sky'
import type { SkySample, SkySeries } from '../app/utils/shadow/sky'

const H = 3_600_000
const T0 = Date.UTC(2026, 11, 3, 12)
const sample = (over: Partial<SkySample> = {}): SkySample => ({
  start: T0, end: T0 + H, low: 0, mid: 0, high: 0, total: 0, fogProbability: null, visibility: 20000, ...over
})
const series = (...samples: SkySample[]): SkySeries => ({ source: 'open-meteo', fetchedAt: T0, samples })

describe('sampleAt', () => {
  const s = series(sample(), sample({ start: T0 + H, end: T0 + 2 * H, low: 80 }))
  it('finds the step that holds the instant', () => {
    expect(sampleAt(s, T0)?.low).toBe(0)
    expect(sampleAt(s, T0 + H - 1)?.low).toBe(0)
    expect(sampleAt(s, T0 + H)?.low).toBe(80)
  })
  it('gives null outside the forecast, never the nearest step', () => {
    expect(sampleAt(s, T0 - 1)).toBeNull()
    expect(sampleAt(s, T0 + 2 * H)).toBeNull()
    expect(sampleAt(series(), T0)).toBeNull()
  })
})

describe('skyReading', () => {
  const at = (over: Partial<SkySample>) => skyReading(series(sample(over)), T0)
  it('takes the larger of low and mid cloud as the blocking cloud', () => {
    expect(at({ low: 20, mid: 55, high: 100, total: 100 })?.blocking).toBe(55)
  })
  it('falls back to low, then to total, then to nothing', () => {
    expect(at({ low: 40, mid: null, total: 90 })?.blocking).toBe(40)
    expect(at({ low: null, mid: null, total: 90 })?.blocking).toBe(90)
    expect(at({ low: null, mid: null, total: null })).toBeNull()
  })
  it('draws the lines at 30 and 70', () => {
    expect(at({ low: 29 })?.verdict).toBe('clear')
    expect(at({ low: 30 })?.verdict).toBe('mixed')
    expect(at({ low: 69 })?.verdict).toBe('mixed')
    expect(at({ low: 70 })?.verdict).toBe('blocked')
  })
  it('knows fog from a probability or from the visibility', () => {
    expect(at({ fogProbability: 50 })?.fog).toBe(true)
    expect(at({ fogProbability: 49 })?.fog).toBe(false)
    expect(at({ visibility: 999 })?.fog).toBe(true)
    expect(at({ visibility: 1000 })?.fog).toBe(false)
    expect(at({ visibility: null })?.fog).toBe(false)
  })
  it('has no reading outside the forecast', () => {
    expect(skyReading(series(sample()), T0 + 17 * 24 * H)).toBeNull()
  })
})

describe('skyText', () => {
  const text = (over: Partial<SkySample>) => skyText(skyReading(series(sample(over)), T0)!)
  it('says it in a few words', () => {
    expect(text({ low: 12 })).toBe('Clear sky likely · cloud 12 %')
    expect(text({ low: 50 })).toBe('Sun on and off · cloud 50 %')
    expect(text({ low: 80, visibility: 400 })).toBe('Sun unlikely · cloud 80 % · fog likely')
  })
})

describe('parseOpenMeteo', () => {
  it('reads a real answer', () => {
    const s = parseOpenMeteo(fixture, T0)
    expect(s.source).toBe('open-meteo')
    expect(s.fetchedAt).toBe(T0)
    expect(s.samples).toHaveLength(48)
    expect(s.samples[0].end - s.samples[0].start).toBe(H)
    expect(s.samples[1].start).toBe(s.samples[0].end)
    for (const x of s.samples) {
      for (const v of [x.low, x.mid, x.high, x.total]) expect(v === null || (v >= 0 && v <= 100)).toBe(true)
    }
  })
  it('turns an odd value into null and clamps percentages', () => {
    const s = parseOpenMeteo({ hourly: {
      time: [1796256000], cloud_cover: [140], cloud_cover_low: [null],
      cloud_cover_mid: ['x'], cloud_cover_high: [-3], visibility: [500]
    } }, T0)
    expect(s.samples[0]).toMatchObject({
      start: 1796256000000, end: 1796256000000 + H,
      total: 100, low: null, mid: null, high: 0, visibility: 500, fogProbability: null
    })
  })
  it('counts a missing variable as unknown', () => {
    const s = parseOpenMeteo({ hourly: { time: [1796256000], cloud_cover: [40] } }, T0)
    expect(s.samples[0]).toMatchObject({ total: 40, low: null, mid: null, high: null, visibility: null })
  })
  it('throws on an answer without hours or with ragged arrays', () => {
    expect(() => parseOpenMeteo({}, T0)).toThrow(/^open-meteo/)
    expect(() => parseOpenMeteo(null, T0)).toThrow(/^open-meteo/)
    expect(() => parseOpenMeteo({ hourly: { time: [1, 2], cloud_cover: [1] } }, T0)).toThrow(/^open-meteo/)
  })
})

describe('spotKey and the URL', () => {
  it('rounds the spot to two decimals, so that near spots share one answer', () => {
    expect(spotKey(47.12341, 11.98768)).toBe('47.12,11.99')
  })
  it('builds the keyless Open-Meteo URL', () => {
    expect(openMeteoSkyUrl(47.12341, 11.98768)).toBe(
      'https://api.open-meteo.com/v1/forecast?latitude=47.1234&longitude=11.9877' +
      '&hourly=cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,visibility' +
      '&forecast_days=16&timeformat=unixtime&timezone=UTC'
    )
  })
})
```

- [ ] **Step 3:** Run `npx vitest run test/shadow-sky.spec.ts`. Expected: FAIL, `sky` cannot be resolved.
- [ ] **Step 4:** Add the constants and write `sky.ts` to the interfaces and rules above.
- [ ] **Step 5:** Run the test again. Expected: PASS. Then `npm test`: all pass.
- [ ] **Step 6:** Commit: `feat(shadow): read a cloud forecast and say what it means for the sun`

### Task 25: The Sky line (Open-Meteo, no key)

**Files:**
- Create: `app/composables/useShadowSky.ts`
- Modify: `app/components/shadow/ShadowReading.vue`, `app/components/shadow/AboutShadow.vue`, `app/pages/shadow.vue`

**Interfaces:**
- Consumes: Task 24; `usePersistedRef`; `extraAttribution` of Task 4.
- Produces:

```ts
export type SkyStatus = 'off' | 'loading' | 'ready' | 'none' | 'error'
export function useShadowSky(opts: {
  lat: Ref<number>; lng: Ref<number>; instant: Ref<number>
}): {
  enabled: Ref<boolean>                    // persisted as 'shadow-sky', default false
  status: ComputedRef<SkyStatus>
  reading: ComputedRef<SkyReading | null>
  retry(): void
}
```

  - `ShadowReading.vue` gets props `skyStatus: SkyStatus`, `skyText: string`, `skySource: SkySource | null` and emits `update:sky-enabled` (boolean) and `sky-retry`.

Decisions:
- **Off by default.** With `enabled` false the page sends no weather request. Anything stored that is not `true` counts as `false`. Restore on mount.
- When `enabled`: fetch `openMeteoSkyUrl(lat, lng)` each time `spotKey(lat, lng)` changes, `SKY_DEBOUNCE_MS` after the last change. One `AbortController`; a new request aborts the old one, and an answer for an old `spotKey` is dropped (Review Focus 4).
- Memory cache: a `Map` from `spotKey` to `SkySeries`, valid for `SKY_CACHE_MS` after `fetchedAt`, at most `SKY_CACHE_SPOTS` entries (the oldest goes first). No `localStorage` for Open-Meteo answers.
- `status`: `off` when not enabled; `error` when the last fetch for this spot failed (network, a status that is not 200, or a parse error); `loading` while a fetch runs and no valid series exists; `none` when `skyReading(series, instant)` is `null`; else `ready`.
- The fetch is wrapped: it never throws into the page and it never changes or delays `sun`, `shadow` or the Mountains state (Review Focus 8).
- The Sky row in `ShadowReading.vue`, a `.row-kv` under the shadow lines, label `Sky`:
  - `off`: a text button `Show the cloud forecast` (emits `update:sky-enabled`, `true`).
  - `loading`: `Loading the forecast…`
  - `ready`: `skyText`, then the source as a link in secondary type: `Open-Meteo` → `https://open-meteo.com/`, or `meteoblue` → `https://www.meteoblue.com/` (Task 27).
  - `none`: `No forecast for this time`
  - `error`: `No forecast (no connection)` and a text button `Retry` (emits `sky-retry`).
  - In every state but `off`: a small icon button at the row's end, tooltip `Hide the cloud forecast` (emits `update:sky-enabled`, `false`). Its icon is centred exactly; measure it.
  - When the sun is down the whole row is hidden: a cloud changes nothing about a shadow at night.
- `shadow.vue`: while `enabled`, add `Cloud forecast: Open-Meteo (CC BY 4.0)` to the map's `extraAttribution`.
- `AboutShadow.vue`, one more paragraph: `The Sky line is a forecast for the hour of the chosen time. It is a second opinion: "in sun" only means that no mountain hides the sun. There is no forecast for a past day or for more than 16 days ahead.`

- [ ] **Step 1:** Write `useShadowSky.ts`, the row, and the wiring in `shadow.vue`.
- [ ] **Step 2:** `npm test`. Expected: all pass.
- [ ] **Step 3:** Browser, `http://localhost:4000/shadow`, at 390 × 844 and 1440 × 900, light and dark. Save screenshots to `plans/2026-12-03__shadow-planner/screenshots/phase-5-sky-*.png` and add them to `CLEANUP.md`. Check each line:
  - Fresh profile: the Network panel shows **no** request to `api.open-meteo.com` until `Show the cloud forecast` is tapped.
  - After the tap the row shows a text such as `Sun on and off · cloud 50 %` and the link `Open-Meteo`. The choice survives a reload.
  - Dragging the needle changes the text without a new request. Picking a new spot sends one request.
  - A date 17 days ahead: `No forecast for this time`. Yesterday: the same.
  - DevTools "Offline", new spot: `No forecast (no connection)`; the arrow, the sun line and the reading are unchanged. Back online, `Retry` brings the text.
  - Ten fast spot picks: one request leaves after the last pick, or the older ones are cancelled.
  - The page still fits one phone screen at 390 × 844 with the Sky row shown. **If it does not, stop and show Robert the screenshot.** Do not shrink other parts by your own decision.
  - The attribution dialog lists `Cloud forecast: Open-Meteo (CC BY 4.0)` only while the forecast is on.
- [ ] **Step 4:** Commit: `feat(shadow): an optional cloud forecast for the chosen time`

### Task 26: The weather map on the shadow map

The Solar Planner's map already draws weather layers (OpenWeather tiles for clouds, rain, pressure and temperature; the wind field from Open-Meteo). The shadow page gets the same button, with its own stored choice.

**Files:**
- Modify: `app/components/LocationPicker.vue`, `app/pages/shadow.vue`

**Interfaces:**
- Produces, both optional so `solar.vue` needs no change:
  - prop `weatherStorageKey?: string`, default `'weather-layer'`. It is the key that `LocationPicker` gives to `usePersistedRef` for the active layer.
  - emit `(e: 'weather-layer', id: string | null): void`, fired after the restore on mount and at every change of the active layer.
- `shadow.vue` now passes `:weather="true"`, `weatherStorageKey="shadow-weather-layer"` and `:apiKey="apiKey"` (from `useApiKey()`, restored on mount as `solar.vue` does).

Decisions:
- The shadow page's layer choice is stored as `dpt:shadow-weather-layer`, default none. The Solar Planner's `dpt:weather-layer` is never read or written by the shadow page.
- The layer strength comes from the shared `useWeatherOverlay()` settings, as on the solar page.
- **Honest time.** These layers show the weather of now. While a layer is on and the needle is not live, a chip lies over the map: `Weather map shows now`. The chip sits top centre, under the floating search row, on a glass pill, `.t-label`, `pointer-events: none`. It is centred exactly; measure it.
- Draw order stays: weather at `zIndex: 5`, the shadow mask at 6, the sun line and the arrow at 8, the marker at 10.
- Shift-click and long press give the wind reading while the Wind layer is on, as on the solar page.
- Without an OpenWeather key the menu behaves as on the solar page: Wind works, the tile layers ask for the key.

- [ ] **Step 1:** Make the changes.
- [ ] **Step 2:** `npm test`. Expected: all pass.
- [ ] **Step 3:** Browser, with an OpenWeather key in the settings drawer (Robert's browser profile, or ask Robert to run this step). Screenshots to `plans/2026-12-03__shadow-planner/screenshots/phase-5-map-*.png`, rows in `CLEANUP.md`. Check each line:
  - `/shadow`: turn Clouds on. The clouds are drawn; in Mountains the shadow mask is still readable over them.
  - Drag the needle: the chip `Weather map shows now` appears. Tap `Now`: it goes.
  - Reload: Clouds is still on at `/shadow`.
  - `/solar`: its layer choice is the one it had before; change it; go back to `/shadow`: Clouds is still on there.
  - Without a key: Wind works on `/shadow`; a tile layer asks for the key.
  - The chip's centre equals the map's centre line, under 0.5 px.
  - The attribution dialog names the weather source while a layer is on.
- [ ] **Step 4:** Commit: `feat(shadow): the weather map on the shadow map, with its own choice`

### Task 27: meteoblue for the Sky line (the user's own key)

meteoblue gives what Open-Meteo does not: a fog probability, and its own model for the Alps. The free key holds about 1,250 requests in its one year, so the app asks meteoblue **only on a tap**.

**This task waits for Robert** (permission 3): he creates a free key at meteoblue and pastes it into the settings drawer of his own browser. The agent never sees the key. If the account offers "Origin/Referrer protection", Robert allows `https://lightkit.pages.dev` and `http://localhost:4000`.

**Files:**
- Create: `app/composables/useMeteoblueKey.ts`, `test/fixtures/meteoblue-clouds-3h.json`
- Modify: `app/utils/shadow/sky.ts`, `test/shadow-sky.spec.ts`, `app/composables/useShadowSky.ts`, `app/components/ApiKeyModal.vue`, `app/layouts/default.vue`, `app/components/shadow/ShadowReading.vue`, `app/components/shadow/AboutShadow.vue`

**Interfaces:**
- Produces:
  - `useMeteoblueKey()`: the same shape as `useApiKey()` (`apiKey`, `restore`, `setApiKey`, `clearApiKey`), `localStorage` key `METEOBLUE_API_KEY`, `useState` key `meteoblue-api-key`.
  - `meteoblueSkyUrl(lat: number, lng: number, key: string): string` → `https://my.meteoblue.com/packages/clouds-3h?lat=<4 decimals>&lon=<4 decimals>&format=json&apikey=<encodeURIComponent(key)>`.
  - `parseMeteoblue(json: unknown, fetchedAt: number): SkySeries` with `source: 'meteoblue'`. It reads the 3-hour block of the answer: `lowclouds` → `low`, `midclouds` → `mid`, `highclouds` → `high`, `totalcloudcover` → `total`, `fog_probability` → `fogProbability`, `visibility` → `visibility`. It throws an `Error` whose message starts with `meteoblue` on an answer without that block.
  - `useShadowSky` returns two more members: `meteoblue: { available: ComputedRef<boolean>; status: Ref<'idle' | 'loading' | 'refused' | 'empty' | 'error'>; ask(): void }`.

Not verified, because no key was at hand on 2026-12-03 (research file, "Not verified"). **The first real answer decides**, not this plan:
- the name of the 3-hour block (expected: `data_3h`) and the format of its `time` entries;
- whether a time stamp names the start or the end of its 3 hours (read https://docs.meteoblue.com/en/weather-apis/forecast-api/overview and write the answer as a comment in `parseMeteoblue`);
- the status codes for a refused key and for used-up credits.

Decisions:
- A request leaves only when the user taps `Ask meteoblue` in the Sky row. The button shows when a key is stored and the forecast is on.
- The answer is cached in `localStorage` under `dpt:shadow-sky-meteoblue`: a JSON object from `spotKey` to `SkySeries`, at most `SKY_METEOBLUE_SPOTS` spots, each valid for `SKY_METEOBLUE_CACHE_MS`. A stored value that does not parse, or has the wrong shape, is ignored (Review Focus 6).
- While a valid meteoblue series for the spot has a sample for `instant`, the Sky line uses it and names `meteoblue` as the source, beside the text (meteoblue terms 9.05: a visible reference close to the data). Else the line uses Open-Meteo.
- meteoblue's status under the row, only when it is not `idle`: `refused` → `meteoblue did not accept the key`; `empty` → `meteoblue has no requests left`; `error` → `No answer from meteoblue`. The Open-Meteo line stays in each case.
- The URL holds the key: never log it, never put it into an error text or a screenshot of the Network panel.
- `ApiKeyModal.vue`: a second field `meteoblue key (optional)` under the OpenWeather key, with the same save and clear behaviour, fed from `default.vue`. Its help text sits behind the modal's ⓘ: `With a meteoblue key the Sky line can ask meteoblue for low cloud and fog. A free key holds about 1,250 requests in one year, so LightKit asks only when you tap "Ask meteoblue". The key stays in this browser.`
- `AboutShadow.vue`: add `meteoblue answers in steps of three hours, for seven days.`

- [ ] **Step 1:** Add tests for `meteoblueSkyUrl` (4 decimals; a key `a b&c` arrives as `a%20b%26c`) and run them: FAIL. Implement: PASS.
- [ ] **Step 2:** Build `useMeteoblueKey.ts` and the settings field. Browser: save a dummy key `test`, reload, it is still there; clear it; the OpenWeather key is untouched in both steps.
- [ ] **Step 3 (with Robert):** Robert saves his key and taps `Ask meteoblue` at 47° N, 11° E. Copy the **response body** from the Network panel into `test/fixtures/meteoblue-clouds-3h.json`. Before saving, search the body for the key; it must not be inside. Cut the arrays to 16 entries.
- [ ] **Step 4:** Write the `parseMeteoblue` tests against the fixture (16 samples; each 3 hours long; `source` `meteoblue`; `low` and `fogProbability` are numbers from 0 to 100; a broken answer throws `/^meteoblue/`). FAIL, implement, PASS.
- [ ] **Step 5:** Finish `useShadowSky` and the row. `npm test`: all pass.
- [ ] **Step 6:** Browser, with Robert: one tap sends one request; a second tap within 6 hours at the same spot sends none; the row names `meteoblue`; a time 8 days ahead falls back to Open-Meteo; with the dummy key `test` the row says `meteoblue did not accept the key` and the Open-Meteo line stays.
- [ ] **Step 7:** Commit: `feat(shadow): ask meteoblue for low cloud and fog with your own key`

### Task 28: Close Phase 5

- [ ] **Step 1:** `AGENTS.md`, section Shadow Planner: add product rule 9 of the spec; the three weather parts and their sources; the stored keys (`dpt:shadow-sky`, `dpt:shadow-weather-layer`, `dpt:shadow-sky-meteoblue`, `METEOBLUE_API_KEY`); "meteoblue only on a tap"; "the weather map shows now and says so"; `LocationPicker`'s `weatherStorageKey` and `weather-layer`.
- [ ] **Step 2:** `README.md`: one feature bullet for the cloud forecast and the weather map on the Shadow Planner; in Requirements, name the optional meteoblue key beside the OpenWeather key.
- [ ] **Step 3:** `BACKLOG.md`, two new items, each with a pointer to `plans/2026-12-03__shadow-planner/research/weather-overlay.md`: "meteoblue cloud map for the chosen time (needs a meteoblue Maps API plan: Enterprise, 200 credits per tile, tiles may not be cached)" and "OpenWeather cloud map for the chosen time (Weather Maps 2.0, layer `CL`, needs the Developer plan)".
- [ ] **Step 4:** `npm test`, `npm run generate`. Run the `rowild-fin-patch` skill. Stop. Tell Robert that Phase 5 is ready to look at.

---

## Self-review notes

- Spec coverage: section 3 → Phases 1 to 4; section 4 rules → Task 7 (copied to `AGENTS.md`) and enforced in Tasks 6, 12, 17; section 5 → Tasks 6, 12, 17; section 6 → Tasks 3, 6; section 7 → Tasks 2, 8, 9, 10, 11; section 8 → Tasks 9, 12; section 9 → Tasks 14 to 17; section 10 → Tasks 19 to 23; section 11 → every task and Task 13; section 13 (weather) → Tasks 24 to 28, rule 9 → Tasks 25 and 28.
- Names used across tasks: `FlatShadow`, `ShadowDay`, `TilePlan`, `DemSource`, `DemPlan`, `DemGrid`, `Observer`, `SpotState`, `SpotDay`, `MaskRequest`, `ShadowEngine`, `TerrainMeshRequest`, `TerrainMesh`, `ImageryPlan`, `ShadowMapLayers`, `ShadowScene`, `TerrainStatus`, `SkySample`, `SkySeries`, `SkyReading`, `SkyStatus`.
