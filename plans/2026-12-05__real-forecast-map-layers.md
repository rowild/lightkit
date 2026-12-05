# Real forecast map layers (Open-Meteo and MET Norway) replace the drawn sky

Written 2026-12-05. Branch `feat/weather-forecast-map` (not merged yet, so the fix goes on it).
Working files: [plans/2026-12-05__real-forecast-map-layers/](2026-12-05__real-forecast-map-layers/).

## Why

Robert's test (screenshot 2026-12-05): the drawn clouds, rain and snow cover the whole world when
zoomed out, and rain and snow appear everywhere at once. Cause: the drawn layer knows only
8 × 8 = 64 forecast points per view; at zoom 2 one point stands for about 2,000 km. More points
cost more Open-Meteo calls. This cannot be made accurate.

## Decisions (Robert, 2026-12-05)

- Remove the drawn layer. Use real forecast maps from **both** Open-Meteo and MET Norway, with a
  switch between them. "Off" in the weather menu stays the general off.
- Menu: **3 entries** (Clouds, Rain, Snow; forecast, one at a time), each with a colour key.
  The switch "Open-Meteo | MET Norway" shows under the weather button. MET Norway has no snow,
  so Snow is grey there. The OpenWeather "now" maps stay, after a thin divider.
- Open-Meteo's map library is GPL-2.0, so LightKit gets a GPL-2.0 LICENSE file (accepted with
  the choice; separate commit, easy to undo).

## Facts (checked 2026-12-05, files in `research/`)

- **Open-Meteo:** package `@openmeteo/weather-map-layer` 0.3.3 (2026-12-02), GPL-2.0, ESM,
  worker + wasm via `new URL(…, import.meta.url)`. OpenLayers adapter
  `addOpenLayersProtocolSupport(ol)` → `createRasterSource(omUrl)` (a `DataTile` source for a
  `WebGLTile` layer). No key. Data on `https://openmeteo.s3.amazonaws.com/data_spatial/`.
  `ecmwf_ifs/latest.json`: run 2026-12-05T00Z, 145 valid times up to 2026-12-20 (hourly, then
  3 h, then 6 h). Variables: `cloud_cover`, `precipitation`, `snowfall_water_equivalent`; `rain`
  and `snowfall` are derived by the library. File per hour:
  `ecmwf_ifs/YYYY/MM/DD/HHMMZ/YYYY-MM-DDTHHMM.om` (run folder, valid-time file; both answer 206).
  Rain and snow need `delta_time_hours` (`deltaTimeHoursAt`). Colours: `getColorScale(variable,
  dark)`. Without cross-origin isolation it still works (copies data to the worker).
- **MET Norway (yr.no):** `https://tiles.yr.no/met/available.json` lists datasets; each dataset's
  `available.json` gives hourly `times[]` with `{z}/{x}/{y}` png/webp templates, maxzoom 5,
  about 2.5 days ahead. No key, CC BY 4.0, identify by Origin (browser does it). Rain
  (`precipitation-amount`): a colour picture, black = no rain, white = no data
  (table: #91E4FF 0.03, #5ED7FF 0.05, #00AAFF 0.2, #0080FF 1, #0055FF 5, #7A0087 15 mm/h).
  Clouds (`cloud-area-fraction`, list under `/met/`): data picture, R = cloud % × 2. **Right now
  every cloud tile answers 404** (beta service). The app must say so, not show a bare map.

## Design

- `app/utils/forecastMap.ts` (pure, tested): layer ids `fc-clouds | fc-rain | fc-snow`, sources
  `open-meteo | met-norway`, nearest time step, Open-Meteo file URL, MET list parsing, which layer
  a source has, the colour keys.
- `app/utils/metNorwayTiles.ts` (browser): an `ImageTile` source whose loader recolours MET
  pictures: rain black/white → see-through; clouds R → white with alpha.
- `app/composables/useForecastMap.ts`: fetches and caches (15 min) the time lists of the chosen
  source; gives the tile address for the chosen time, or a reason ("No forecast for this time",
  "MET Norway forecasts 2 days ahead").
- `LocationPicker.vue`: the three menu entries (icons `Cloudy`, `CloudRainWind`,
  `Snowflake`), a divider, the OpenWeather entries renamed "Clouds now", "Rain now". The source
  switch for the forecast maps (own stored choice `forecast-map-source`); Wind keeps its
  Open-Meteo | OpenWeather switch (the Sky line follows that one). A colour key under the switch.
  Tile errors → note "MET Norway has no cloud map right now". Attribution by source.
- Remove the `sky` entry and its drawing code from the map. `app/utils/skyLayer.ts` and its test
  stay unused, listed in CLEANUP (no deletion without Robert's yes). A stored `sky` choice reads
  as Off.
- Settings slider: one entry per new layer.

## Tasks

1. Plan; install the package (exact version); Vite: exclude it from pre-bundling.
2. `forecastMap.ts` + tests.
3. MET tile source + `useForecastMap`.
4. Map wiring, menu, switch, key, notes, attribution, settings slider; remove the drawn sky.
5. Browser check (1440 × 900 light, 390 × 844 dark): world zoom and zoom 7; rain only where it
   rains; snow distinct; time change = new map; MET clouds 404 note; centred texts; no console
   errors.
6. LICENSE (GPL-2.0) commit; docs, CHANGELOG 0.0.31; tests; build; commit (no push).

## Result (2026-12-05, 09:20)

Tasks 1 to 6 done on `feat/weather-forecast-map`, released as 0.0.31 (not pushed).

Found on the way:
- The library's own `rain` stayed empty with ECMWF (it also takes off `showers`):
  own `RAIN_RULE` in front. Drizzle under 0.2 mm/h painted a pale film: hidden.
- The first Open-Meteo tiles take seconds on a cold start (12–21 s in the headless test
  browser, 2–3 s cached): the note "Loading forecast map…". Each needle step loaded its own
  hour: the map now waits until the needle rests (350 ms).
- MET Norway's cloud tiles are partly 404 (Central Europe): note "… has gaps right now".

Browser check `scripts/check.mjs` (log `logs/check-3.log`), 1440 × 900 light and 390 × 844
dark, Shadow and Solar, real network: all lines as expected; source names centred (0, 0), the
note centred (0.36, −0.01); menu, switch and key fit the phone map; no console errors.
`scripts/menu.mjs`: with a key the menu shows the divider and the "now" entries.
354 tests pass; `npm run generate` exits 0 (worker and wasm in the build).
