# The start page's entrance, and the version in the footer

Date: 2026-12-04. Robert: no version in the footer; the start-page animation is
"boring and very WordPress". Keep the letter-by-letter title; the subtitle comes in
earlier, over the title's end. Tool plates "evolve" from the row's centre, scale 0
to 1, left first, then right, then the middle one. Planned plates fall from below
the first row, overshoot and wobble into place, staggered.

## Built

- `app/utils/startIntro.ts`: `addStartIntro(tl)` adds the start page's parts to
  the layout's GSAP timeline. Lead at 0.28 s (the title still writing), hero curve
  at 0.45 s, plates from 0.55 s every 0.16 s (expo.out), planned plates from 1.3 s
  every 0.11 s (elastic.out(1, 0.55) for the move, 0.2 s fade).
- `app/pages/index.vue`: parts marked `intro-item` + `data-intro`; the tool
  section on z-10, so the planned plates start hidden behind it.
- `app/layouts/default.vue`: uses `addStartIntro`; other pages keep the fade-up.
  Footer: `v0.0.23` (from package.json) beside the theme switch.
- `app/assets/css/main.css`: `.intro-item` hidden while `js-loading`, shown at
  once under reduced motion.

## Checked (`checks/`)

- Recorded every frame: plates start at x 720 (row centre) with width 0, left
  grows at 1.0 s, right at 1.2 s, middle last; planned plates start at y 571
  (behind the row), overshoot to 873, settle at 831.
- Reduced motion: 12 of 12 parts shown at once. /solar still fades in. Phone: no
  transform left after the intro. Tests 293/293.

## Also: the Drone chip removed (same day)

Robert: a drone films the ground, so the drone's own sun is useless. The chip row
is Ground 0, Person 2, Tree 15 (`ShadowReading.vue`); the field still takes 0 to
120 m. `checks/chips.mjs`: three even chips at 1440 (150 px) and 390 (107 px).

## Also: "Subject height" (same day)

Robert chose "Subject height" for the label (not "thing"). The visible "m" in the
field is `aria-hidden`, so the field's name is "Subject height in metres".
`checks/label.mjs`: one line at 1440, 390 and 320.
