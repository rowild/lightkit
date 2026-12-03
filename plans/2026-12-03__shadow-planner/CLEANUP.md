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
