# Sun streak: thinner, with a fade

Date: 2026-12-05. Branch: `feat/weather-forecast-map`.

## Request

Robert: "Can the light streak from the sun that show the direction where the sun is
coming from be made nicer? Thinner and maybe more gradual, e.g. the beginning
transparent, then blending into 100%?"

## Decision

- "Beginning" = the sun end. The light travels from the sun to the spot, so the streak
  is see-through at its far (sun) end and fully coloured at the spot.
- Width 3 px → 2 px.

## Tasks

1. 2D map (`app/utils/shadow/mapLayers.ts`): OpenLayers has no gradient stroke. Draw
   the sun line with a style `renderer` that strokes a canvas linear gradient (alpha 0
   at the sun end, 1 at the spot). Pure helper for the stops, with a unit test.
2. 3D view (`app/utils/shadow/scene3d.ts`): the same fade on the 1 px sun line, with
   RGBA vertex colours (three.js reads a 4-part colour attribute as alpha).
3. Check in the browser: screenshots of /shadow, light and dark, 1440 and 390.
4. Tests and build. Commit.

## Result

- 2D map: done. A style `renderer` draws a canvas gradient; 2 px wide.
- 3D view: done. RGBA vertex colours fade the 1 px line.
- Tests: 357 pass (3 new in `test/shadow-sun-streak.spec.ts`). `npm run generate`: exit 0.
- Browser: screenshots in `plans/2026-12-05__sun-streak-gradient/screenshots/`
  (1440 light, 390 dark, 3D). No console errors.
