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
