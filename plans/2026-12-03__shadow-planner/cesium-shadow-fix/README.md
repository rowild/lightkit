# A fix for CesiumJS issue #9641: terrain outside the view casts no shadow

Written and tested on 2026-12-03 against `cesium` 1.148.1 (`@cesium/engine` 26.7.0).

- The fix: `cesium-9641-offscreen-terrain-shadows.patch` (3 files, 82 lines added, 2 changed).
- The issue: https://github.com/CesiumGS/cesium/issues/9641 (open since 2021).
- State: it works in a controlled test. It is **not** tested on real terrain and **not** on a
  phone. It is not sent to Cesium (see `BACKLOG.md`, "Nice to have / nice to do").

## The bug in plain words

Cesium draws shadows with a "shadow map": a picture of the world taken from the sun.
Only things that are in that picture can cast a shadow.

Two things in Cesium keep a mountain out of that picture:

1. **Cesium only loads the terrain tiles that the camera can see.**
   `GlobeSurfaceTileProvider.computeTileVisibility` returns `Visibility.NONE` for every
   tile outside the camera's view. A ridge beside or behind the camera has no geometry in
   that frame, so nothing can draw it into the shadow map.
2. **The shadow map looks only 1000 m toward the sun.** `ShadowMap.js`,
   `fitShadowMapToScene`, has the fixed line `max.z += 1000.0`. A ridge that hides a low
   sun is often 5 to 20 km away along the light.

A third setting adds to it but is not a bug: `ShadowMap.maximumDistance` (default 5000 m)
limits how far from the camera shadows are **drawn**. An app can raise it.

## The fix

| File (`packages/engine/Source/Scene/`) | Change |
|---|---|
| `ShadowMap.js` | New public property `casterDistance` (default `1000.0`, the old fixed value). `fitShadowMapToScene` uses it. |
| `GlobeSurfaceTileProvider.js` | New property `offscreenShadowCasters` (default `true`). New function `isOffscreenShadowCaster`. In `computeTileVisibility`, a tile outside the camera's view is kept when it lies inside a shadow map's culling volume, and marked `shadowCasterOnly`. Its draw command gets `cull = true` and `receiveShadows = false`. |
| `GlobeSurfaceTile.js` | New field `shadowCasterOnly` (default `false`). |

Why it is safe:

- `Scene.updateAndRenderPrimitives` calls `updateShadowMaps(scene)` **before**
  `scene._globe.render(frameState)`. So the shadow volume of the current frame is known
  when the globe picks its tiles.
- Globe draw commands have `cull = false`, because the tile selection has already tested
  them against the camera. A caster-only tile did not pass that test, so its command gets
  `cull = true`: the scene then removes it from the colour passes and tests it against
  each shadow cascade. The pooled commands get the flag set for every tile.
- `receiveShadows = false` keeps caster-only tiles out of the near and far fit that
  places the shadow cascades (`View.createPotentiallyVisibleSet`).
- With both defaults untouched (`casterDistance` 1000) the only new behaviour is that
  off-screen tiles inside the old 1000 m volume are loaded. With
  `offscreenShadowCasters = false` the tile selection is the old one.
- No shadows, the sun below the horizon, 2D and Columbus view, a translucent globe: the
  new function returns `false` at once. At night the test shows 0 extra tiles.

How an app uses it:

```js
const viewer = new Cesium.CesiumWidget('stage', { shadows: true, terrainShadows: Cesium.ShadowMode.ENABLED })
viewer.scene.shadowMap.casterDistance = 30000   // metres toward the sun; ridge height / sin(sun altitude)
viewer.scene.shadowMap.maximumDistance = 20000  // optional: draw shadows farther from the camera
```

## The test

A flat world with one ridge: 2000 m high, north to south, 6.07 km east of the spot
(47° N, 11° E). The sun is low in the east (20 March 2026, 06:20 UTC, 9.5° up). The
ridge stands 18° above the horizon, so the spot **must** be in shadow. The test reads
the ground colour beside the spot and compares it with this geometry.

- `cam=top`: the camera looks straight down from 1500 m. The ridge is out of view.
- `cam=oblique`: the camera looks east from the west. The ridge is in view.
- `dx=N`: the spot moves N km west, to find the end of the shadow. The shadow must end
  11.8 km west of the ridge.

### Results (Chrome 158, 1100 × 750, all in `results/results-*.json`)

| Case | Cesium | Must be | Drawn | Tiles | of them caster-only | Verdict |
|---|---|---|---|---|---|---|
| top view | untouched | shadow | **sun** | 6 ¹ | 0 | **wrong** (the bug) |
| oblique view | untouched | shadow | **sun** | 44 ¹ | 0 | **wrong** (the 1000 m limit) |
| oblique view, `maximumDistance` 20000 | untouched | shadow | shadow | 44 ¹ | 0 | correct (ridge in view and in range) |
| top view, fix on | patched | shadow | shadow | 108 | 58 | **correct** |
| top view, fix off | patched | shadow | sun | 50 | 0 | wrong (old behaviour is kept) |
| oblique view, fix on | patched | shadow | shadow | 333 | 64 | **correct** |
| oblique view, fix off | patched | shadow | sun | 269 | 0 | wrong (old behaviour is kept) |
| top view, fix on, spot 5 km west (0.59° inside the shadow) | patched | shadow | shadow | 106 | 56 | **correct** |
| top view, fix on, spot 6.5 km west (0.58° outside the shadow) | patched | sun | sun | 104 | 59 | **correct** |
| oblique view, fix on, spot 5 km west | patched | shadow | shadow | 337 | 64 | **correct** |
| oblique view, fix on, spot 6.5 km west | patched | sun | sun | 330 | 68 | **correct** |
| top view, fix on, 09:00 UTC (sun 33° up, above the ridge) | patched | sun | sun | 127 | 77 | **correct** |
| top view, tile part only (`casterDistance` 1000) | patched | shadow | sun | 101 | 51 | wrong: both parts are needed |
| top view, distance part only (`casterDistance` 30000) | patched | shadow | sun | 50 | 0 | wrong: both parts are needed |
| oblique view, fix on, `maximumDistance` 20000 | patched | shadow | shadow | 448 | 179 | **correct** |
| top view, fix on, `maximumDistance` 20000 | patched | shadow | shadow | 108 | 58 | **correct** |
| top view, fix on, night (02:00 UTC) | patched | (no shadows at night) | no shadow | 50 | **0** | no extra work at night ² |

