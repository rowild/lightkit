# Shadow Planner: design

Written 2026-12-03. The plan that builds this is
`plans/2026-12-03__shadow-planner.md`. The facts behind the choices are in
`plans/2026-12-03__shadow-planner/research.md`.

## 1. Why

A pilot or photographer asks one question: **"Will there be shadow when we want
to be there?"** The Solar Planner answers when the sun is up. It does not know
that a mountain stands between the sun and the spot. In a valley the sun can
arrive two hours after sunrise.

## 2. The idea in three sentences

The answer is a **calculation on height data**, not a picture: from the spot,
look toward the sun, and check whether terrain is in the way. Every level of
the tool shows this one answer in a richer way. The 3D views draw the
calculated shadow; they never decide it.

Reason: every 3D engine uses a shadow map, and a shadow map only knows what the
camera sees. CesiumJS turns a shaded valley sunlit when you zoom in (issue
#9641). A tool that plans a shoot must not do that.

## 3. The ladder: start simple, offer more

| Step | Name on screen | What you get | Download | Needs |
|---|---|---|---|---|
| 1 | **Flat** | Sun direction, shadow arrow and shadow length for a thing of your height, on the 2D map | 0 MB | nothing; works offline |
| 2 | **Mountains** | "In sun" or "in shade" for the spot at the chosen time, the sun hours of the whole day, and the mountain shadows painted on the 2D map | about 4 MB per new place (the app shows the real number) | internet once per place; then offline |
| 3 | **3D view** | The same terrain and the same shadows as a 3D scene you can turn | about 1.5 MB more per new place, plus 0.16 MB of code once | a device with WebGL; a strong phone or a computer |
| 4 (optional) | **Globe** | A CesiumJS globe with streamed terrain, free flight | about 9 MB of code and files once, then an estimated 15 to 20 MB per place (the spike measures it) | internet all the time, a strong device |

Rules for the ladder:

- The page opens on **Flat**. A chosen step is remembered (`dpt:shadow-level`),
  but a remembered step never downloads by itself (see 8.2).
- Before any download above 0.5 MB the tool **asks**, and the question names the
  **number of MB for this place**, that internet is needed, and for 3D and
  Globe that a strong device is needed.
- Step 4 is decided after step 3 ships (plan, Phase 4). It starts with a spike
  that measures size, speed and shadow correctness on a real phone.
- **Weather is not a step of the ladder.** It is an optional side part
  (section 13, plan Phase 5) that works with every step, also with Flat.

## 4. Product rules

These bind the tool. Task 7 copies them into `AGENTS.md`.

1. **The answer is calculated, never rendered.** "In sun" and "in shade" come
   from `spotStateAt()`. No 3D engine's shadow map may decide them.
2. **One sun.** Sun azimuth and altitude come from `useSun().getSunPosition()`.
   The day bar's span and its segments come from `getSolarSegments()`. The tool
   must never disagree with the Solar Planner's Day Schedule.
3. **One height.** The user sets one number: the height of the thing at the
   spot, 0 to 120 m (`dpt:shadow-height`, default 2). In Flat it is the object
   that casts the arrow. In Mountains it is the height above the ground that
   wants sun: 0 is the ground, 120 is a drone at the legal ceiling.
4. **No download without a number.** See section 3.
5. **Say what the tool does not know.** Flat does not know mountains. Mountains
   does not know trees, buildings, clouds or terrain farther than 40 km. The
   times are good to a few minutes. This text lives behind the ⓘ button, as all
   secondary text does.
6. **It shares the launch site.** The spot is `dpt:lat` / `dpt:lng`, the same
   one the Solar Planner uses. Picking a spot here moves it there too.
7. **The 3D stage explores; it never moves the page.** Same rule as the sky
   view. Turning the camera changes nothing outside the stage.
8. **Every data source is credited** in the map's attribution dialog while it
   is in use.
9. **Weather is a second opinion, never a part of the answer.** "In sun" and
   "in shade" speak about mountains only. The Sky line is a forecast from a
   named source for a named hour. The two never merge into one sentence, the
   weather never delays or changes the shadow answer, and nothing is asked
   from a weather service before the user turns it on. A weather map that
   shows "now" says so when the needle is at another time.

## 5. The screen

Route `/shadow`. `definePageMeta({ fitViewport: true })`. Title
`Shadow Planner // LightKit`.

Phone, top to bottom (one screen, no scrolling):

1. **Shadow day bar** (`ShadowBar.vue`). A glass panel like Day Schedule.
   - Header row (`.row-kv`): label "Shadow day"; value: the chosen time in
     `.t-num`, and a "Now" button that shows only when the time is not live.
   - Track: the same segments and colour classes as Day Schedule. In Mountains,
     a hatched band lies over every interval where the sun is up but the spot
     is in terrain shade.
   - A needle the user drags. `role="slider"`, arrow keys move 5 minutes,
     Page Up and Page Down move 60, Home and End jump to the span's ends.
     `aria-valuetext` is the time, for example "14:35".
2. **Map** (`LocationPicker.vue` with `weather` off; Phase 5 turns the weather
   button on, section 13). Search, date and coordinates float on it as on the
   solar page. Shadow layers:
   - Flat: an amber line from the spot toward the sun, a dark arrow for the
     shadow drawn to true ground length, and two thin dashed lines toward
     sunrise and sunset.
   - Mountains: the same sun line, and the shadow mask as a translucent dark
     layer over the near ring.
3. **Reading card** (`ShadowReading.vue`).
   - Flat, sun up: `Sun 243° WSW · 14° up` and `Shadow 7.2 m toward 63° ENE`.
   - Flat, shadow longer than 2 km: `Shadow over 2 km toward 63° ENE`.
   - Sun down: `The sun is down.`
   - Mountains: the state in large type, `In sun`, `In shade` or
     `The sun is down`; then `Sun here 09:42 to 15:10 · 5 h 28 min`; then the
     next change, `Shade begins 15:10`. A day with no direct sun reads
     `No direct sun here today`.
   - The height control: chips `Ground 0`, `Person 2`, `Tree 15`, `Drone 120`
     and a number field, 0 to 120 m.
   - The step switch: a radio group `Flat | Mountains`, and a named button
     `3D view` beside it (a door, like "Sky view").
   - One ⓘ button opens `InfoModal` "About the Shadow Planner" with rule 5.

From `lg`: the map takes the left 7 columns; the bar and the reading card stack
in the right 5 columns, as on the solar page.

**The load dialog** (`InfoModal`, title "Load the mountains?"):

> Mountains needs the height data for this place: about **4.1 MB**. It needs
> internet now. After that this place works offline.

Buttons `Load` and `Not now`. For the 3D view the text adds: `The 3D view adds
about 1.5 MB and needs a strong phone or a computer.` The number is computed
for the place (8.1). While loading, the reading card shows
`Loading mountains · 1.2 of 4.1 MB` and a `Cancel` button.

**The 3D stage** (`ShadowStage.vue`): a full-screen dialog like `SkyView.vue`.
`data-theme="dark"`. Close in the far top corner, ⓘ beside it. At the bottom:
the Shadow day bar in its `compact` form and the state line. The canvas shows
the terrain, the spot marker lying flat on the ground, the sun's direction as a
line and a disc, and the calculated shadow. Escape closes it.

## 6. Time

- `instant` is one epoch-millisecond value. It always lies inside the day
  bar's span (the nadir before to the nadir after, from `getSolarSegments`).
- On today's date it starts at now and follows the clock (`live`), like the
  Day Schedule needle. Dragging the needle ends `live`. "Now" restores it.
- On any other date it starts at solar noon (`sunTimeFor`), not live.
- Changing the date keeps the mode: today is live, another date is noon.
- Times are shown in the device's time zone, as everywhere in LightKit.

## 7. The math

All of it is plain TypeScript in `app/utils/shadow/`, with no Vue, no three.js
and no browser API, so it runs under the node tests.

### 7.1 Constants (`constants.ts`)

| Name | Value | Meaning |
|---|---|---|
| `EARTH_RADIUS_M` | 6371008.8 | mean radius, for curvature and bearings |
| `MERCATOR_RADIUS_M` | 6378137 | Web Mercator sphere |
| `REFRACTION_K` | 0.13 | terrestrial refraction coefficient |
| `SUN_RADIUS_DEG` | 0.267 | half the sun's disc |
| `SUN_DOWN_ALT_DEG` | -0.833 | SunCalc's sunrise altitude |
| `MAX_FLAT_SHADOW_M` | 2000 | longer arrows are capped and say "over 2 km" |
| `HEIGHT_MIN_M` / `HEIGHT_MAX_M` / `HEIGHT_DEFAULT_M` | 0 / 120 / 2 | the height control |
| `NEAR_HALF_KM` / `FAR_HALF_KM` | 5 / 40 | half the edge of the two height rings |
| `HORIZON_STEPS` | 720 | one horizon value per 0.5° |
| `AUTO_LOAD_LIMIT_BYTES` | 500000 | below this a download needs no question |
| `MASK_SIZE_DRAG` / `MASK_SIZE_REST` | 192 / 512 | mask cells per edge |

### 7.2 Flat (`flat.ts`)

- Shadow bearing = `(sunAzimuth + 180) % 360`.
- Shadow length = `height / tan(altitude)` for altitude above 0.
- Altitude at or below `SUN_DOWN_ALT_DEG`: the sun is down, no shadow.
- Altitude between `SUN_DOWN_ALT_DEG` and 0, or a length above
  `MAX_FLAT_SHADOW_M`: length is `MAX_FLAT_SHADOW_M` and `capped` is true.
- `destination(lat, lng, bearing, metres)` is the great-circle formula on
  `EARTH_RADIUS_M`. It gives the arrow's end point.

### 7.3 Height grids (`tiles.ts`, `terrarium.ts`, `demGrid.ts`)

- Tiles are Web Mercator XYZ. Height in metres from a Terrarium pixel:
  `R * 256 + G + B / 256 - 32768`.
- Two rings round the spot: **near**, a box of ±5 km at about 5 to 10 m per
  pixel, and **far**, a box of ±40 km at about 40 to 80 m per pixel.
- The zoom is chosen per latitude so the ground detail stays the same and the
  tile count stays between 9 and 25 per ring:
  `zoom = floor(log2(C * cos(lat) / (tileSize * targetMetres)))`, with
  `C = 2π * MERCATOR_RADIUS_M`. At Innsbruck with Mapterhorn that is 13 and 10.
- A `DemGrid` is a mosaic of whole tiles, kept in Web Mercator. Cell `(i, j)`
  has its centre at `originX + (i + 0.5) * cell`, `originY - (j + 0.5) * cell`.
  Ground metres = Mercator metres × `groundScale`, where
  `groundScale = cos(lat of the spot)`. Over 80 km this error is far below the
  error of the height data.
- `heightAt()` is bilinear between cell centres. Beyond the outermost centres but inside the extent it reads the nearest cell. Outside the extent it answers `NaN`.

### 7.4 The horizon (`horizon.ts`)

For each of 720 directions, march outward from the spot and keep the highest
elevation angle of the terrain:

```
angle(d) = atan2( hTerrain(d) - hObserver - d² * (1 - REFRACTION_K) / (2 * EARTH_RADIUS_M), d )
```

- `hObserver` = terrain height at the spot + the user's height.
- `d` starts at 1.5 near-ring cells (in ground metres) and grows by 1.5 % per
  step, never by less than one cell of the grid being read. It ends where the
  far ring ends.
- Read the near ring while the point is inside it, the far ring outside it.
- A direction `azimuth` (0 north, 90 east) moves the point by
  `d * sin(az) / groundScale` in Mercator x and `d * cos(az) / groundScale` in
  Mercator y.
- `horizonAt(profile, azimuth)` interpolates linearly between two directions
  and wraps at 360°.

### 7.5 Sun or shade (`refraction.ts`, `spotTimeline.ts`)

- The sun's upper edge as seen, from the true altitude of its centre:
  `t = altitude + SUN_RADIUS_DEG`, then
  `apparentUpperLimb = t + 1.02 / tan(t + 10.3 / (t + 5.11)) / 60`
  (Sæmundsson, angles in degrees). At `altitude = -0.833` this is 0.0, so a
  flat horizon gives SunCalc's own sunrise.
- State at a moment:
  - `sun` when `apparentUpperLimb(altitude) > horizonAt(profile, azimuth)`;
  - else `down` when `altitude <= SUN_DOWN_ALT_DEG`;
  - else `shade`.
- The day: one state per minute over the span, merged into intervals.
  `firstSun`, `lastSun` and `sunMinutes` come from the `sun` intervals.

### 7.6 The shadow mask (`mask.ts`)

For a time, one byte per cell over a whole ring: 255 shade, 0 sun. For each
cell, march toward the sun's azimuth. The ray's height at distance `d` is

```
hRay(d) = hCell + height + d * tan(apparentUpperLimb) + d² * (1 - REFRACTION_K) / (2 * EARTH_RADIUS_M)
```

The cell is in shade when the terrain is above the ray at any step. The march
stops early when the ray is above the highest terrain in every ring. The mask
uses the same angle as 7.5, so the mask at the spot and the state of the spot
agree. With the sun down there is no mask.

The mask runs in a Web Worker, 192 cells per edge while the needle moves and
512 at rest.

## 8. Data

### 8.1 Sources (`demSources.ts`, `imagery.ts`)

| Use | Source | URL | Tile | Target m/px near / far | Assumed KB per tile near / far |
|---|---|---|---|---|---|
| Heights, first choice | Mapterhorn | `https://tiles.mapterhorn.com/{z}/{x}/{y}.webp` | 512 px WebP | 5 / 40 | 95 / 170 |
| Heights, fallback | AWS Terrain Tiles | `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png` | 256 px PNG | 10 / 80 | 100 / 150 |
| 3D imagery | EOX Sentinel-2 cloudless 2017 | `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2017_3857/default/g/{z}/{y}/{x}.jpg` | 256 px JPEG, targets 5 and 40 m per pixel, max zoom 14: zoom 14 near and 11 far at latitude 47 | – | 13 / 18 |

The download estimate for a place is `missing tiles × assumed KB`, where
"missing" means not yet in the tool's cache. Task 9 measures real places and
corrects the assumed sizes.

Credits (shown in the attribution dialog while in use):

- `Terrain © Mapterhorn and its sources · mapterhorn.com/attribution`
- `Terrain: Mapzen Terrain Tiles on AWS · github.com/tilezen/joerd`
- `Imagery: Sentinel-2 cloudless by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2017)`

### 8.2 Loading

- Tiles are stored by the page in the Cache API: cache `shadow-dem` for
  heights, `shadow-imagery` for imagery. The service worker does not intercept
  these hosts; it only must not delete the two caches.
- A place is "loaded" when every tile of its two rings is in the cache.
- Entering Mountains, or picking a new spot in Mountains:
  1. compute the tile list and the missing bytes;
  2. missing bytes 0, or below `AUTO_LOAD_LIMIT_BYTES`: load without asking;
  3. else show the load dialog with the number. `Not now` leaves the tool on
     Flat for this place.
- If `navigator.connection?.saveData` is true, always ask when anything is
  missing.
- One failed tile is retried once. If Mapterhorn still fails, the whole place
  is loaded again from the fallback source. A place is never calculated from a
  part of its tiles.
- A new spot aborts the running download and every running calculation. Late
  results are dropped.

### 8.3 Failure and odd places

| Case | What the user sees |
|---|---|
| Offline, place not loaded | `Mountains needs internet the first time for a place.` The tool stays on Flat. |
| Both sources fail | `The height data did not load. Try again.` with a `Try again` button. Flat keeps working. |
| Latitude beyond ±84° | Mountains and 3D are not offered: `No height data this close to the pole.` |
| Polar night, polar day | The bar and the reading still work. The polar note is `useSun().getPolarExplanation()`. |
| No WebGL, or the 3D scene throws | `The 3D view is not available on this device.` in the stage, with Close. |
| Stored height or step is not valid | Clamped to 0–120, or reset to `flat`. |
| Sea, lakes | Heights at or below 0 are normal values. |

### 8.4 Storage honesty

Settings gets a line `Saved mountains: 12.3 MB` with a `Clear` button. It
empties the two caches. Nothing else is deleted.

## 9. The 3D scene (step 3)

Three.js, already in the project, imported only when the stage opens (like the
sky view).

- Units: 1 scene unit = 1 km. x east, y up, z south. The sun's direction is
  `skyDirection(azimuth, altitude)` from `app/utils/skyGeometry.ts`.
- Two meshes built by `buildTerrainMesh()` in the worker: the near ring
  (385 vertices per edge on a coarse pointer, 513 otherwise) and the far ring
  (257 per edge) with a hole where the near ring lies. The near ring has a
  skirt 200 m deep so no gap shows. Far vertices drop by the earth's curvature.
- One shader material per mesh: imagery texture × light, where
  `light = mix(0.55, 1.0, max(dot(normal, sunDir), 0.0)) * mix(1.0, 0.45, shade)`
  and `shade` is the mask of 7.6 as a texture with linear filtering. With the
  sun down the whole scene is multiplied by 0.35.
- **No three.js shadow map.** The mask is the shadow. This is rule 1, and it is
  also cheaper on a phone.
- The spot marker lies flat on the ground (ring and ticks), never a
  camera-facing sprite.
- Camera: `OrbitControls`, target the spot, start 8 km south of it and 35°
  above the ground, distance 0.3 to 60 km, never below the ground.
- **Render on demand**: on a control change, a new mask, a new sun, a resize.
  No animation loop while nothing moves.
- `dispose()` frees every geometry, texture and the renderer.

## 10. The Globe (step 4, optional, CesiumJS)

Scope, if the spike says go:

- A second full-screen stage, `ShadowGlobe.vue`, behind a button `Globe`.
- CesiumJS loaded with `import('cesium')` inside the stage only. No manual
  chunk. Its `Workers`, `Assets`, `ThirdParty`, `Widgets` folders are copied to
  `public/cesium/` by a script, and stay out of the service-worker precache.
- `CesiumWidget`, `requestRenderMode: true`, the clock set from `instant`,
  `scene.requestRender()` after every change.
- The reading in the stage is still `spotStateAt()` (rule 1). Cesium's own
  terrain shadows are decoration and are labelled so, or they are replaced by
  our mask draped as an imagery layer. The spike decides which.
- Since 2026-12-03 there is a third way: Cesium's own shadows **with our fix**
  for issue #9641 (`cesium-shadow-fix/cesium-9641-offscreen-terrain-shadows.patch`,
  read `cesium-shadow-fix/README.md`). In a controlled test the patched Cesium
  drew the shadow of a ridge outside the view correctly, and the end of the
  shadow was right to ±0.6° of sun height. Real terrain and a phone are not
  tested yet; the spike does that. The fix costs more terrain tiles (in the
  test: twice as many when looking straight down, a quarter more in a slanted
  view), and it is a patch that we must carry with a pinned Cesium version.
