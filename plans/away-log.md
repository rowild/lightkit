# Away log

Newest run first. Each chapter: one run of `/rowild-away`.

## 2026-12-04 18:18 · Weather forecast map, Carto key, new name for the Shadow Planner

**Task:** drawn clouds, rain and snow on the map for the chosen time, also on the Solar Planner;
keep the Solar Planner's weather layers; a switch Open-Meteo / OpenWeather; a Carto key field
(hide Day and Night without it); a better name than "Shadow Planner". Plan, commit, push, build
on a new branch.
**See it:** (filled in at the end)
**Status:** in progress

### Decisions I made for you
- New branch `feat/weather-forecast-map` from `main` (5f96e33). Why: the task asks for a new branch.
- Push: only this branch, because the task says "push". No merge into `main`.
- Carto tile address: `https://basemaps.cartocdn.com/rastertiles/{style}/{z}/{x}/{y}.png?key=…`,
  the form in Carto's own docs. A fake key could not prove it (every form answers with the same
  "API KEY REQUIRED" tile). Your real key in Settings is the test.

### Steps
- 18:18 mode ok (bypassPermissions); read the map, the settings drawer, the wind field.
- 18:25 checked Carto: no key = "API KEY REQUIRED" tile
  (`plans/2026-12-04__weather-forecast-map/screenshots/carto-no-key-tile.png`).
- 18:26 a test download landed in `/tmp/x.png` for a moment (outside the project); I removed it
  at once. Nothing else went outside.
