# Cleanup list: Shadow Planner plan

Working files of this plan. Nothing here is deleted by hand. Write a plain `yes`
into "Can go" and the next `fin-patch` removes that row's file.

## Inside the project

| Path | What it is | Can go |
|---|---|---|
| `plans/2026-12-03__shadow-planner/research/maplibre-changelog-grep.txt` | Raw tool output from the library survey (a grep of the MapLibre changelog). The findings are in `research.md`. | after Robert has read `research.md` |
| `plans/2026-12-03__shadow-planner/research/meteoblue-tiles-and-time-spec.txt` | Raw tool output of the weather survey: meteoblue's tile and time API description. The findings are in `research/weather-overlay.md`. | after Robert has read `research/weather-overlay.md` |
| `plans/2026-12-03__shadow-planner/research/meteoblue-model-domains.txt` | Raw tool output of the weather survey: meteoblue's weather models. The findings are in `research/weather-overlay.md`. | after Robert has read `research/weather-overlay.md` |
| `plans/2026-12-03__shadow-planner/research/open-meteo-sky-sample.json` | A real Open-Meteo answer (47° N, 11° E, 2026-12-03, 12 KB). Task 24 makes its test fixture from it. | keep until Task 24 is done |

### Phase 1 build (branch `feat/shadow-planner`, 2026-12-03)

| Path | What it is | Can go |
|---|---|---|
| `plans/2026-12-03__shadow-planner/checks/final-fixes.mjs` | Browser check of the final review fixes, for `scripts/probe.mjs`. | after Phase 1 is accepted |
| `plans/2026-12-03__shadow-planner/screenshots/final-fixes-1440-light.png` | Screenshot of that check. | after Phase 1 is accepted |
| `plans/2026-12-03__shadow-planner/checks/settings-key.mjs` | Browser check: the OpenWeather key field opens on /shadow. | after Phase 1 is accepted |
| `plans/2026-12-03__shadow-planner/screenshots/settings-key-on-shadow.png` | Screenshot of that check. | after Phase 1 is accepted |
| `plans/2026-12-03__shadow-planner/browser` | Profile and temp files of the hidden test Chrome of `scripts/probe.mjs`. Git ignores it. The script makes a new one. | after Phase 1 is accepted |
| `plans/2026-12-03__shadow-planner/screenshots` | Pictures of the Phase 1 browser checks and of the plate picture. | after Phase 1 is accepted |
| `plans/2026-12-03__shadow-planner/logs` | Dev server log, build log and the logs of the browser checks. Git ignores it. | after Phase 1 is accepted |
| `plans/2026-12-03__shadow-planner/checks` | The browser checks of Phase 1, run by `scripts/probe.mjs`. | keep while the tool is built |
| `plans/2026-12-03__shadow-planner/scripts/probe.mjs` | Drives a hidden Chrome for the browser checks. | keep while the tool is built |
| `plans/2026-12-03__shadow-planner/ledger.md` | The build record: each task, its tests and every decision I made. | keep while the tool is built |

### The Cesium shadow fix (`plans/2026-12-03__shadow-planner/cesium-shadow-fix/`)

Keep: `cesium-9641-offscreen-terrain-shadows.patch` (the fix), `README.md`, `index.html`,
`test/main.js`, `scripts/run.mjs`, `vite.patched.config.mjs`, `package.json`,
`package-lock.json`, `.gitignore`, `results/` (the four result files that the `README.md`
table is made from). With these the test can be built again at any time.

Git ignores `node_modules`, `logs`, `chrome-profile` and `tmp` here, so a commit takes
only the small files.