- Terrain source: decided by the spike (ion with a token, or Mapterhorn through
  a keyless provider). With ion: its logo, no offline cache, and the monthly
  quota of the whole account.

See also section 13 (weather), which is not part of the ladder.

## 11. Testing

- Unit tests under node for every file in `app/utils/shadow/` except the
  browser glue (`tileStore.ts`, `demLoader.ts`, `engine.ts`, `mapLayers.ts`,
  `scene3d.ts`, the worker). Synthetic grids: a plane, a wall, a ridge.
- A check against reality in the browser (Task 13): two summit heights, and one
  valley sunrise compared with a second tool.
- Browser checks at 390 × 844, 844 × 390 and 1440 × 900, in light and dark.
  Anything centred is measured (under 0.5 px).

## 12. Open decisions for Robert

1. **Is step 4 (Cesium) wanted after step 3 ships?** Recommended: decide after
   seeing step 3 on a phone. The plan keeps Phase 4 ready, starting with a
   measuring spike.
2. **Imagery in the 3D view.** Default: EOX Sentinel-2 cloudless 2017 (10 m per
   pixel, CC BY 4.0, offline allowed). Sharper for Austria later: basemap.at
   Orthofoto (CC BY 4.0). This goes into `BACKLOG.md`, not into this plan.
