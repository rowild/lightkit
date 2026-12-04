# The Shadow Planner's start-page plate

Date: 2026-12-04. Robert: "The preview cards are all so nicely animated and have really
good graphics. Please … create something similar for the shadow planner."

## Direction

The Solar and ND plates share one world: a dark sky, a thin white-line instrument
(a bow with hour beads; a dial with labels) and one slow light event. The Shadow
plate was a painted daytime desert with a faint overlay. It now joins the family:

- A sundial at dusk: a post on a ground dial with hour ticks (labels 6, 9, 12, 15, 18).
- The sun crosses the sky in 26 s. An amber dashed ray runs from the sun over the
  post's top to the tip of the shadow (the 3D view's sun line, as a drawing).
- The shadow sweeps round the dial: long at morning, short at noon, long again.
  Each hour tick lights up as the shadow passes it.
- Late in the day the sun drops behind the ridge on the right and the ground turns
  blue before sunset: what Mountains mode knows and flat ground does not.

## Files

- `scripts/build-card-art.mjs`: new painter `paintShadowDial`, output
  `public/cards/shadow-dial.webp` (new file; `shadow-live.webp` stays as it was).
- `app/components/home/ShadowOmen.vue`: rewritten. Frames computed once with a
  parallel projection, written as CSS @keyframes, so ToolPlate's off-screen pause
  works. Rest frame (reduced motion): early afternoon.
- `app/data/tools.ts`: the Shadow tool's art is `/cards/shadow-dial.webp`.

## Rulings

- The ray is a unit line scaled to length, with stroke width and dashes divided by
  the same length per frame. `vector-effect: non-scaling-stroke` made Chrome drop it
  at steep angles (seen near noon).
- `public/cards/shadow-live.webp` was unused; deleted on Robert's word, with its
  entry in the picture script.

## Also in this round

- Footer (`app/layouts/default.vue`): "rowild – web development for music and
  culture", "rowild" links to rowild.works as before.

## Round 2: the plate text (all live plates, `app/components/home/ToolPlate.vue`)

- The note always takes two lines of height, so every title stands at the same height.
- "Open" sits in the bottom right corner (21 px in), 10 px. At rest: plain ink at 55 %
  (5.4:1). Robert suggested 65 % transparent; that would be about 2.7:1, under AA, so
  45 % transparent. On hover or keyboard focus: amber at 100 %.
- `checks/plate-text.mjs` measures all of this at 1440, 1024 and 390.
