# SDD ledger — plan: plans/2026-12-03__shadow-planner.md

Scope: Phase 1 (Tasks 1 to 7), branch feat/shadow-planner, base ce5d477.

Ruling: the ledger lives in plans/2026-12-03__shadow-planner/ledger.md, not in .superpowers/sdd/ — Robert's rule: plan files stay visible in plans/, never in hidden tool folders — none.
Ruling: the workspace is not deleted at the end; it is listed in CLEANUP.md — Robert's rule: no deletion without his yes — none.
Ruling: execution stops after Phase 1 to show Robert — the plan says "Do not start a phase before Robert has seen the one before it" — if wrong, Robert says "go on" and Phase 2 starts.

Ruling: the skill scripts task-start and task-done are not used; they write to .superpowers/ — same rule as the ledger — none, the ledger lines are written by hand with the real test output.
Ruling: no type check — the project has no vue-tsc, `nuxi typecheck` fails without it, and adding it is a new dependency — type errors show up only in the dev server and the build.
Task 1: complete (commits 92140f8, tests: npm test → 15 files, 186 passed; browser /solar 1440x900: remembered place, map tap moves the spot and the schedule, date field changes the schedule, 0 console errors; logs/task1-solar-2.log)
Task 2: complete (commit e28c2f0, tests: npx vitest run test/shadow-flat.spec.ts → RED module not found, then 8 passed)
Task 3: complete (commit 377bc4e, tests: npx vitest run test/shadow-day.spec.ts → RED module not found, then 7 passed)
Task 4: complete (commit c1ccb85, tests: npm test → 17 files, 201 passed; browser /solar: Wind chosen, kept after reload, shift-click shows "1 km/h · gust 4" and keeps the spot, attribution lists Esri and Wind, 0 errors; logs/task4-solar-wind.log)
Task 5: Ruling: the shadow arrow gets a white edge (width 7, 70 %) under the dark stroke — an 8 m to 40 m arrow vanished on the photo map; the length stays true as spec 5 says — if wrong, delete the halo style in mapLayers.ts.
Task 6: Ruling: the height control is a label row with the number field, and the four chips in one even row under it — the plan's single wrapping row broke into two uneven lines at 390 px — none, layout only.
Task 6: Ruling: "Mountains" is aria-disabled (not disabled), so its tooltip "Mountains comes next" can show — a disabled button gets no pointer events — none.
Task 6: Ruling: the needle has a round knob on the track's centre line besides the line — a bare 2 px line gave no grip for a finger — none.
Task 5+6: complete (commit 7b11b6a, tests: npm test → 17 files, 202 passed, clampLevel RED "is not a function" then GREEN; browser /shadow at 390x844 and 1440x900, light and dark: no scroll, live needle, drag to 40 % → 09:41 and "Now", ArrowRight +5 min, PageDown -60 min, Home → "The sun is down.", first sun → "Shadow over 2 km", Tree 15 kept after reload, banana/3d → Person 2 and Flat, spot shared with /solar, no weather button, solar's weather-layer untouched, knob and ⓘ icon offsets 0.00 px, height number and unit same centre; 0 console errors; logs/task6-*.log)
Task 7: Ruling: the plate picture is painted to public/cards/shadow-live.webp (new plate key 'shadow-live'), not over public/cards/shadow.webp — permission 1 (overwrite) was not given, and Robert's rule forbids overwriting without a yes — cost: two unused pictures in public/cards/ until Robert says they can go (CLEANUP.md).
Task 7: Ruling: the stone of the plate painter is one smooth taper above and below the horizon — at 1200 px the old code showed a step at the horizon — this also changes how shadow.webp would look if it is painted again.
Task 7: Ruling: public/cards/shadow-plate.webp (the first paint, with the step) stays — I made it, but the rule also protects my own files — listed in CLEANUP.md.
Task 7: Ruling: the about text says "Mountains, the next step, will load …" instead of "Mountains loads …" — Mountains is not built yet; the plan's text would promise a button that is disabled — none.
Task 7: Ruling: the backlog's shadow box stays unticked; a note says Phase 1 is built — the item asks for mountains and a 3D view — none.
Task 7: complete (commit 04f05f7, tests: npm test → 17 files, 202 passed, tools test RED "expected undefined to be 'shadow'" then GREEN; npm run generate → exit 0 (no page is prerendered, as before; dist/cards holds shadow-live.webp); browser / at 390, 768, 1440: 1, 2, 3 columns for the tools and 2, 4, 4 for the planned plates, shadow plate links to /shadow with its animation and a 1200 px picture, 0 errors; logs/task7-start.log)
Final review: fresh subagent on the whole branch (ce5d477..04f05f7) — "Ready to merge: With fixes", 3 Important, 9 Minor, 1 recommendation.
Final: Ruling: minor 5 (rounding: "360°", "-1° up", "10.0 m", "1000 m") is fixed in the pass, re-graded Important — a person reads these numbers on screen every time — cost: none.
Final: Ruling: minor 6 (a stored "terrain" lights up the disabled Mountains) is fixed in the pass, re-graded Important — the switch shows a step that does not work — cost: Phase 2 must turn the level back on (levelValue in app/pages/shadow.vue).
Final: fixed "Now" on another date sets a wrong time — goLive goes back to today first; browser check checks/final-fixes.mjs: after Now the date is today, needle on the clock (−1 s), "Now" hidden — suite 210/210.
Final: fixed live "now" clamped into a span that does not hold it — dayContaining tests RED ("is not a function") → GREEN, suite 210/210.
Final: fixed a new spot resets the chosen time — followSpot tests RED ("is not a function") → GREEN; browser: 08:05 kept after a new spot — suite 210/210.
Final: fixed reading rounding — degreesText, altitudeText, lengthText tests RED ("is not a function") → GREEN, suite 210/210.
Final: fixed stored "terrain" checks Mountains — browser: stored "terrain" → Flat checked — suite 210/210.
Final: minor (deferred): aria-live reading speaks every minute while live and on every drag step.
Final: minor (deferred): the step switch and the height chips are 28 px high, under the 38 px tap size.
Final: minor (deferred): the Mountains button uses a tooltip only; it has no sr-only reason.
Final: minor (deferred): some numbers (guide share, head share, key minutes) live outside constants.ts.
Final: minor (deferred): onMapReady has no catch when the map layers fail to load.
Final: minor (deferred): AGENTS.md says location and date belong to solar.vue; they are now in useLaunchSite and useFollowedDate.
Final: minor (deferred): public/cards/shadow.webp and shadow-plate.webp ship unused (waiting for Robert's yes in CLEANUP.md).
Final: minor (deferred): recommendation — a zoom hint when the shadow arrow is too short to see.
Decision (Robert, 2026-12-03): no meteoblue; only OpenWeather (plus the keyless Open-Meteo Sky line). The key is entered in the existing settings drawer (Menu → Settings → "Weather API key"), shared with Solar; checked on /shadow (screenshots/settings-key-on-shadow.png). Plan Task 27 dropped; spec decision 3 and section 13.4 rewritten.
Task 8: complete (commit d84d8c4, tests: npm test → 19 files, 218 passed; tiles and terrarium tests RED "Cannot find module" then GREEN)
Task 9: Ruling: spec 8.1's "Assumed KB per tile" column now holds the measured means (Mapterhorn 120/150, AWS 115/135) — the plan says to change the spec only when Innsbruck differs by more than 0.5 MB (it is 4.32 MB estimated, 4.91 MB real), but a stale table would mislead the next reader — none.
Task 9: Ruling: browser parts (tileStore, demLoader, decodeTileImage) have no node test — they need the Cache API, fetch and createImageBitmap; the plan tests them in the Task 12 browser check; both hosts answer `Access-Control-Allow-Origin: *` (curl) — cost if wrong: a loader bug shows up only in Task 12.
Task 9: complete (commit 4f4a389, tests: npm test → 21 files, 229 passed; dem-grid and sources tests RED "Cannot find module" then GREEN; measure-tiles.mjs: Innsbruck Mapterhorn 4.91 MB, AWS 4.32 MB, measurements/tiles.md)
Task 10: complete (tests: npm test →  Test Files 23 passed (23)  Tests 247 passed (247) ; horizon and timeline tests RED "Cannot find module" then GREEN)
Task 11: Ruling: the worker's logic lives in app/utils/shadow/engineCore.ts, node-tested (test/shadow-engine-core.spec.ts); the worker and the main-thread fallback both run it — the plan has no test for the worker at all — none.
Task 11: Ruling: ShadowEngine has no mesh() yet — its types (TerrainMeshRequest, TerrainMesh) come with Task 14 in Phase 3; adding it then — none.
Task 11: complete (tests: npm test →  Test Files 25 passed (25)  Tests 256 passed (256) ; mask and engine-core tests RED "Cannot find module" then GREEN; the worker itself is checked in the browser in Task 12)
Task 12: Ruling: the load decisions and the Mountains texts live in app/utils/shadow/terrainText.ts with node tests (test/shadow-terrain-text.spec.ts) — the plan has no test for them — none.
Task 12: Ruling: the next-change line says "Shade begins 15:10", "Sun begins 09:42" or "The sun sets 16:16" — spec 5 names only the first — cost: wording only.
Task 12: Ruling: while Mountains waits for the dialog the card says "Mountains waits for your answer."; offline, failed and unavailable keep the switch on Mountains, show their line, and the flat reading and the flat drawing go on under it — spec 8.3 says "the tool stays on Flat"; the switch stays so the user sees why — cost: if Robert wants the switch back on Flat, onDecline-style code in shadow.vue.
Task 12: Ruling: the flat arrow and the sunrise and sunset lines hide only when Mountains is ready, not while it loads — so the map is never empty — none.
Task 12: Ruling: the loader's progress counts only tiles that were not cached — else a half-cached place reads "6.0 of 2.0 MB" — none.
Task 12: Ruling: "offline, reload" is checked inside the open page (DevTools offline, then a re-check), not by a reload — the dev server cannot serve the page offline, and the service worker removes itself on localhost — cost: the real offline reload is checked first on the live site.
Task 12: Ruling: probe.mjs got page.cdp() for raw DevTools commands (blocked hosts, offline, slow network, no HTTP cache) — none.
Task 12: complete (tests: npm test →  Test Files 26 passed (26)  Tests 264 passed (264) ; terrain-text tests RED "Cannot find module" then GREEN; browser Hallstatt 21 Dec at 1440x900: dialog 4.3 MB, Not now → Flat, Load → ready in 1.1 s, "In shade", "Sun here 11:04 to 11:49 · 45 min", 2 hatched bands, mask on the map, attribution names Mapterhorn; Ground 0 45 min vs Drone 120 1 h 10 min; reload: no dialog, ready in 1.3 s; lat 85 → "No height data this close to the pole."; Settings 5.0 MB → Clear → 0.0 MB, next visit asks; 390x844: fits (844 = 844); offline cached place ready, offline new place → "Mountains needs internet …"; Mapterhorn blocked → AWS and its credit; both blocked → "The height data did not load. Try again."; slow network + new spot → old place never shown; 0 app errors (one reverse-geocoding log while offline, existing); logs/task12-*.log)
Task 13: Ruling: the Grossglockner test point of the plan lies 60 m east of the summit (−34 m there); the summit 60 m west reads −3.1 m — the decode is right, no change — none.
Task 13: Ruling: Safari is not checked — no Safari automation here; Robert is asked to look once — cost: a Safari-only decode error would show as wrong sun hours.
Task 13: Ruling: step 3 compares with PVGIS's horizon + SunCalc (2 min apart), not with shademap.app by eye — I cannot open a second tool by hand here; written into the validation file as "not done" — cost: the sun model is not independently checked.
Task 13: Ruling: speed is timed on the main thread with the worker's own code — DevTools CPU throttling does not reach a worker (measured 28 ms with and without 4×) — none.
Task 13: Ruling: MASK_SIZE_REST 512 → 384 (the plan's own rule) and MASK_SIZE_DRAG 192 → 128 (the same rule, not in the plan: 192 took 195 ms at 4×, target 120) — spec 7.1 and 7.6 updated — cost: a coarser mask (26 m cells at rest, 78 m while dragging).
Task 13: complete (tests: npm test →  Test Files 26 passed (26)  Tests 264 passed (264) ; npm run generate → exit 0, dist/_nuxt/shadow.worker-*.js built; validation: summits −3.1 m and +3.2 m at the real tops, Hallstatt horizon 38/48 within 2° of PVGIS, first sun 21 Dec 11:04 vs 11:06 (PVGIS); speed at CPU 4×: horizon 70 ms, mask 128 97 ms, mask 384 745–792 ms; measurements/phase-2-validation.md)
Phase 2 final review: fresh subagent (Opus) on df0b846..69e4a2e — "Ready to merge: With fixes", 0 Critical, 6 Important, 7 Minor.
Final: fixed the day at the spot rebuilt on every moment (1440 sun positions per clock tick) — "rebuilds the day at the spot only when the day changes" RED→GREEN, suite 273/273.
Final: fixed the worker queue of drag masks — one mask in flight, newest wish only — "keeps one mask in flight while dragging" RED→GREEN, suite 273/273.
Final: fixed a live clock asking a 384 mask every second — a new rest mask only when the sun moved 0.25° — "while live, asks for a new rest mask only when the sun has moved" (passed before the fix only because the flow never reached "ready" in node; GREEN after), suite 273/273.
Final: fixed "Try again" hanging when the worker script does not load — the engine moves to the main thread on the worker's error event — "moves to the main thread when the worker fails to load" RED (timeout) →GREEN, suite 273/273.
Final: fixed a new spot keeping "ready" for the old grids, and a stuck status when the check fails — status "checking" at once, a request counter, try/catch → "failed" — two tests RED→GREEN, suite 273/273.
Final: fixed a failed source going on downloading — pool starts no job after a failure, each source has its own abort — "starts no new job after one has failed" RED→GREEN, suite 273/273.
Final: fixed a place saved from AWS counting as not saved — any complete source counts, a complete source is tried first — two tests RED→GREEN, suite 273/273.
Final: browser after the fixes: checks/task12-mountains.mjs and task12-network.mjs give the same results as before (logs/final2-*.log), 0 new console errors.
Final: Ruling: useShadowTerrain uses onScopeDispose instead of onBeforeUnmount — works in a component and in a test scope — none.
Final: minor (deferred): Flat → Mountains on the same spot loads and decodes the place again; the card flashes "Loading · 0.0 of 0.1 MB".
Final: minor (deferred): a full storage makes cache.put throw, so a downloaded tile counts as failed.
Final: minor (deferred): a damaged cached tile is never fetched again.
Final: minor (deferred): Settings "Saved mountains" has no error handling; Clear during a load leaves tiles in a deleted cache.
Final: minor (deferred): nothing re-checks when the device comes back online.
Final: minor (deferred): the refraction cut at −2° jumps about 1° (only a high observer with a horizon below −1°).
Final: minor (deferred): a new canvas for every mask answer (garbage, not a leak).

## Phase 3 (Tasks 14 to 18)

Phase 3 start: Robert said "go on with Phase 3" (2026-12-03). BASE bccf9e9.
Task 14: Ruling: TerrainMesh gets a `terrainIndexCount` — the scene computes normals from the terrain triangles only, so the 200 m skirt does not bend the light at the edge — none, one more number in the answer.
Task 14: Ruling: both rings take `baseHeight` from the ground at the spot (near grid, else far), not only the far one — the two rings then always meet at the same zero — none.
Task 14: Ruling: engine.mesh() answers null when new grids arrived meanwhile (same generation rule as the horizon) — a stale mesh never reaches the scene — none.
Task 14: complete (commits bccf9e9..356103e, tests: npx vitest run → 282/282).
Task 15: EOX checked 2026-12-03: 200, 13200 bytes, CORS echoes https://lightkit.pages.dev.
Task 15: Ruling: imagery.ts also holds estimateImageryBytes, missingImagery and loadImageryRing (the plan names the 3D button's byte sum and the 6-at-a-time load but no function) — the stage stays thin — none.
Task 15: Ruling: the 6 parallel loads and the #3a4a3f fill sit in the IMAGERY object, next to the source they belong to, as DEM_SOURCES does — none.
Task 15: complete (commits 356103e..a5b23cc, tests: npx vitest run → 287/287).
Task 16: Ruling: the scene takes an `onError` option and turns off panning (`enablePan = false`), both named in the plan's decisions but not in the interface — none.
Task 16: Ruling: the camera is lifted 30 m above the ground under it on every control change (sampled from the two meshes) — maxPolarAngle alone keeps it above the spot's level, not above a mountain in front — none.
Task 16: Ruling: the far ring is drawn with polygonOffset, so where it lies under the near ring's edge the near ring wins, with no flicker — none.
Task 16: Ruling: a ring is not drawn where it has no picture (shader discard): the height grid is larger than its imagery mosaic, and its edge pixels were stretched into stripes (seen from far out in the browser) — the ring underneath, or the sky, shows there instead; the near skirt then is never seen — none.
Task 16: Ruling: the marker, the sun line and the height line ignore depth, so the spot stays findable behind a ridge — cost if wrong: the ring shows through a mountain when the camera is behind it.
Task 16: Ruling: dispose also calls renderer.forceContextLoss(), as the sky scene does — frees the GPU context at once on a phone — none.
Task 17: Ruling: useShadowTerrain takes `stage?: Ref<boolean>`; a far mask at MASK_SIZE_FAR = MASK_SIZE_REST / 2 (new constant) only at rest and only while the stage is open — test "asks a far mask at half the rest size only while the 3D stage is open" RED→GREEN — none.
Task 17: Ruling: stageLine "In sun · until 15:10" uses "until" for every state ("In shade · until 9:00", "The sun is down · until 07:35") — node-tested — none.
Task 17: Ruling: the 3D dialog says the total ("The 3D view needs the height data and the pictures for this place: about 5.8 MB") instead of "adds about 1.5 MB", because its number is the sum (plan) — title "Load the 3D view?" — none.
Task 17: Ruling: the 3D button reuses decideLoad: 'load' opens at once, 'ask' opens the dialog, 'offline' and 'unavailable' open the stage, which shows the same texts as the reading card — none.
Task 17: Ruling: after Load in the 3D dialog the page answers the heights' own question for the user (one Load, not two) — none.
Task 17: Ruling: a short credit line sits under the stage's bar (EOX and Mapterhorn, full text behind the ⓘ): there is no map attribution in the stage, and CC BY asks for a visible credit — none.
Task 17: Ruling: the Close and ⓘ buttons of the stage sit on glass — against a bright day sky the faint ink vanished (seen in the browser) — none.
Task 17: Ruling: 2D against 3D compared by eye at Hallstatt 21 Dec 13:04 (screenshots map-1304 and 3d-above-1304): same lit north part of the lake, same slanted shade edge — none.
Task 17: Ruling: the memory check counts on the real build (serve-dist.mjs): dev mode keeps components for its devtools. Dev +10.8 %, build +8.9 % after 10 openings and +2.9 % from 10 to 20 (it levels off) — cost if wrong: a slow leak of ~60 KB per opening.
Task 17: browser (dev, 1440×900): dialog 5.8 MB, ready 2.2 s, reopen 0.5 s without a question, 0 draw calls in 3 s idle, 104 after one turn, touch turns, offline opens, no-WebGL note and Close work, night dark with no sun. 390×844 and 844×390: buttons on screen, icons centred 0.00 px, bar tap works. Real build: three.js (576 KB) only in a chunk loaded by import(); the page chunk is 44 KB.
Task 18: no phone connected; plans/2026-12-03__shadow-planner/measurements/phase-3-phone.md says so, with the desktop numbers and the steps for a phone. Near segments on a coarse pointer stay 384.
Task 16, 17: complete (commits a5b23cc..e537092, tests: npx vitest run → 290/290, generate exit 0).
Final (Phase 3): fresh reviewer (opus) over bccf9e9..ccf765d: 0 Critical, 3 Important, 3 Minor plus 4 smaller items, 5 declined to judge.
Final: fixed the 3D view drawing a frame every second while live — sunMovedFor3d (0.05°) — "ignores a live clock tick" and "redraws for a real move…" RED→GREEN; browser 39 → 0 draw calls in 3 s idle on today; suite 293/293.
Final: fixed a new spot while the stage is open keeping the old terrain, and loading the new place without its own question — the stage rebuilds on a spot change with a new canvas (a disposed scene's context is lost), the page clears stageApproved — browser check task17-review.mjs RED (stage stayed ready, no dialog) → GREEN (Zermatt: "Load the mountains? … 3.4 MB", then ready); suite 293/293.
Final: fixed the mask size when the worker fails (engine cuts to 128, the size said 384/192; also skewed the 2D map since Phase 2) — size from the answer's length — "takes the mask size from the answer" RED→GREEN; suite 293/293.
Final: fixed (re-graded Minor → Important: every first 3D opening of a keyboard user) the focus after closing a stage opened through the dialog — back to "3D view" — browser RED (body) → GREEN (3D view button).
Final: fixed (re-graded Minor → Important: a screen reader read the clock every minute while live) — only the state is aria-live — browser RED (live text held "00:10") → GREEN.
Final: browser after the fixes: task17-stage.mjs gives the same results (ready 1.1 s, reopen 0.3 s, 0 errors).
Final: minor (deferred): bitmaps stay open on an interrupted opening until garbage collection (up to ~25 MB for a moment).
Final: minor (deferred): "Load" in the 3D dialog does not restart a failed or offline Mountains load; the stage shows the failure without its own "Try again".
Final: minor (deferred): a quick close and reopen together with an engine change could, in theory, start two builds (building flag cleared before the session check).
Final: minor (deferred): without the Cache API the 3D dialog says "about 0.1 MB".
Final: minor (deferred): `pool` in demLoader.ts lost its doc comment (missingPlaceBytes sits between).
Final: minor (deferred): after a spot change in the stage, the new place's heights question names only the heights (3.4 MB); its pictures (~1.5 MB) then load without their own number.
Final: Ruling: overlap band 4.5–5 km, where a coarse far ring can rise above the near ring in a narrow valley — stands: cosmetic, no crack seen from any tested angle — cost if wrong: a coarse patch at the near ring's edge.
Final: Ruling: both mosaic canvases (~25 MB) stay referenced while the stage is open — stands: the textures need them; freed on close — cost if wrong: memory on an old phone.
Final: Ruling: near mosaic over 4096 px at high latitudes — stands: three.js scales it down — cost if wrong: memory, not a wrong picture.
Final: Ruling: the "offline" path opens the stage, which then fetches pictures if navigator.onLine lied — stands: heights are not loaded offline, so no build starts unless they are saved; rare — cost if wrong: ~1.5 MB without a question.
Final: Ruling: a mesh request cannot be cancelled — stands: a quick close costs a few hundred ms of worker time — none for the answer.
Final: fin-patch 0.0.21 → 0.0.22; tests 293/293, generate exit 0.

## Phase 5 (2026-12-04)
Pre-sun: 5a92446 the 3D sun glows (canvas texture, additive), Robert's request before Phase 5.
Task 24: Ruling: an hour whose `time` is not a number is skipped, not turned into a sample — the plan is silent; a sample needs a start — cost if wrong: none seen, Open-Meteo always sends numbers.
Task 24: complete (commit a82b5a7, tests: npx vitest run → 307/307)
Task 25: Ruling: a 15 s time limit on the forecast request (`SKY_TIMEOUT_MS`), then the `error` state with Retry — one check run waited over 15 s and the row would have said "Loading" for ever; the plan is silent — cost if wrong: on a very slow line the forecast gives up early; Retry asks again.
Task 25: Ruling: the request counter in the check wraps `fetch`, not the resource-timing list — map tiles fill that list (250 entries) — none.
Task 25: Ruling: the cache lives at module level, shared across page visits — going to /solar and back does not ask again — cost if wrong: none, it is still valid for one hour only.
Task 25: complete (commit 854e0bc, tests: npx vitest run → 307/307; browser check phase5-sky.mjs at 1440 and 390, light and dark: all lines pass)
Task 26: Ruling: the wind particle layer moves from zIndex 6 to 5, like every other weather layer — at 6 it tied with the shadow mask and drew over it; on /solar nothing else sits at 6 and the particles are still added after the arrows, so they still draw over them — cost if wrong: none seen.
Task 26: Ruling: the chip comes through a new `overlay` slot of LocationPicker, placed under the floating search panel (phone) or 8 px under the map's top edge (desktop) — the plan names no mechanism; the page cannot see the panel's height — cost if wrong: one more slot to keep.
Task 26: Ruling: the chip uses the white map-button pill, not `.glass-panel` — the glass pill measured pale text on grey over dark imagery — none.
Task 26: Step 3 with a real OpenWeather key (Clouds over the mask, a tile layer with the key) is NOT checked: the test browser has no key, and the key is never handled by me. Robert's step.
Task 26: complete (commit f50ad2b, tests: npx vitest run → 307/307; browser check phase5-map.mjs at 1440 and 390, light and dark, without a key: all lines pass)
Task 28: docs (AGENTS rule 9 and weather notes, README, BACKLOG); tests 307/307; generate exit 0; fin-patch 0.0.27 → 0.0.28.
Final review (fresh reviewer, opus): no Critical; 1 Important, 6 Minor.
Final: fixed an old forecast stayed on screen for ever (Important) — isFresh test RED→GREEN, browser phase5-review-fixes.mjs (1) RED→GREEN, suite 308/308.
Final: Ruling: re-graded Minor 6 (chip over a map with no weather layer) to Important — it breaks product rule 9 ("says so" only when true) — fixed: LocationPicker emits the layer really drawn; phase5-review-fixes.mjs (6) RED→GREEN.
Final: Ruling: re-graded Minor 4 (focus lost when the Sky buttons swap) to Important — AA keyboard use — fixed: focus moves to the opposite button; phase5-review-fixes.mjs (4) RED→GREEN.
Final: minor (deferred): every request failure says "no connection", also a 429 or 5xx.
Final: minor (deferred): returning to a failed spot within 400 ms shows the error for a moment before "Loading".
Final: minor (deferred): aria-live covers the whole Sky row, so dragging across hours re-announces the label and the link.
Final: minor (deferred): the wind lines/arrows choice (`dpt:wind-animate`) is still shared with /solar.
Final: minor (deferred): no node test for useShadowSky's race logic; fog comes only from visibility (Open-Meteo sends no fog probability).
Final: fin-patch 0.0.28 → 0.0.29; tests 308/308; generate exit 0.