3. **meteoblue: point data only, or also its map?** Asked for on 2026-12-03:
   "Optional weather overlay (openweather, meteoblue)". The check showed that
   meteoblue's map tiles are not in the free plan (Enterprise only, from
   100 EUR a month, 200 credits per tile, no caching). Planned (A): meteoblue
   gives the Sky line with the user's own free key; the weather **map** comes
   from OpenWeather and shows now. Alternative (B): also build the meteoblue
   cloud map for the chosen time, for users who have a meteoblue Maps key.
   Recommended: A. B can not be tested without such a key.
4. **Should the Cesium fix go into the app?** Only if Phase 4 is built and the
   spike confirms it on real terrain. Offering it to the Cesium project is in
   `BACKLOG.md` under "Nice to have / nice to do".

## 13. Weather (optional, plan Phase 5)

Facts and sources: `research/weather-overlay.md`.

### 13.1 What the user gets

| Part | Source | Key | Time |
|---|---|---|---|
| **Sky line** in the reading card | Open-Meteo forecast | none | the hour of the chosen time; 16 days ahead |
| **Weather map** on the shadow map | OpenWeather tiles (clouds, rain, pressure, temperature) and the wind field, as on the solar page | the OpenWeather key of the settings drawer; wind needs none | **now** only |
| **meteoblue Sky line** | meteoblue Forecast API, package `clouds-3h` | the user's own meteoblue key | the 3 hours of the chosen time; 7 days ahead |