¹ The first three runs had a canvas of 300 × 150 pixels (the test page's style was
missing), so their tile counts are small. The verdicts do not depend on that.
² The page prints `WRONG` for this row, because its formula does not know the night.
Cesium draws no terrain shadows when the sun is down. The row only proves "0 extra tiles".

### What the numbers say

- The fix makes the shadow correct in both views, and the end of the shadow is right to
  better than ±0.6° of sun height (about ±750 m on the ground at 12 km).
- Each half alone does nothing. Both are needed.
- The cost: the top view loads about twice the tiles (50 → 108). The oblique view loads
  24 % more (269 → 333). With `maximumDistance` 20000 it is 448.

## Limits (honest list)

1. **Tested on a synthetic ridge only.** Real terrain (Cesium World Terrain, Mapterhorn)
   is the job of the plan's Task 19 (the spike). It needs a token that Robert creates.
2. **Not tested on a phone**, and not for frame rate. Only tile counts are measured.
3. **Shadows are still drawn only within `maximumDistance` of the camera.** That is
   Cesium's design. Past it the ground is drawn sunlit (see
   `screenshots/patched__cam-oblique-fix-1.png`). `ShadowMap.MAXIMUM_DISTANCE` is 20000.
4. **A large `casterDistance` lowers the depth precision** of the shadow map, and the
   shadow bias grows with it. At 30000 m the test showed no fault, but small things
   (trees, masts) may lose their contact shadow.
5. **Caster-only tiles also load their imagery.** That costs download for pixels that
   nobody sees. A complete upstream fix should skip it.
6. **The detail of a far caster follows the camera distance.** A ridge 30 km away is a
   coarse mesh. For mountains that is enough; for a sharp, thin object it is not.
7. **Only the 3D globe.** In 2D and Columbus view the fix does nothing.
8. **`casterDistance` is set by the app.** A complete fix could set it by itself from
   the sun's height and the highest terrain near the view.
9. **It patches a private part of Cesium.** Pin `cesium` to an exact version. A new
   Cesium version needs a new look at the patch.

So: with the fix, Cesium's drawn shadow can be trusted much more. The product rule
stays: the words "in sun" and "in shade" come from our own calculation, never from a
drawn shadow.

## How to apply it

In a project that imports `cesium` through a bundler (Vite, Nuxt, webpack):

```bash
patch -p3 -d node_modules/@cesium/engine < cesium-9641-offscreen-terrain-shadows.patch
```

- It changes the source files that the bundler reads. The ready-made file
  `node_modules/cesium/Build/Cesium/Cesium.js` is **not** changed.
- Vite keeps a ready copy of Cesium in `node_modules/.vite`. Start it once with
  `--force` after the patch, or it serves the old copy.
- In a checkout of the Cesium repository: `git apply cesium-9641-offscreen-terrain-shadows.patch`.

## How to run the test again

All commands from the LightKit top folder, after `source ~/.nvm/nvm.sh && nvm use`.

```bash
F="$PWD/plans/2026-12-03__shadow-planner/cesium-shadow-fix"

# Server for the patched Cesium (port 4174). It builds its own copy in node_modules/.vite-patched.
TMPDIR="$F/tmp" node_modules/.bin/vite "$F" --config "$F/vite.patched.config.mjs" --port 4174 --strictPort > "$F/logs/vite-patched.log" 2>&1 &

# Run cases in a hidden Chrome. Results: logs/results-<label>.json (copy them to results/ to keep them in git), pictures: screenshots/.
cd "$F" && BASE=http://localhost:4174/ node scripts/run.mjs my-run "cam=top&fix=1" "cam=top&fix=0"
```

The folder's `node_modules` holds the **patched** files now. The untouched files are
beside them as `*.js.orig` in `node_modules/@cesium/engine/Source/Scene/`. The first
server (port 4173) served a copy that Vite built before the patch
(`node_modules/.vite`); a fresh start of it with `--force` would build the patched files.

## Files in this folder

| Path | What it is |
|---|---|
| `cesium-9641-offscreen-terrain-shadows.patch` | **The fix.** Keep. |
| `README.md` | This file. Keep. |
| `index.html`, `test/main.js` | The test page. |
| `scripts/run.mjs` | Runs test cases in a hidden Chrome and saves results and pictures. |
| `vite.patched.config.mjs` | Gives the second server its own build cache. |
| `package.json`, `package-lock.json` | Pin `cesium` 1.148.1 for the test. |
| `results/`, `screenshots/` | Results and pictures of the runs of 2026-12-03. |
| `logs/` | Run logs, the `npm install` log, the server logs. Git ignores this folder (the project's rule for `logs`). |
| `.gitignore` | Keeps `chrome-profile/` and `tmp/` out of git. |
| `node_modules/`, `chrome-profile/`, `tmp/` | Working folders. See `../CLEANUP.md`. |
