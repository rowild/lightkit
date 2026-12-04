# Weather forecast map, Carto key, and a new name for the Shadow Planner

Written 2026-12-04, in away mode. Branch `feat/weather-forecast-map` (from `main`, 5f96e33).
Working files: [plans/2026-12-04__weather-forecast-map/](2026-12-04__weather-forecast-map/).

## Goal

The Shadow Planner answers "is there sun or shadow at this spot at this time, maybe in
3 days?". The map's weather showed only **now**. After this plan:

1. The map draws **clouds that look like clouds, falling rain and falling snow** for the
   **chosen time** (needle on the Shadow page, chosen date and time on the Solar page).
2. The **wind** layer also follows the chosen time.
3. A **switch "Open-Meteo / OpenWeather"** picks where this forecast comes from.
4. All layers the Solar Planner already has (Wind, Clouds, Rain, Pressure, Temperature from
   OpenWeather tiles) stay, on both pages.
5. A **Carto key** field in Settings. Without a key the "Day" and "Night" maps are hidden.
6. The tool gets a **better name**.

## Facts this rests on (checked 2026-12-03 and 2026-12-04)

- OpenWeather free plan: Weather Maps 1.0 tiles = now only. Weather Maps 2.0 (forecast tiles)
  = Developer plan, 140 GBP a month. The free 5 day / 3 hour point forecast is included.
  Free limits: 60 calls a minute, 1,000,000 a month.
  ([pricing](https://openweathermap.org/full-price.md))
- Open-Meteo: no key, hourly, 16 days, many points in one request, counted per point
  (5,000 an hour). CC BY 4.0. No map tiles for OpenLayers.
- Carto: since 25 September 2026 raster tiles need `?key=`. Without a key every tile is an
  "API KEY REQUIRED" picture (`screenshots/carto-no-key-tile.png`). Free: 5 million tiles a
  month, non-commercial. Credit "© OpenStreetMap contributors, © CARTO".
  ([FAQ](https://docs.carto.com/faqs/carto-basemaps))

## Design

### Data: `app/utils/weatherForecast.ts` (pure, node-tested)

- `WeatherSource = 'open-meteo' | 'openweather'`.
- `ForecastPoint`: lat, lon and series over time: `times` (ms), `cloud` (%), `rain` (mm/h),
  `snow` (mm/h water), `windSpeed`, `gust` (km/h), `windDir` (degrees, from).
- Open-Meteo: one request for an 8 × 8 grid of the visible map,
  `hourly=cloud_cover,precipitation,snowfall,wind_speed_10m,wind_direction_10m,wind_gusts_10m`,
  `start_date`/`end_date` = the chosen UTC day ± 1 day (3 days of data, so the needle moves
  without a new request; 64 points per request, the same cost as the wind layer today).
  Snow water = snowfall cm × 10 / 7 (Open-Meteo's own rule); rain = precipitation − snow water.
- OpenWeather: the free 5 day / 3 hour forecast, one request per point, a 7 × 7 grid
  (49 requests, under the 60 a minute limit), at most 6 at a time. m/s × 3.6 = km/h;
  `rain.3h` and `snow.3h` ÷ 3 = mm/h. Beyond its last step the layer draws nothing and says
  "OpenWeather: 5 days ahead only".
- `valuesAt(point, time)`: straight-line mix between the two steps around the time; null
  outside the series.
- `skyGrid(points, time, cols, rows)` and `sampleSky(grid, lon, lat)`: the values as a
  lattice for drawing (same idea as `buildWindGrid`).

### Fetching: `app/composables/useWeatherField.ts`

- Replaces `useWindField` for the map (the old file stays, unused, listed in CLEANUP).
- Inputs: source, OpenWeather key, the chosen time. Keeps the wind field's rules: refetch
  only when the view really moved (a third of the span, zoom × 1.4), cache 30 minutes,
  10 minutes pause after a 429, abort an old request.
- Gives: `windPoints` and `windGrid` at the chosen time (the wind layer and its moving lines
  read these), `skyGrid`, `status`, `outOfRange`.

### Drawing: `app/utils/skyLayer.ts` (browser)

- **Clouds:** a cloud texture (fractal noise, made once, 256 × 256, its values spread
  evenly so that "60 % cover" really covers 60 % of the ground). It is fixed to the ground
  (map metres), so the clouds stay in place when you pan. The scale snaps to powers of two
  with a soft blend, so cloud shapes keep a sensible size at every zoom. A pixel is cloud
  where the texture is above (1 − cover). Soft edges, white, a little grey where it is thick
  or raining. Drawn at a quarter of the screen size and scaled up smooth.
- **Rain:** short slanted streaks (slant from the wind), falling fast, only where rain > 0.05
  mm/h; more streaks for more rain.
- **Snow:** small white flakes, falling slowly with a sway.
- **Movement:** the clouds drift slowly with the wind. Stops when the tab is hidden. With
  "reduce motion" one still picture is drawn.

### Map: `app/components/LocationPicker.vue`

- New prop `weatherTime` (ms). Solar passes its chosen date and time, Shadow the needle.
- The weather menu (left side): Off · Wind · **Clouds, rain and snow** (new, drawn, follows
  the time) · Clouds · Rain · Pressure · Temperature (OpenWeather now-tiles, as before; their
  tooltips say "now").
- A **source switch** under the weather button while Wind or "Clouds, rain and snow" is on:
  two buttons "Open-Meteo" and "OpenWeather". OpenWeather is disabled without a key.
  Stored once for both pages (`weather-source`).
- The chip "Weather map shows now" moves into the map, so both pages get it: it shows for a
  now-tile layer when the chosen time is more than 90 minutes away from now.
- Attribution: "Weather forecast © Open-Meteo (CC BY 4.0)" or "Weather © OpenWeatherMap",
  by source.
- Settings → Weather overlay gets a strength slider for the new layer.

### The Sky line follows the switch

- `useShadowSky` reads the same source. OpenWeather gives total cloud only, so the reading
  uses the total. The source name shows as plain grey text, not a link (decision A of
  2026-12-04).

### Carto key

- `app/composables/useCartoKey.ts` (like `useApiKey`, browser storage `CARTO_API_KEY`).
- Settings: the "Weather API key" section becomes "API keys" with a second field
  "Carto key (Day and Night maps)".
- `app/data/basemaps.ts`: Carto entries carry `needsKey: 'carto'` and
  `https://basemaps.cartocdn.com/rastertiles/{light_all|dark_all}/{z}/{x}/{y}.png?key={key}`.
  Without a key they are not in the list; a stored "Day" or "Night" choice falls back to
  "World".
- The key is never logged and never committed.

### New name

- Candidates: **Shadow Check**, Sun or Shadow, Shadow Forecast, Shade Finder.
- Pick: **Shadow Check**: you check whether a spot is in shadow at a time. The route stays
  `/shadow`, file names stay.
- Change the visible texts (menu, start page card, page title, about dialog, settings text)
  and the docs. The tool's about text loses "It does not know … clouds" (it does now).

## Tasks

1. Plan, branch, commit, push.
2. Carto key: composable, settings field, basemap filter, fallback. Tests for the URL builder
   and the filter.
3. `weatherForecast.ts` with tests (Open-Meteo and OpenWeather fixtures, interpolation,
   out of range, snow/rain split, grid sampling).
4. `useWeatherField.ts`; wind layer on it, following the time.
5. `skyLayer.ts`: clouds, rain, snow, drift; coverage test for the texture.
6. LocationPicker: menu entry, source switch, time prop, chip, attribution; Solar and Shadow
   pages pass the time; settings slider.
7. Sky line on the switch (OpenWeather parse + tests).
8. Rename to Shadow Check.
9. Browser checks at 1440 × 900 and 390 × 844, light and dark: clouds visible and fixed to the
   ground while panning; rain and snow where the data says (forced with test data); the
   needle changes the picture without a new request; source switch; OpenWeather with a fake
   answer (no real key here); 5-day note; Carto hidden without key, shown with a test key;
   no console errors; phone layout fits.
10. Tests, build, docs (CHANGELOG 0.0.30, README, AGENTS, BACKLOG), commit, push the branch.

## Not possible in this run

- A real OpenWeather key and a real Carto key: I have neither. OpenWeather is checked with a
  recorded answer of the documented form; Carto with a fake key (the tile then says
  "API KEY REQUIRED", which proves the key reaches the address).

## Result (2026-12-04, 18:40)

Tasks 1 to 10 done on `feat/weather-forecast-map`, released as 0.0.30. Browser checks:
`plans/2026-12-04__weather-forecast-map/scripts/check.mjs` (log `logs/check-5.log`), all lines
pass at 1440 × 900 light and 390 × 844 dark: one request at load, none for the needle, one for a
new day window, 49 for an OpenWeather grid, the notes ("No forecast for this time", "OpenWeather
forecasts 5 days ahead", "Weather map shows now", "No forecast (no connection)"), the source
names and the note centred (under 0.5 px), the phone page fits, Carto hidden without a key and
drawn with the key in the address, reduced motion still, no console errors. 336 tests pass;
`npm run generate` exits 0. Not checked with real keys (none here).
