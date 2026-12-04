# The app menu as a dropdown

Date: 2026-12-04. Asked by Robert: "Make that menu not a fullscreen layer, but just a
simple dropdown, nicely styled using the CSS that is already in place … accessible,
AA+, with a bit of animation (e.g. an unfolding fan)."

## What changes

- `app/components/AppMenu.vue`: the full-screen dialog becomes a dropdown that hangs
  from the ☰ button (right edges in line). Same content: Tools (All tools + each tool,
  with its ⓘ) and More (Light phases, About ND filters, Settings).
- `app/assets/css/main.css`: `.menu-sheet` (nearly opaque surface, offset shadow),
  the Venetian-blind animation (the lower edge drops in jerks with three
  hitches and a bump; each row turns open like a slat as the edge passes), the ☰ → ✕ icon morph. The old `menu-reveal` keyframes go.
- `app/components/Wordmark.vue`: doc comment only (the menu no longer repeats it).

## Accessibility

- Disclosure pattern: `<button aria-expanded aria-controls>` + `<nav aria-label="Main">`
  with two labelled lists. Not `role="menu"` (these are page links).
- Open: focus goes to the current page's link (or the first). Arrows, Home, End move
  between rows. Escape, a click outside, Tab past either end: close, focus back on ☰.
- ⓘ opens the info dialog above the open menu; closing it puts focus back on the ⓘ.
- Text on the panel clears 4.5:1 in both themes over any background (97 % / 95 % opaque).
- Reduced motion: the global rule removes the animation; the panel just appears.

## Checks

`checks/menu.mjs`, run with `node plans/2026-12-04__dropdown-menu/scripts/probe.mjs
plans/2026-12-04__dropdown-menu/checks/menu.mjs`.

## Round 2 (Robert, same day)

- Bug: the menu showed, vanished, showed again. Cause: the fan's mask angle fell
  back to 0° (hidden) when its 420 ms animation ended, until Vue removed the class
  at 640 ms. Fix: the fan is gone; every new keyframe fills `both` and ends open.
- New animation: a Venetian blind, clunky on purpose. `checks/blind-frames.mjs`
  samples the panel every 30 ms and fails if it is ever hidden after it started.

## Round 3 (Robert, same day)

- The blind is gone. The menu now shows and hides with a plain fade
  (150 ms in, 100 ms out).

## Round 4 (Robert, same day)

- "All tools" is its own row at the top: a grid icon, body text, a line under it.
  The "Tools" group holds only the tools. It is amber when you are on the start page.
