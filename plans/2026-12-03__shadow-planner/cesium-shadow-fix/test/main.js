// A controlled test for CesiumJS issue #9641: terrain that the camera cannot see
// does not cast a shadow into the view.
//
// The world is flat, with one north-south ridge 2000 m high, 6 km east of the
// spot. The sun is low in the east. The ridge hides the sun from the spot, so
// the ground at the spot MUST be in shadow, whatever the camera looks at.
//
// URL parameters:
//   cam=top      look straight down at the spot from 1500 m (the ridge is out of view)
//   cam=oblique  look east from the west, ridge in view
//   fix=0|1      switch the fix off or on (only has an effect once the patch is applied)
//   caster=N     ShadowMap.casterDistance in metres (patch), default 30000 with fix=1
//   maxd=N       ShadowMap.maximumDistance in metres, default 5000 (Cesium's default)
//   dx=N         move the spot N km to the west (to test where the shadow ends)
//   time=ISO     the instant, default 2026-03-20T06:20:00Z (sun low in the east)
import * as Cesium from 'cesium'

const params = new URLSearchParams(location.search)
const cam = params.get('cam') ?? 'top'
const fix = params.get('fix') === '1'
const casterDistance = Number(params.get('caster') ?? (fix ? 30000 : 1000))
const maximumDistance = Number(params.get('maxd') ?? 5000)
const iso = params.get('time') ?? '2026-03-20T06:20:00Z'
const dx = Number(params.get('dx') ?? 0)

const LON0 = 11.0
const LAT0 = 47.0
const RIDGE_LON = LON0 + 0.08   // 6.07 km east of the spot at this latitude
const RIDGE_HALF_WIDTH = 0.012  // degrees of longitude, about 900 m
const RIDGE_HEIGHT = 2000
const KM_PER_DEG_LON = 111.32 * Math.cos(LAT0 * Math.PI / 180)
const SPOT_LON = LON0 - dx / KM_PER_DEG_LON
const EARTH_RADIUS = 6371000

const heightAt = (lon, lat) => {
  if (Math.abs(lat - LAT0) > 0.3) return 0
  const t = Math.abs(lon - RIDGE_LON) / RIDGE_HALF_WIDTH
  return t >= 1 ? 0 : RIDGE_HEIGHT * (1 - t * t)
}

const N = 33
const tilingScheme = new Cesium.GeographicTilingScheme()
const terrainProvider = new Cesium.CustomHeightmapTerrainProvider({
  width: N,
  height: N,
  tilingScheme,
  callback: (x, y, level) => {
    const r = tilingScheme.tileXYToRectangle(x, y, level)
    const west = Cesium.Math.toDegrees(r.west)
    const east = Cesium.Math.toDegrees(r.east)
    const south = Cesium.Math.toDegrees(r.south)
    const north = Cesium.Math.toDegrees(r.north)
    const out = new Float32Array(N * N)
    for (let j = 0; j < N; j++) {
      const lat = north - ((north - south) * j) / (N - 1)
      for (let i = 0; i < N; i++) {
        out[j * N + i] = heightAt(west + ((east - west) * i) / (N - 1), lat)
      }
    }
    return out
  }
})

const widget = new Cesium.CesiumWidget('stage', {
  baseLayer: false,
  terrainProvider,
  shadows: true,
  terrainShadows: Cesium.ShadowMode.ENABLED,
  skyBox: false,
  skyAtmosphere: false,
  contextOptions: { webgl: { preserveDrawingBuffer: true } }
})
const { scene } = widget
const { globe } = scene
globe.baseColor = Cesium.Color.fromCssColorString('#d8d2c4')
globe.showGroundAtmosphere = false
globe.enableLighting = false
scene.fog.enabled = false
if (scene.sun) scene.sun.show = false
if (scene.moon) scene.moon.show = false

widget.clock.currentTime = Cesium.JulianDate.fromIso8601(iso)
widget.clock.shouldAnimate = false

const shadowMap = scene.shadowMap
shadowMap.maximumDistance = maximumDistance
shadowMap.softShadows = false
shadowMap.darkness = 0.3
if ('casterDistance' in shadowMap) shadowMap.casterDistance = casterDistance
const tileProvider = globe._surface.tileProvider
const patched = 'offscreenShadowCasters' in tileProvider
if (patched) tileProvider.offscreenShadowCasters = fix

