# Shadow Planner: research read-out

Researched on 2026-12-03. Three web surveys and one read of the Cesium code in
`/Users/robertwildling/Desktop/_WWW/_PWA GEO-MOVER/geo-mover` (read only).

Marks: **[V]** read on the page or measured that day. **[I]** inferred.
**[M]** from memory, not checked.

This file replaces the August 2026 table in `BACKLOG.md` ("Research: 3D globe
libraries that can render shadows"). That table was wrong or incomplete in four
places, see section 1.

---

## 0. The five findings that shape the plan

1. **No 3D engine gives a trustworthy "sun or shadow" answer by itself.** Every
   engine uses a shadow map. A shadow map only knows the terrain the camera
   sees. CesiumJS has an open bug for exactly our case: terrain outside the view
   does not cast, so a shaded valley turns sunlit when you zoom in (issue #9641,
   open since 2021) [V]. **Update, 2026-12-03:** we wrote a fix for it and
   tested it on a synthetic ridge (`cesium-shadow-fix/README.md`). It works
   there. The finding stays true for Cesium as it ships, and the rule "the
   answer is calculated" stays.
2. **The answer must come from our own calculation on height data.** March from
   the spot toward the sun over a height grid. It is exact for far ridges, it is
   small, it works offline, and it runs under node tests. One open-source app
   does it this way (Iconem terrain-viewer, MIT) [V].
3. **A free, legal height source exists: Mapterhorn.** No key, CORS open, 1 m
   source data in Austria, 0.5 m in Switzerland, and offline storage is allowed
   in writing [V].
4. **Google 3D "excerpts" are not an option.** The terms forbid extraction,
   storing, offline use and derived models. For EEA billing accounts the API
   answers 403 since 2025-07-08 [V].
5. **The JVDS website has no Cesium.** Its globe is plain three.js. The Cesium
   code is in GEO-MOVER. It has no shadow code, and Cesium is not really lazy
   there (section 5).

---

## 1. Engines and libraries: does TERRAIN cast a sun shadow?

| Option | Terrain casts shadow | Licence | Key / cost | JS gzip | Offline | Notes |
|---|---|---|---|---|---|---|
| **Own ray march / horizon test on DEM tiles** | Yes, exact per point, any distance | own code | none | about 0 | yes | The plan's core. |
| **Own three.js scene + our shadow mask** | Yes (the mask is the truth) | own code, three is shipped | none | 0 new (three chunk is 157 KB gzip, already in the app) | yes | Plan level "3D view". |
| CesiumJS 1.148.1 (2026-12-02) | Yes, with limits | Apache-2.0 | none for the library; ion free plan is non-commercial | 1.34 MB + assets | only with own tiles | See section 4. |
| Giro3D 2.0.9 (2026-12-01) | Yes (three.js shadow map), plus a `SunExposure` tool | MIT | none | not measured | yes [I] | Peer deps `ol ~10.8.0`, `three ^0.180.0`, `proj4`. LightKit has ol 10.10 and three 0.186: the pins must be checked. Demo: https://giro3d.org/latest/examples/map-shadows.html |
| 3DTilesRendererJS 0.5.4 + three | Yes via three.js shadow maps [I] | Apache-2.0 | none with Terrarium | 30–115 KB | yes [I] | New `TerrariumMeshPlugin` (0.5.2, 2026-08-24). Has an "offscreen shadows" example. |
| MapLibre GL JS 6.20.0 | No in core | BSD-3 | none | 301 + 159 KB | yes | v6.13 added `renderToTerrainTile`, which the Iconem app uses for ray-marched shadows. |
| Mapbox GL JS 3.36.1 | **No.** Terrain only receives | proprietary | token; 50k loads free | 529 KB | no | Only extrusions and models cast [V, source]. |
| deck.gl 9.4.2 | Partly, experimental | MIT | none | up to 580 KB | yes | One shadow map fitted to the view; open bugs #10960, #10961. |
| ArcGIS Maps SDK 5.2 | **No** | proprietary | account | very large | no | "Terrain doesn't cast shadows." [V] |
| iTowns | unconfirmed (only in `next`) | CECILL-B / MIT | none | 245–411 KB | yes [I] | |
| OpenGlobus 0.28.7 | unconfirmed | MIT / Apache | none | 225 KB | ? | |
| ShadeMap SDK 0.68.2 | Yes (GPU ray march) | **proprietary**, source closed | key; free on localhost only | 21.5 KB + MapLibre or Leaflet | no [I] | No OpenLayers version. Has `isPositionInSun`, `getHoursOfSun`. |
| Shadowmap.org, TPE Web 4.0, PeakFinder | Yes | products | paid or embed | n/a | no | Useful to compare our results against. |

Dead or no terrain shadows: harp.gl (archived), WebGLEarth (unmaintained),
Tangram, Threebox (models only), procedural-gl-js (last push 2021).

Sources: https://github.com/CesiumGS/cesium/issues/9641 ·
https://cesium.com/learn/cesiumjs/ref-doc/ShadowMap.html ·
https://github.com/mapbox/mapbox-gl-js/blob/main/3d-style/render/shadow_renderer.ts ·
https://developers.arcgis.com/javascript/latest/references/core/webscene/SunLighting/ ·
https://github.com/visgl/deck.gl/issues/10961 ·
https://giro3d.org/latest/apidoc/classes/entities_Map.Map.html ·
https://github.com/NASA-AMMOS/3DTilesRendererJS/blob/master/src/three/plugins/API.md ·
https://github.com/maplibre/maplibre-gl-js/blob/main/CHANGELOG.md ·
https://shademap.app/about/

### Techniques beyond shadow maps, with open code

- **Per-pixel ray march over DEM tiles**: Iconem terrain-viewer, MIT. Near mosaic
  plus a far mosaic three zooms coarser (50 to 300 km). Earth curvature,
  refraction, soft edge over the 0.53° sun disc. It has a line-for-line CPU twin
  `sunVisibilityCpu()`. Docs: https://terrain-viewer.iconem.com/docs/dev/lighting-effects/
  · https://github.com/Iconem/terrain-viewer
- **Line sweep**, O(n), CPU workers, Mapterhorn tiles (rreusser, 2026-04; code
  licence not stated): https://rreusser.github.io/notebooks/line-sweep-terrain-lighting/
- **PVGIS horizon profile** per point, no key, but no CORS header, so a browser
  cannot call it. Good as a test oracle from the command line:
  `https://re.jrc.ec.europa.eu/api/v5_3/printhorizon?lat=..&lon=..&outputformat=json`

For scale: a ridge 2000 m above the spot, with the sun 5° up, casts about 23 km.
At 2° it is 57 km. Golden hour is 0° to 6°, so a far field is required.

---

## 2. Height data (DEM) and imagery

Sample tiles near Innsbruck (47.27 N, 11.39 E), measured 2026-12-03.

| Source | Licence | Key | CORS | Format | Detail in the Alps | KB per tile | Offline cache |
|---|---|---|---|---|---|---|---|
| **Mapterhorn** `https://tiles.mapterhorn.com/{z}/{x}/{y}.webp` | source licences (CC BY class), none added | no | `*` | Terrarium, WebP, 512 px | AT 1 m, CH 0.5 m, Bavaria 1 m, Bozen 2.5 m, else 30 m | z10 171 · z11 117 · z12 106 · z13 87 · z14 100 | **yes, in writing** |
| **AWS Terrain Tiles** `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png` | mixed open, attribution list | no | `*` (seen on GET by the survey; a HEAD showed none) | Terrarium, PNG, 256 px | AT 10 m, rest about 30 m | z10 150 · z12 120 · z13 100 · z14 97 | yes [I] |
| swisstopo terrain | OGD, "©swisstopo" | no | `*` | quantized-mesh | CH 0.5–2 m | 27–114 | yes |
| Cesium World Terrain (ion) | ion terms | token | `*` | quantized-mesh | not verified | – | **no** (terms §2.2.2) |
| MapTiler Terrain RGB | MapTiler terms | key | ? | Terrain-RGB | about 30 m | – | no |
| Mapbox Terrain-DEM | Mapbox terms | token | – | Terrain-RGB | z14 | – | no, Mapbox SDK only |
| Esri Terrain3D | Esri Master Agreement | none | `*` | LERC | 2.4 m/px | 31–99 | no |
| OpenTopography API | per dataset | secret key, 50 calls/day | – | GeoTIFF | 30 m | – | not for browsers |

Mapterhorn facts [V]: https://mapterhorn.com/faq/ says "Yes, offline storage and
caching is in accordance with the source data licenses to the best of our
knowledge", "Currently it does not have rate-limiting", no own licence added.
Attribution: link to https://mapterhorn.com/attribution. Hosted on Cloudflare,
`cache-control: public, max-age=604800`. It is a young, donation-funded project
with no SLA, so the plan keeps AWS as a fallback (same Terrarium formula).

AWS attribution list: https://github.com/tilezen/joerd/blob/master/docs/attribution.md

### Imagery to drape over a 3D terrain

| Source | Licence | KB per 256 px tile | Offline |
|---|---|---|---|
| **EOX Sentinel-2 cloudless 2017** `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2017_3857/default/g/{z}/{y}/{x}.jpg` | CC BY 4.0 (2016 and 2017 layers); 2018+ are CC BY-NC-SA | 9–23 (measured 13 at z14, 18 at z11) | yes ("cache tiles on your own CDN or device") |
| basemap.at Orthofoto (Austria only) | CC BY 4.0, "Datenquelle: basemap.at" | 17–28 | yes |
| Esri World Imagery (the app's "World" basemap today) | Esri Master Agreement, "not intended to be used to export tiles for offline" | 19–29 | no |
| tile.openstreetmap.org | "Offline use is not permitted" | – | no |

EOX credit text: `Sentinel-2 cloudless - https://s2maps.eu by EOX IT Services GmbH
(Contains modified Copernicus Sentinel data 2017)`. EOX is 10 m per pixel, max
zoom 14. CORS echoes the origin.

**An old risk, not part of this plan:** `public/sw.js` caches Esri and
OpenStreetMap tiles for offline use today. Both terms speak against offline
use. This is noted in `BACKLOG.md` by Task 7.

### How many tiles, how many MB

The count depends on the latitude, because Web Mercator stretches toward the
poles. With fixed zooms 13 and 10: Innsbruck needs 16 + 16 tiles, Reykjavik
36 + 30. So the plan picks the zoom from a target ground resolution
(`zoomForResolution`), which keeps the count between 9 and 25 tiles per ring.

Innsbruck, Mapterhorn: near ring 16 × 87 KB = 1.4 MB, far ring 16 × 171 KB =
2.7 MB. **About 4 MB for "Mountains".** EOX imagery for the 3D view: 49 × 13 KB
+ 49 × 18 KB = 1.5 MB. **About 5.5 MB for "3D view" on a new place.**

---

## 3. Google Photorealistic 3D Tiles and the Blender route

**Shipping an excerpt of Google 3D data: no.** [V]

- Google Maps Platform Terms §3.2.3 (page dated 2026-08-26): "(a) No Scraping.
  Customer will not export, extract, or otherwise scrape Google Maps Content for
  use outside the Services", "(b) No Caching", "(c) No Creating Content From
  Google Maps Content", "(e) No Use With Non-Google Maps".
  https://cloud.google.com/maps-platform/terms
- Map Tiles API Policies: no "Geodata extraction", no "Offline uses", "don't …
  build 3D or terrain models". https://developers.google.com/maps/documentation/tile/policies
- EEA: "Photorealistic 3D tiles are not available. The Map Tiles API will throw
  a 403 HTTP error" for EEA billing accounts (since 2025-07-08).
  https://developers.google.com/maps/comms/eea/map-tiles
- The Blender add-ons do not change this. **BlenderGIS** (GPL-3.0, last release
  2025-12-20) pulls SRTM heights (about 30 m) through OpenTopography and web
  basemaps; it does not import Google 3D. **Blosm** imports Google 3D Tiles with
  your own key and says you stay bound by Google's terms. The add-on's licence
  covers its code, not the imported mesh.
- Live streaming with attribution in an online-only view is allowed (for
  example through Cesium ion: 1,000 root tiles a month on the free plan). But
  the tiles carry the shadows of the day the photos were taken, baked into the
  texture, and their materials are unlit. A computed shadow for another time is
  drawn on top of the old one.

The beautiful Blender "worlds" are built from open height data plus imagery.
The plan does the same in the browser, with open data: Mapterhorn heights and
EOX or basemap.at imagery.

---

## 4. CesiumJS facts for the optional "Globe" phase

- Version 1.148.1, Apache-2.0. `CesiumWidget` is enough (no `Viewer` UI needed).
- `shadows` default false; `terrainShadows` default `RECEIVE_ONLY`.
- `ShadowMap` defaults: size 2048, `softShadows` false, `darkness` 0.3,
  `maximumDistance` **5000 m**, 1 or 4 cascades.
- Open issues: #9641 (terrain outside the view does not cast), #11459 (skirt
  artifacts at low sun), #12357.
- **#9641 has two causes in the source, both confirmed on 2026-12-03** [V]:
  `GlobeSurfaceTileProvider.computeTileVisibility` drops every tile outside the
  camera's view, and `ShadowMap.js` (`fitShadowMapToScene`) looks only a fixed
  1000 m toward the sun (`max.z += 1000.0`). Our fix for both, its test and its
  limits: `cesium-shadow-fix/README.md`. Measured with untouched Cesium 1.148.1:
  a ridge 6 km away that must shade the spot leaves it sunlit, from above and
  also in a slanted view with the ridge on screen.
- `CustomHeightmapTerrainProvider` (own DEM, no server) has no vertex normals.
- Keyless terrain in Cesium: `@macrostrat/cesium-martini` (MIT),
  `@bertt/cesium-mapterhorn-provider` (no licence file), swisstopo
  quantized-mesh, or ion with a token.
- Cesium ion Community plan: "Personal and non-commercial use", 15 GB streaming
  a month for the whole account, "Cesium ion" logo required, and no dedicated
  offline tile cache (terms §2.2.2). 15 GB is roughly 1,000 mountain views a
  month for all users together.
- Data per view: the only published numbers are from 2019: 13 to 20 MB summed
  over a few test views. https://cesium.com/blog/2019/03/06/terrain-rendering-improvements/

### Sizes measured in GEO-MOVER (cesium 1.138.0)

| Thing | Raw | gzip |
|---|---|---|
| Built Cesium chunk `dist/assets/cesium-vendor-*.js` | 4,009,218 B | **1,088,492 B** |
| `Build/Cesium/Cesium.js` | 5,726,887 B | 1,694,164 B |
| `Workers/` (110 files) | 1.3 MB | |
| `Assets/` (205 files) | 4.6 MB | |
| `ThirdParty/` (7 files) | 1.1 MB | |
| `Widgets/` (67 files) | 652 KB | |
| All four folders in `dist/cesium/` | **7.5 MB** | loaded on demand, not all at once |

---

## 5. Lessons from the GEO-MOVER Cesium code

What it does (verified in files there):

- `cesium` pinned to an exact version. `vite-plugin-static-copy` copies
  `Workers`, `Assets`, `Widgets`, `ThirdParty` to `/cesium`.
  `define: { CESIUM_BASE_URL: JSON.stringify('/cesium') }`.
- `new Viewer(el, { animation:false, baseLayer:false, baseLayerPicker:false,
  fullscreenButton:false, geocoder:false, homeButton:false, infoBox:false,
  navigationHelpButton:false, sceneModePicker:false, selectionIndicator:false,
  timeline:false })`.
- `scene.requestRenderMode = true`, `maximumRenderTimeChange = Infinity`, and
  `scene.requestRender()` after every change.
- Terrain: `createWorldTerrainAsync({ requestVertexNormals: true,
  requestWaterMask: true })`, only when the user has pasted an ion token. The
  token is "bring your own", stored in IndexedDB.
- The Cesium chunk and `/cesium/**` are kept out of the service-worker precache.
- No `shadows`, `terrainShadows`, `shadowMap`, `scene.light` or `JulianDate`
  anywhere. Sun and time-of-day are only an idea in its docs.

What is fragile there, and what to do instead:

1. **Cesium loads on every app start.** A broad `manualChunks` rule pulled
   shared helpers into the Cesium chunk, and `index.html` preloads it
   (1.09 MB gzip). Never give Cesium a manual chunk. After a build, grep the
   HTML and the entry chunks for "cesium".
2. `<keep-alive>` keeps the viewer alive after leaving the route. Destroy it.
3. The viewer leaks if the component unmounts during the awaited terrain and
   imagery calls. Store the reference at once, check a cancelled flag after
   every await.
4. "Wait for tiles" has no timeout. Add one.
5. Switching imagery removes the old layer before the new one loads.
6. No real-phone test was ever done. Test on a phone first, not last.
7. With `requestRenderMode`, a time change shows nothing until
   `scene.requestRender()` is called.

---

## 5a. Weather sources (added 2026-12-03)

The full read-out is `research/weather-overlay.md`. The three facts that shape
the plan's Phase 5:

1. **meteoblue map tiles are not free** (Enterprise plans only, 200 credits per
   tile, no caching) [V]. meteoblue **point data** is free for a year: the
   `clouds` package gives low cloud, fog probability and sunshine time, in
   3-hour steps, about 1,250 requests a year [V].
2. **OpenWeather's free map tiles show "now" only** [V, from the plan table and
   the missing time parameter]. Tiles for a chosen time (Weather Maps 2.0) need
   the Developer plan.
3. **Open-Meteo gives an hourly cloud forecast for 16 days without a key** [V].
   A real answer is saved as `research/open-meteo-sky-sample.json` (47° N,
   11° E, 2026-12-03): 384 hours, Unix seconds with `timeformat=unixtime`,
   variables `cloud_cover`, `cloud_cover_low`, `cloud_cover_mid`,
   `cloud_cover_high`, `visibility`, no empty values.

## 6. Not verified

- Google mesh coverage in Alpine valleys; MB per view for Google tiles.
- Cesium World Terrain resolution in the Alps; MB per mountain view today;
  shadow cost on a phone. The Globe phase starts with a spike that measures them.
- Giro3D with ol 10.10 and three 0.186; its bundle size; Terrarium support.
- Whether `TerrariumMeshPlugin` meshes cast correctly in three.js shadow maps.
- Mobile performance of every option. No source had phone numbers.
- AWS Terrain Tiles maximum zoom (z15 fetched, z16 not tested).
- All KB figures are single tiles; scene totals are extrapolated. Task 9 of the
  plan measures real totals.

## 7. Raw material

- `plans/2026-12-03__shadow-planner/research/maplibre-changelog-grep.txt`: a
  tool output the harness saved outside the project; copied here.
