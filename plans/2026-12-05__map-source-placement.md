# Map source buttons: next to the zoom buttons, with a fold toggle

Date: 2026-12-05. Branch: `feat/weather-forecast-map`.

## Request

Robert: "the placement of the open meteo and openweather buttons is not [good]. When
they are active, place them next to the + symbol and also give them a toggle, so they
can be hidden, when not needed, in order to see more of the map".

His answers:
- Which: all source things: both switches (Wind: Open-Meteo | OpenWeather; maps:
  Open-Meteo | MET Norway) and the colour key, one toggle for all.
- Phone (the search box floats over the map's top): under the search box.

## Tasks

1. `app/components/LocationPicker.vue`: move the two switches and the key out of the
   zoom column into one group `[data-map-sources]`: left of it a chevron toggle, then
   the panel. Desktop: top 8 px, left 48 px (next to +). Phone: under the search box.
2. Toggle state in `dpt:map-sources-open` (default open).
3. The map note goes under the open group, so they never overlap.
4. Browser check at 1440 light and 390 dark, with Rain and Wind: place, gap, icon
   centre, fold, reload. Tests, build, docs, commit.

## Result

- Done. Check log: `plans/2026-12-05__map-source-placement/logs/check.log`.
  - Toggle icon centre (0, 0) everywhere. Gap to the zoom column 7 px (desktop), 5 px (phone).
  - Desktop: the toggle's top = the zoom column's top. Phone: 6 px under the search box.
  - The note sits 6 px under the open group; folded, it goes back to the top.
  - Fold state survives a reload. No console errors.
- Tests 357 pass. `npm run generate` exit 0.
