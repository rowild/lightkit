# Away log

Newest run first. Each chapter: one run of `/rowild-away`.

## 2026-12-04 18:18 · Weather forecast map, Carto key, new name for the Shadow Planner

**Task:** drawn clouds, rain and snow on the map for the chosen time, also on the Solar Planner;
keep the Solar Planner's weather layers; a switch Open-Meteo / OpenWeather; a Carto key field
(hide Day and Night without it); a better name than "Shadow Planner". Plan, commit, push, build
on a new branch.
**See it:** http://localhost:4000/shadow (dev server keeps running). On the map: weather button
(left, under the zoom) → "Clouds, rain and snow".
**Status:** done. Branch `feat/weather-forecast-map` pushed, released as 0.0.30, not merged.

### Decisions I made for you
- New branch `feat/weather-forecast-map` from `main` (5f96e33). Why: the task asks for a new branch.
- Push: only this branch, because the task says "push". No merge into `main`.
- Carto tile address: `https://basemaps.cartocdn.com/rastertiles/{style}/{z}/{x}/{y}.png?key=…`,
  the form in Carto's own docs. A fake key could not prove it (every form answers with the same
  "API KEY REQUIRED" tile). Your real key in Settings is the test.

- New name: **Shadow Check**. Others: Sun or Shadow, Shadow Forecast, Shade Finder. The address
  stays `/shadow`, file names stay. Undo: `sed 's/Shadow Check/…/g'` on the same files.
- The forecast layer is one menu entry, "Clouds, rain and snow", because rain and snow come out
  of clouds. Wind stays its own entry. The OpenWeather now-maps (Clouds, Rain, Pressure,
  Temperature) stay as they were.
- The source switch shows only while Wind or "Clouds, rain and snow" is on. One choice for both
  pages. OpenWeather is greyed out without a key.
- OpenWeather grid: 7 × 7 points (49 requests per view), because the free plan allows 60 a
  minute. Open-Meteo: 8 × 8 in one request.
- The Sky line follows the same switch (with OpenWeather: total cloud only).
- The "Weather map shows now" note moved into the map, so the Solar Planner has it too. It shows
  when the chosen time is more than 90 minutes from now.
- Solar Planner time: now on today, noon on another day (it has no hour picker).
- `app/composables/useWindField.ts` is unused now. Not deleted (your rule); listed in CLEANUP.

### Waiting for you
- Test with your real keys: Menu → Settings → API keys → paste the Carto key → "Save Carto key".
  Then the map list shows "Night" and "Day". Your OpenWeather key: then "OpenWeather" in the
  source switch works.
- Merge when you like: `git checkout main && git merge --ff-only feat/weather-forecast-map && git push`

### Steps
- 18:18 mode ok (bypassPermissions); read the map, the settings drawer, the wind field.
- 18:25 checked Carto: no key = "API KEY REQUIRED" tile
  (`plans/2026-12-04__weather-forecast-map/screenshots/carto-no-key-tile.png`).
- 18:26 a test download landed in `/tmp/x.png` for a moment (outside the project); I removed it
  at once. Nothing else went outside.
- 18:30 plan committed and branch pushed (b39fe46).
- 18:22–18:31 Carto key, forecast data (18 tests), field fetcher, sky drawing (3 tests),
  map wiring, Sky line on the switch (2 tests).
- 18:28–18:36 browser checks with made-up forecasts (rain west, snow east; OpenWeather);
  fixed: thin rain, old snow after a source change, rain from a blue sky, no note when offline.
- 18:36 rename to Shadow Check; docs; 0.0.30; 336 tests pass; `npm run generate` exits 0.
- 18:40 release commit pushed (250269b).