Why this split: a pilot who plans tomorrow 15:00 needs the forecast **for
15:00**. Only point forecasts give that for free. The free map tiles of
OpenWeather show the present state. meteoblue's map can show a chosen time, but
it is a paid product.

### 13.2 The Sky line

- Off until the user taps `Show the cloud forecast` (`dpt:shadow-sky`, default
  off). Before that the page asks no weather service.
- The text has three parts: a verdict, the cloud number, and fog when likely.
  `Clear sky likely · cloud 12 %`, `Sun on and off · cloud 50 %`,
  `Sun unlikely · cloud 80 % · fog likely`. The source is named beside it.
- The cloud number is the cloud that hides the sun: the larger of low and
  middle cloud. High cloud alone does not count. If a source gives only the
  total cloud, that is used.
- Limits: under 30 % is "clear", from 70 % is "unlikely", between is "on and
  off". Fog: a fog probability from 50 %, or a visibility under 1000 m.
- No forecast for the chosen time: `No forecast for this time`. The line never
  shows another hour instead.
- No connection: `No forecast (no connection)` with `Retry`. The shadow answer
  is not touched.
- The row is hidden while the sun is down.
- One request per spot (rounded to 0.01°, about 1 km), kept one hour in memory.

### 13.3 The weather map

- The shadow map gets the weather button of the solar page. Its choice is
  stored by itself (`dpt:shadow-weather-layer`, default none), so the two pages
  never change each other's choice.
- The layers lie under the shadow mask and under the sun line.
- While a layer is on and the needle is not live, a chip says
  `Weather map shows now`.

### 13.4 meteoblue

- A second, optional key in the settings drawer (`METEOBLUE_API_KEY` in
  `localStorage`; it stays in the browser).
- The free key holds about 1,250 requests in its one year. So LightKit asks
  meteoblue only when the user taps `Ask meteoblue`, and keeps the answer for
  6 hours per spot (`dpt:shadow-sky-meteoblue`).
- A valid meteoblue answer wins over Open-Meteo for the Sky line, and the row
  names meteoblue beside the data, as its terms ask.
- It adds a real fog probability. Its steps are 3 hours, its range 7 days.
- meteoblue map tiles: not built (open decision 3).

### 13.5 Credits

- Open-Meteo: `Cloud forecast: Open-Meteo (CC BY 4.0)` in the attribution
  dialog while the forecast is on, and the link beside the Sky line.
- OpenWeather: as on the solar page.
- meteoblue: the name and link beside the Sky line.