| Path | What it is | Can go |
|---|---|---|
| `plans/2026-12-03__shadow-planner/cesium-shadow-fix/chrome-profile` | The profile folder of the hidden test Chrome (223 MB). The test makes a new one when it runs. | after Robert has read the fix's `README.md` |
| `plans/2026-12-03__shadow-planner/cesium-shadow-fix/tmp` | Temp files of the test runs (1 MB). | after Robert has read the fix's `README.md` |
| `plans/2026-12-03__shadow-planner/cesium-shadow-fix/node_modules` | `cesium` 1.148.1 for the test (204 MB). It holds the **patched** source files, the untouched ones beside them as `*.js.orig` (4 files in `@cesium/engine/Source/Scene/`), and Vite's two build caches (`.vite` = built before the patch, `.vite-patched` = built after it). `npm install` and the patch command of the `README.md` make it again. | after the Cesium decision (plan Task 19) or when Robert says the test is not needed again |
| `plans/2026-12-03__shadow-planner/cesium-shadow-fix/screenshots` | 20 pictures of the test runs of 2026-12-03. The `README.md` names one of them as proof. | after the Cesium decision (plan Task 19) |
| `plans/2026-12-03__shadow-planner/cesium-shadow-fix/logs` | The run logs, the `npm install` log, the two server logs, and the first copies of the result files (the kept copies are in `results/`). | after the Cesium decision (plan Task 19) |

Later tasks add their rows here: screenshots (`screenshots/`), measurements
(`measurements/`), the tile measuring script (`scripts/measure-tiles.mjs`, keep),
and the Cesium spike (`spike-cesium/`).

## Outside the project (delete by hand when you say so)

These were written by the tool itself, not by a command of mine. The useful
content is copied or summarised inside the project.

| Path | What it is |
|---|---|
| `/Users/robertwildling/.claude/projects/-Users-robertwildling-Desktop--WWW--PWA-LIGHT-KIT/d3aa3dc6-2d0d-413f-a273-2684b98695cc/tool-results/boc6ewu4m.txt` | The same MapLibre changelog grep; the copy is in `research/`. |
| `/private/tmp/claude-501/-Users-robertwildling-Desktop--WWW--PWA-LIGHT-KIT/d3aa3dc6-2d0d-413f-a273-2684b98695cc/tasks/` (8 `.output` files) | Transcripts of the five research helpers of 2026-12-03, and the output of three background commands (two test servers, the first test run). Their results are in `research.md`, `research/weather-overlay.md` and `cesium-shadow-fix/logs/`. A reboot clears this folder. |
| `/Users/robertwildling/.claude/projects/-Users-robertwildling-Desktop--WWW--PWA-LIGHT-KIT/d3aa3dc6-2d0d-413f-a273-2684b98695cc/tool-results/bkqsdlkis.txt` | meteoblue tile and time API description; the copy is `research/meteoblue-tiles-and-time-spec.txt`. |
| `/Users/robertwildling/.claude/projects/-Users-robertwildling-Desktop--WWW--PWA-LIGHT-KIT/d3aa3dc6-2d0d-413f-a273-2684b98695cc/tool-results/bfe653zp1.txt` | meteoblue weather models; the copy is `research/meteoblue-model-domains.txt`. |

### Phase 2 build (branch `feat/shadow-planner`, 2026-12-03)

