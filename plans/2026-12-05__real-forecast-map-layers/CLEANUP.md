# Cleanup list: real forecast map layers

Working files of this plan. Nothing here is deleted until Robert says so (then the cell
becomes `yes` and the next `fin-patch` deletes the row's path).

| Path | What it is | Can go |
|---|---|---|
| `plans/2026-12-05__real-forecast-map-layers/tmp/` | npm pack of the map library (inspected before install), scratch files (git-ignored) | when you say so |
| `plans/2026-12-05__real-forecast-map-layers/browser/` | the headless Chrome profile of the checks (git-ignored) | when you say so |
| `plans/2026-12-05__real-forecast-map-layers/screenshots/` | check pictures | when you say so |
| `plans/2026-12-05__real-forecast-map-layers/logs/` | check, test and build logs | when you say so |
| `plans/2026-12-05__real-forecast-map-layers/research/` | answers of Open-Meteo and MET Norway, 2026-12-05 | when you say so |
| `plans/2026-12-05__real-forecast-map-layers/scripts/` | probe and check scripts | when you say so |
| `app/utils/skyLayer.ts` | the drawn clouds, rain and snow; no longer used | when you say it can go |
| `test/sky-layer.spec.ts` | its tests (still run, still pass) | when you say it can go |
