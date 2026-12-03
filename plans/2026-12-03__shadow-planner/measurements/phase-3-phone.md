# Phase 3: the 3D view on a phone

Plan Task 18, Step 1. Target: 30 frames per second while turning, ready within
15 s after Load on a normal connection.

**No phone was connected on 2026-12-04.** Nothing in this file is measured on
a phone. The near mesh stays at 384 quads per edge on a coarse pointer, as
planned.

## What was measured instead (desktop Chrome, headless, 2026-12-04)

| What | Result |
|---|---|
| Load → ready, new place (heights and pictures) | 2.2 s |
| Open again, place saved | 0.5 s |
| Draw calls in 3 s with nothing moving | 0 |
| Draw calls for one turn | 104 |
| Heap after 10 openings, real build | +8.9 % (then +2.9 % for 10 more) |
| 390 × 844 and 844 × 390 | Close and ⓘ on screen, icons centred 0.00 px, the bar works |

## To do on a phone

1. Open https://lightkit.pages.dev/shadow after the branch is deployed.
2. Pick a place in the mountains, tap "3D view", tap "Load".
3. Note the seconds from "Load" to the picture.
4. Turn the view with one finger for 10 s. Note whether it stutters.
5. If it stutters: set the near quads on a coarse pointer to 256
   (`SEGMENTS.nearCoarse` in `app/components/shadow/ShadowStage.vue`).