| Path | What it is | Can go |
|---|---|---|
| `plans/2026-12-03__shadow-planner/scripts/measure-tiles.mjs` | Measures the real height tile sizes. Run it again when a source changes. | keep |
| `plans/2026-12-03__shadow-planner/measurements/tiles.md` | The measured tile sizes of 2026-12-03. | after Phase 2 ships |
| `plans/2026-12-03__shadow-planner/logs/measure-tiles.log` | Console output of that run. Git ignores it. | after Phase 2 ships |
| `plans/2026-12-03__shadow-planner/checks/task12-mountains.mjs`, `checks/task12-network.mjs` | Browser checks of Task 12. | after Phase 2 is accepted |
| `plans/2026-12-03__shadow-planner/screenshots/task12-*.png` | Screenshots of those checks (dialog, ready, noon, settings, phone, failed). | after Phase 2 is accepted |
| `plans/2026-12-03__shadow-planner/logs/task12-*.log` | Their console output. Git ignores it. | after Phase 2 is accepted |
| `plans/2026-12-03__shadow-planner/checks/task13-validate.mjs`, `task13-detail.mjs`, `task13-speed.mjs`, `task13-throttle.mjs` | Browser checks of Task 13 (validation and speed). | after Phase 2 is accepted |
| `plans/2026-12-03__shadow-planner/scripts/pvgis-first-sun.mjs` | First sun from the PVGIS horizon. Run it again to re-check. | keep |
| `plans/2026-12-03__shadow-planner/measurements/pvgis-horizon-hallstatt.json`, `measurements/task13-raw.json` | Raw data of the validation. | after Phase 2 ships |
| `plans/2026-12-03__shadow-planner/measurements/phase-2-validation.md` | The validation results. | keep |
| `plans/2026-12-03__shadow-planner/logs/final2-*.log`, `logs/task13-*.log`, `logs/generate-phase2.log`, `logs/measure-tiles.log` | Console output of the Phase 2 checks. Git ignores it. | after Phase 2 is accepted |
| `plans/2026-12-03__shadow-planner/checks/task17-stage.mjs`, `task17-checks.mjs`, `task17-checks-dist.mjs`, `task17-small.mjs`, `task17-review.mjs` | Browser checks of Task 17 (the 3D view): dialog, build, 2D against 3D, idle frames, memory, offline, no WebGL, phone sizes. | after Phase 3 is accepted |
| `plans/2026-12-03__shadow-planner/measurements/phase-3-phone.md` | Phase 3 phone note: no phone measured yet, and the steps to do it. | keep |
| `plans/2026-12-03__shadow-planner/scripts/serve-dist.mjs` | Serves `dist/` on port 4100 for checks of the real build. | keep |
| `plans/2026-12-03__shadow-planner/screenshots/task17-*.png` | Pictures of the Task 17 checks (no suffix and `-2`: dev server; `-3`: the real build). | after Phase 3 is accepted |
| `plans/2026-12-03__shadow-planner/logs/task17-*.log`, `logs/serve-dist.log` | Console output of the Task 17 checks. Git ignores it. | after Phase 3 is accepted |
| `plans/2026-12-03__shadow-planner/checks/sun-glow.mjs` | Browser check of the 3D sun's glow (2026-12-04). | after Robert accepts the new sun |
| `plans/2026-12-03__shadow-planner/screenshots/sun-glow-*.png` | Pictures of that check (`sun-glow-far1` and `sun-glow-dawn1` show the sun). | after Robert accepts the new sun |
| `plans/2026-12-03__shadow-planner/browser/tmp/f*.bmp` | Copies of those pictures, made to find the sun in them. Git ignores them. | after Robert accepts the new sun |
| `plans/2026-12-03__shadow-planner/checks/phase5-sky.mjs` | Browser check of Task 25 (the Sky line). | after Phase 5 is accepted |
| `plans/2026-12-03__shadow-planner/screenshots/phase-5-sky-*.png` | Pictures of that check (off, on, offline; desktop and phone, light and dark). | after Phase 5 is accepted |
| `plans/2026-12-03__shadow-planner/logs/phase5-sky-*.log` (four of them have spaces in the name, from a broken loop) | Console output of that check. Git ignores it. | after Phase 5 is accepted |
| `plans/2026-12-03__shadow-planner/checks/phase5-map.mjs` | Browser check of Task 26 (the weather map, without a key). | after Phase 5 is accepted |
| `plans/2026-12-03__shadow-planner/screenshots/phase-5-map-*.png` | Pictures of that check (the "Weather map shows now" chip; the first ones show the old pale chip). | after Phase 5 is accepted |
| `plans/2026-12-03__shadow-planner/logs/phase5-map-*.log` | Console output of that check. Git ignores it. | after Phase 5 is accepted |
| `.superpowers/sdd/2026-12-03__shadow-planner/` | The final review's diff package (review-e9f85e4..a92b2d3.diff). Git ignores it. | after Phase 5 is accepted |
| `plans/2026-12-03__shadow-planner/checks/phase5-review-fixes.mjs` | Browser check of the final review fixes (old forecast, chip without a layer, focus). | after Phase 5 is accepted |
| `plans/2026-12-03__shadow-planner/checks/phase5-link.mjs` | Browser check: does the Sky row's "Open-Meteo" link open a tab (it does). | after Phase 5 is accepted |

Deleted on Robert's word, 2026-12-04: `public/cards/shadow.webp` and `public/cards/shadow-plate.webp` (and the old desert painter in `scripts/build-card-art.mjs`).
