# Cleanup list: weather forecast map

Working files of this plan. Write `yes` in the last cell when a row can go; the next
`fin-patch` deletes only those rows.

| Path | What it is | When it can go |
|---|---|---|
| plans/2026-12-04__weather-forecast-map/screenshots/ | check pictures | after you have looked at them |
| plans/2026-12-04__weather-forecast-map/logs/ | test and server logs | after the merge |
| plans/2026-12-04__weather-forecast-map/browser/ | the test Chrome's profile and temp files | after the merge |
| plans/2026-12-04__weather-forecast-map/tmp/ | temp folder for scripts | after the merge |
| plans/2026-12-04__weather-forecast-map/scripts/ | probe runner and browser checks | after the merge |
| app/composables/useWindField.ts | the old now-only wind fetcher; nothing uses it since `useWeatherField.ts` | when you say it can go |