const spot = Cesium.Cartesian3.fromDegrees(SPOT_LON, LAT0, 0)
if (cam === 'top') {
  scene.camera.setView({
    destination: Cesium.Cartesian3.fromDegrees(SPOT_LON, LAT0, 1500),
    orientation: { heading: 0, pitch: Cesium.Math.toRadians(-90), roll: 0 }
  })
} else {
  // 4 km west of the spot, 1200 m up, looking east and down: the ridge is in view.
  scene.camera.setView({
    destination: Cesium.Cartesian3.fromDegrees(SPOT_LON - 0.053, LAT0, 1200),
    orientation: { heading: Cesium.Math.toRadians(90), pitch: Cesium.Math.toRadians(-14), roll: 0 }
  })
}

// A small marker at the spot, so the screenshots show where the reading is taken.
const points = scene.primitives.add(new Cesium.PointPrimitiveCollection())
points.add({ position: Cesium.Cartesian3.fromDegrees(SPOT_LON, LAT0, 2), pixelSize: 9, color: Cesium.Color.RED, disableDepthTestDistance: Number.POSITIVE_INFINITY })

const sunAtSpot = () => {
  const enu = Cesium.Transforms.eastNorthUpToFixedFrame(spot)
  const east = Cesium.Matrix4.getColumn(enu, 0, new Cesium.Cartesian4())
  const north = Cesium.Matrix4.getColumn(enu, 1, new Cesium.Cartesian4())
  const up = Cesium.Matrix4.getColumn(enu, 2, new Cesium.Cartesian4())
  const sun = scene.context.uniformState.sunDirectionWC
  const dot = (a) => sun.x * a.x + sun.y * a.y + sun.z * a.z
  const altitude = Cesium.Math.toDegrees(Math.asin(dot(up)))
  const azimuth = (Cesium.Math.toDegrees(Math.atan2(dot(east), dot(north))) + 360) % 360
  return { altitude, azimuth }
}

// The ground colour 40 px below the marker (the marker itself is red).
const probe = document.createElement('canvas')
const readGround = () => {
  const canvas = scene.canvas
  probe.width = canvas.width
  probe.height = canvas.height
  const ctx = probe.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(canvas, 0, 0)
  const win = Cesium.SceneTransforms.worldToWindowCoordinates(scene, spot)
  const scale = canvas.width / canvas.clientWidth
  const px = Math.round(win.x * scale)
  const py = Math.round(win.y * scale) + Math.round(40 * scale)
  const d = ctx.getImageData(px - 4, py - 4, 9, 9).data
  let r = 0, g = 0, b = 0
  for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2] }
  const n = d.length / 4
  return [Math.round(r / n), Math.round(g / n), Math.round(b / n)]
}

const out = document.getElementById('out')
let stable = 0
const tick = () => {
  stable = globe.tilesLoaded ? stable + 1 : 0
  if (stable < 30) return
  scene.postRender.removeEventListener(tick)
  const tiles = globe._surface._tilesToRender
  const casterOnly = tiles.filter(t => t.data && t.data.shadowCasterOnly).length
  const ground = readGround()
  const sun = sunAtSpot()
  const lit = ground[0] > 180
  // The angle of the ridge top above the horizon, seen from the spot in the direction of
  // the sun. The Earth's curve lowers the far ridge a little (distance squared / 2 R).
  const eastPart = Math.sin(sun.azimuth * Math.PI / 180)
  const toRidge = (RIDGE_LON - SPOT_LON) * KM_PER_DEG_LON * 1000
  const along = eastPart > 0.05 ? toRidge / eastPart : Infinity
  const ridgeAngle = Number.isFinite(along)
    ? Cesium.Math.toDegrees(Math.atan2(RIDGE_HEIGHT - (along * along) / (2 * EARTH_RADIUS), along))
    : -90
  const result = {
    cesium: Cesium.VERSION,
    patched,
    fix: patched ? fix : false,
    cam,
    dxKm: dx,
    ridgeDistance: Number.isFinite(along) ? Math.round(along) : 'sun not in the east',
    casterDistance: 'casterDistance' in shadowMap ? shadowMap.casterDistance : '1000 (fixed in source)',
    maximumDistance,
    sunAltitude: +sun.altitude.toFixed(2),
    sunAzimuth: +sun.azimuth.toFixed(2),
    ridgeAngle: +ridgeAngle.toFixed(2),
    marginDeg: +(ridgeAngle - sun.altitude).toFixed(2),
    expected: sun.altitude < ridgeAngle ? 'SHADOW' : 'SUN',
    ground,
    drawn: lit ? 'SUN' : 'SHADOW',
    tilesRendered: tiles.length,
    casterOnlyTiles: casterOnly
  }
  result.verdict = result.drawn === result.expected ? 'CORRECT' : 'WRONG'
  window.__result = result
  out.textContent = Object.entries(result).map(([k, v]) => `${k.padEnd(16)} ${Array.isArray(v) ? v.join(',') : v}`).join('\n')
}
scene.postRender.addEventListener(tick)
