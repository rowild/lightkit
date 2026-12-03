# Phase 2 validation (2026-12-03)

Made with the browser checks `checks/task13-validate.mjs`, `checks/task13-detail.mjs`,
`checks/task13-speed.mjs` and the script `scripts/pvgis-first-sun.mjs`.
Height data: Mapterhorn, near ring z13 (about 6.5 m per cell at 47° N).

## 1. Summit heights (target: within 20 m)

| Summit | Real | Read at the plan's point | Highest point within 150 m |
|---|---|---|---|
| Patscherkofel (47.2086, 11.4606) | 2246 m | 2242.3 m (-3.7 m) | 2249.2 m at 47.20882, 11.46225 (+3.2 m) |
| Grossglockner (47.0742, 12.6947) | 3798 m | 3763.9 m (-34.1 m) | 3794.9 m at 47.07451, 12.69391 (−3.1 m) |

The plan's Grossglockner point lies about 60 m east of the summit, on a steep
flank: that explains the −34 m. The summit itself reads −3.1 m. The decode is
right (no colour management or alpha error: those would be wrong everywhere).

Checked in Chrome only. **Safari was not checked** (no Safari automation here):
Robert, please open /shadow in Safari once with Mountains on and compare the
sun hours at Hallstatt with Chrome.

## 2. Horizon at Hallstatt (47.5622, 13.6493) against PVGIS (target: within 2° in most directions)

PVGIS 5.3 `printhorizon` (90 m grid), azimuth turned from south-based to
north-based. Ours: `horizonProfile` at ground level (height 0). Ground height:
PVGIS 510 m, ours 512.2 m.

**38 of 48 directions within 2°.** The bigger gaps (−2.2° to −5.2°) are all
toward W and NW, where a steep slope rises 30° to 40° right behind the village:
there the 90 m grid and the 6.5 m grid differ most.

| Azimuth (° from north) | PVGIS | Ours | Ours − PVGIS |
|---|---|---|---|
| 0 | 13.8 | 13.8 | +0 |
| 7.5 | 8.8 | 6.6 | -2.2 |
| 15 | 5 | 5 | +0 |
| 22.5 | 7.6 | 7.9 | +0.3 |
| 30 | 11.8 | 11.8 | +0 |
| 37.5 | 13.8 | 13.7 | -0.1 |
| 45 | 15.3 | 15.7 | +0.4 |
| 52.5 | 17.6 | 17.6 | +0 |
| 60 | 17.6 | 17.5 | -0.1 |
| 67.5 | 16.8 | 17.3 | +0.5 |
| 75 | 16.8 | 16.8 | +0 |
| 82.5 | 13.4 | 15.2 | +1.8 |
| 90 | 7.6 | 7.8 | +0.2 |
| 97.5 | 7.6 | 7.6 | +0 |
| 105 | 9.2 | 9 | -0.2 |
| 112.5 | 11.1 | 11 | -0.1 |
| 120 | 11.1 | 11.2 | +0.1 |
| 127.5 | 11.8 | 11.9 | +0.1 |
| 135 | 13 | 13 | +0 |
| 142.5 | 16.4 | 16.7 | +0.3 |
| 150 | 17.2 | 16.6 | -0.6 |
| 157.5 | 19.5 | 19.9 | +0.4 |
| 165 | 18.3 | 18.6 | +0.3 |
| 172.5 | 17.2 | 17.7 | +0.5 |
| 180 | 21.8 | 21.9 | +0.1 |
| 187.5 | 22.9 | 23.5 | +0.6 |
| 195 | 25.2 | 25.2 | +0 |
| 202.5 | 26.4 | 26.8 | +0.4 |
| 210 | 22.9 | 22.8 | -0.1 |
| 217.5 | 20.2 | 19.3 | -0.9 |
| 225 | 23.7 | 19.1 | -4.6 |
| 232.5 | 29.8 | 26.2 | -3.6 |
| 240 | 32.5 | 32.6 | +0.1 |
| 247.5 | 34 | 33.1 | -0.9 |
| 255 | 35.9 | 36.4 | +0.5 |
| 262.5 | 37.4 | 36.3 | -1.1 |
| 270 | 37.4 | 34.3 | -3.1 |
| 277.5 | 39 | 34.3 | -4.7 |
| 285 | 40.1 | 38.9 | -1.2 |
| 292.5 | 40.5 | 40.7 | +0.2 |
| 300 | 41.3 | 40.1 | -1.2 |
| 307.5 | 39.7 | 40.7 | +1 |
| 315 | 38.2 | 37.2 | -1 |
| 322.5 | 37.1 | 34.4 | -2.7 |
| 330 | 35.1 | 31.9 | -3.2 |
| 337.5 | 32.1 | 28.6 | -3.5 |
| 345 | 27.1 | 24.9 | -2.2 |
| 352.5 | 22.5 | 17.3 | -5.2 |

## 3. Valley sunrise at Hallstatt, 21 December 2026 (target: within 10 min)

| Source | First sun | Last sun | Direct sun |
|---|---|---|---|
| The Shadow Planner (Mountains, height 0) | 11:04 | 11:49 | 45 min |
| PVGIS horizon + SunCalc + the same refraction rule (`scripts/pvgis-first-sun.mjs`) | 11:06 | 11:47 | 41 min |
| Our horizon read only at PVGIS's 7.5° steps (`… pvgis-first-sun.mjs ours`) | 11:11 | 11:44 | 33 min |

First sun 2 min apart. The sun only just clears the southern ridge that day,
so a horizon difference of 0.5° moves the time by several minutes; the last row
shows how much the coarse steps alone change.

**Not done:** the plan asks for a check by eye with a second tool (shademap.app
or TPE Web). I could not do that here. PVGIS is an independent horizon, but the
sun model is ours. Robert: if you want, open shademap.app at Hallstatt on
21 December and compare the first sun with 11:04.

## 4. Speed (targets: horizon < 300 ms, drag mask < 120 ms, rest mask < 800 ms)

DevTools CPU throttling does not reach a Web Worker (measured: a loop took 28 ms
in a worker with and without 4×). So the timing ran the worker's own code
(`engineCore`) on the main thread, at CPU 4× slower. No phone was connected.

| Job | Full speed | CPU 4× |
|---|---|---|
| horizon | 15 ms | 70 ms |
| mask 128 | 21 ms | 97 ms |
| mask 192 | 46 ms | 195 ms |
| mask 384 | 176 ms | 745–792 ms |
| mask 512 | 308 ms | 1275–1304 ms |

192 and 512 miss their targets. As the plan says for 512: `MASK_SIZE_REST` is
now **384**. The same rule for the drag mask: `MASK_SIZE_DRAG` is now **128**.
