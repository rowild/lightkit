/**
 * The Shadow Check's 3D view (spec 9). Browser only; imported only when the
 * stage opens, so three.js stays out of the page's first download.
 *
 * Units: 1 scene unit = 1 km; x east, y up, z south; the spot's ground is the
 * origin. The shadow is the calculated mask, drawn as a texture: there is no
 * three.js shadow map (product rule 1). Nothing is drawn while nothing moves.
 */
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { SUN_DOWN_ALT_DEG } from './constants'
import type { TerrainMesh } from './mesh3d'
import { skyDirection } from '../skyGeometry'
import { disposeTree } from '../sky/dispose'
import { PALETTE } from '../sky/palette'

export interface ShadowSceneOptions {
  canvas: HTMLCanvasElement
  coarsePointer: boolean
  /** The WebGL context was lost: the stage shows its note. */
  onError?: (error: Error) => void
}
export interface RingInput {
  mesh: TerrainMesh
  imagery: HTMLCanvasElement
  uv: { scale: [number, number]; offset: [number, number] }
}
export interface ShadowScene {
  setTerrain(near: RingInput, far: RingInput): void
  setSun(sun: { azimuth: number; altitude: number }): void
  /** null = no shade layer. */
  setMask(ring: 'near' | 'far', mask: { data: Uint8Array; size: number } | null): void
  /** Lifts the marker's line of the thing (person, tree). */
  setSpotHeight(metres: number): void
  resize(): void
  dispose(): void
}

/** The scene's own look and limits. Not the tool's math: these only draw. */
const VIEW = {
  fovDeg: 45,
  nearKm: 0.01,
  farKm: 2000,
  minDistanceKm: 0.3,
  maxDistanceKm: 60,
  startDistanceKm: 8,
  startElevationDeg: 35,
  /** The camera stays this far above the ground under it. */
  groundClearanceKm: 0.03,
  skyRadiusKm: 900,
  sunDistanceKm: 700,
  /** The whole glow; the bright disc in it is about a fifth of this. */
  sunGlowKm: 60,
  sunLineKm: 2.5,
  /** The marker's size as a share of the camera's distance. */
  markerShare: 0.035,
  /** With the sun down the whole scene is dimmed (spec 9). */
  nightDim: 0.35,
  sun: '#f5b942',
  marker: '#e9f6ee'
} as const

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  void main() {
    vUv = uv;
    vNormal = normal;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

// light = mix(0.55, 1.0, max(dot(normal, sunDir), 0.0)) * mix(1.0, 0.45, shade) (spec 9)
const fragmentShader = /* glsl */ `
  uniform sampler2D uImagery;
  uniform sampler2D uShade;
  uniform vec2 uUvScale;
  uniform vec2 uUvOffset;
  uniform float uHasShade;
  uniform vec3 uSunDir;
  uniform float uSunDown;
  uniform float uNightDim;
  varying vec2 vUv;
  varying vec3 vNormal;
  void main() {
    // The height grid is larger than its picture: outside the picture this
    // ring is not drawn, and the ring underneath (or the sky) shows instead of
    // stretched edge pixels.
    vec2 mosaicUv = vUv * uUvScale + uUvOffset;
    if (any(lessThan(mosaicUv, vec2(0.0))) || any(greaterThan(mosaicUv, vec2(1.0)))) discard;
    vec3 colour = texture2D(uImagery, mosaicUv).rgb;
    float len = length(vNormal);
    vec3 n = len > 0.0 ? vNormal / len : vec3(0.0, 1.0, 0.0);
    float shade = uHasShade * texture2D(uShade, vUv).r;
    float light = mix(0.55, 1.0, max(dot(n, uSunDir), 0.0)) * mix(1.0, 0.45, shade);
    light *= mix(1.0, uNightDim, uSunDown);
    gl_FragColor = vec4(colour * light, 1.0);
    #include <colorspace_fragment>
  }
`

const skyVertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const skyFragment = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uHorizon;
  varying vec3 vDir;
  void main() {
    float t = clamp(vDir.y * 2.5, 0.0, 1.0);
    gl_FragColor = vec4(mix(uHorizon, uTop, t), 1.0);
    #include <colorspace_fragment>
  }
`

/** The sun's glow, with the stops of the Shadow plate's sun (ShadowOmen.vue). */
function sunGlowTexture (): THREE.CanvasTexture {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const g = canvas.getContext('2d')!
  const half = size / 2
  const glow = g.createRadialGradient(half, half, 0, half, half, half)
  glow.addColorStop(0, 'rgba(255, 246, 223, 1)')
  glow.addColorStop(0.1, 'rgba(255, 238, 200, 1)')
  glow.addColorStop(0.15, 'rgba(255, 210, 122, 1)')
  glow.addColorStop(0.19, 'rgba(255, 179, 71, 0.7)')
  glow.addColorStop(0.42, 'rgba(255, 179, 71, 0.22)')
  glow.addColorStop(1, 'rgba(255, 179, 71, 0)')
  g.fillStyle = glow
  g.fillRect(0, 0, size, size)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

/** Day blue → dusk → night, by the sun's altitude. */
const SKY = {
  day: { top: '#3d6fa8', horizon: '#a9c7de' },
  dusk: { top: '#24344f', horizon: '#c98a5a' },
  night: { top: PALETTE.spaceOuter, horizon: '#0d1a24' }
} as const
/** Altitudes (degrees) where the sky is fully day, and fully night. */
const SKY_DAY_ALT = 8
const SKY_NIGHT_ALT = -8

const skyColours = (altitude: number) => {
  const c = (hex: string) => new THREE.Color(hex)
  if (altitude >= SKY_DAY_ALT) return { top: c(SKY.day.top), horizon: c(SKY.day.horizon) }
  if (altitude <= SKY_NIGHT_ALT) return { top: c(SKY.night.top), horizon: c(SKY.night.horizon) }
  if (altitude >= 0) {
    const t = altitude / SKY_DAY_ALT
    return { top: c(SKY.dusk.top).lerp(c(SKY.day.top), t), horizon: c(SKY.dusk.horizon).lerp(c(SKY.day.horizon), t) }
  }
  const t = altitude / SKY_NIGHT_ALT
  return { top: c(SKY.dusk.top).lerp(c(SKY.night.top), t), horizon: c(SKY.dusk.horizon).lerp(c(SKY.night.horizon), t) }
}

interface Ring {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
  imagery: THREE.CanvasTexture
  shade: THREE.DataTexture | null
  /** For the ground under the camera. */
  positions: Float32Array
  side: number
}

const EMPTY_SHADE = new Uint8Array([0])

export const createShadowScene = (options: ShadowSceneOptions): ShadowScene => {
  const { canvas } = options
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.setClearColor(PALETTE.spaceOuter, 1)
  renderer.outputColorSpace = THREE.SRGBColorSpace

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(VIEW.fovDeg, 1, VIEW.nearKm, VIEW.farKm)
  const elevation = (VIEW.startElevationDeg * Math.PI) / 180
  camera.position.set(0, VIEW.startDistanceKm * Math.sin(elevation), VIEW.startDistanceKm * Math.cos(elevation))

  const controls = new OrbitControls(camera, canvas)
  controls.target.set(0, 0, 0)
  controls.enableDamping = false
  controls.enablePan = false
  controls.minDistance = VIEW.minDistanceKm
  controls.maxDistance = VIEW.maxDistanceKm
  controls.maxPolarAngle = Math.PI / 2 - 0.05
  controls.update()

  // --- the sky -----------------------------------------------------------------
  const skyMaterial = new THREE.ShaderMaterial({
    vertexShader: skyVertex,
    fragmentShader: skyFragment,
    uniforms: { uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() } },
    side: THREE.BackSide,
    depthWrite: false
  })
  const sky = new THREE.Mesh(new THREE.SphereGeometry(VIEW.skyRadiusKm, 32, 16), skyMaterial)
  sky.renderOrder = -1
  scene.add(sky)

  // --- the sun -----------------------------------------------------------------
  const sunGroup = new THREE.Group()
  // The sun of the start-page plates: a white-hot core, an amber rim and a soft
  // halo, added to the sky's colour so it glows. Without a texture a sprite is a
  // flat square.
  const sunTexture = sunGlowTexture()
  const sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({
    map: sunTexture,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false
  }))
  sunDisc.scale.setScalar(VIEW.sunGlowKm)
  // Like the 2D map's sun line: full at the spot (vertex 0), see-through at the
  // sun end (vertex 1). A colour attribute of 4 parts gives three.js an alpha.
  const sunLineGeometry = new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3))
    .setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, 1, 1, 1, 1, 0], 4))
  const sunLine = new THREE.Line(sunLineGeometry, new THREE.LineBasicMaterial({ color: VIEW.sun, vertexColors: true, transparent: true, opacity: 0.9, depthTest: false }))
  sunLine.renderOrder = 3
  sunGroup.add(sunDisc, sunLine)
  scene.add(sunGroup)

  // --- the marker: flat on the ground, never a sprite (spec 9) -------------------
  const markerMaterial = new THREE.MeshBasicMaterial({ color: VIEW.marker, transparent: true, opacity: 0.9, depthTest: false, side: THREE.DoubleSide })
  const marker = new THREE.Group()
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 48).rotateX(-Math.PI / 2), markerMaterial)
  marker.add(ring)
  for (let k = 0; k < 4; k++) {
    const tick = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.6).rotateX(-Math.PI / 2).translate(0, 0, -1.3), markerMaterial)
    tick.rotation.y = (k * Math.PI) / 2
    marker.add(tick)
  }
  marker.renderOrder = 4
  marker.traverse(o => { o.renderOrder = 4 })
  scene.add(marker)
  const heightGeometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3))
  const heightLine = new THREE.Line(heightGeometry, new THREE.LineBasicMaterial({ color: VIEW.marker, depthTest: false }))
  heightLine.renderOrder = 4
  scene.add(heightLine)

  // --- state ---------------------------------------------------------------------
  const sunDir = new THREE.Vector3(0, 1, 0)
  let sunDown = 0
  let spotHeightKm = 0
  const rings: { near: Ring | null; far: Ring | null } = { near: null, far: null }
  let frame = 0
  let disposed = false

  const render = () => {
    frame = 0
    if (disposed) return
    renderer.render(scene, camera)
  }
  /** One frame, on demand. */
  const requestRender = () => {
    if (!frame && !disposed) frame = requestAnimationFrame(render)
  }

  /** The ground height (km) of a ring's regular grid at x, z; NaN outside. */
  const groundOf = (r: Ring | null, x: number, z: number): number => {
    if (!r) return NaN
    const p = r.positions
    const n = r.side - 1
    const x0 = p[0]!
    const z0 = p[2]!
    const fx = ((x - x0) / (p[n * 3]! - x0)) * n
    const fz = ((z - z0) / (p[n * r.side * 3 + 2]! - z0)) * n
    if (!(fx >= 0 && fx <= n && fz >= 0 && fz <= n)) return NaN
    const i = Math.min(n - 1, Math.floor(fx))
    const j = Math.min(n - 1, Math.floor(fz))
    const tx = fx - i
    const tz = fz - j
    const y = (a: number, b: number) => p[((j + b) * r.side + (i + a)) * 3 + 1]!
    return (y(0, 0) * (1 - tx) + y(1, 0) * tx) * (1 - tz) + (y(0, 1) * (1 - tx) + y(1, 1) * tx) * tz
  }

  const keepAboveGround = () => {
    const { x, z } = camera.position
    let ground = groundOf(rings.near, x, z)
    if (Number.isNaN(ground)) ground = groundOf(rings.far, x, z)
    if (Number.isNaN(ground)) return
    const floor = ground + VIEW.groundClearanceKm
    if (camera.position.y < floor) {
      camera.position.y = floor
      camera.lookAt(controls.target)
    }
  }

  const sizeMarker = () => {
    marker.scale.setScalar(camera.position.distanceTo(controls.target) * VIEW.markerShare)
  }

  const onChange = () => {
    keepAboveGround()
    sizeMarker()
    requestRender()
  }
  controls.addEventListener('change', onChange)

  const onContextLost = (event: Event) => {
    event.preventDefault()
    options.onError?.(new Error('The WebGL context was lost'))
  }
  canvas.addEventListener('webglcontextlost', onContextLost)

  const makeRing = (input: RingInput, isFar: boolean): Ring => {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(input.mesh.positions, 3))
    geometry.setAttribute('uv', new THREE.BufferAttribute(input.mesh.uvs, 2))
    // Normals from the terrain only, so the skirt does not bend the light at the edge.
    geometry.setIndex(new THREE.BufferAttribute(input.mesh.indices.subarray(0, input.mesh.terrainIndexCount), 1))
    geometry.computeVertexNormals()
    geometry.setIndex(new THREE.BufferAttribute(input.mesh.indices, 1))

    const imagery = new THREE.CanvasTexture(input.imagery)
    imagery.colorSpace = THREE.SRGBColorSpace
    imagery.flipY = false // the mosaic's v runs from the north edge
    imagery.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
    imagery.needsUpdate = true

    const empty = new THREE.DataTexture(EMPTY_SHADE, 1, 1, THREE.RedFormat)
    empty.needsUpdate = true
    const material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uImagery: { value: imagery },
        uShade: { value: empty },
        uUvScale: { value: new THREE.Vector2(...input.uv.scale) },
        uUvOffset: { value: new THREE.Vector2(...input.uv.offset) },
        uHasShade: { value: 0 },
        uSunDir: { value: sunDir },
        uSunDown: { value: sunDown },
        uNightDim: { value: VIEW.nightDim }
      },
      side: THREE.DoubleSide,
      // The far ring lies under the near ring's edge: the near ring wins there.
      polygonOffset: isFar,
      polygonOffsetFactor: isFar ? 2 : 0,
      polygonOffsetUnits: isFar ? 2 : 0
    })
    const mesh = new THREE.Mesh(geometry, material)
    mesh.frustumCulled = false
    return { mesh, imagery, shade: empty, positions: input.mesh.positions, side: sideOf(input.mesh) }
  }

  const dropRing = (r: Ring | null) => {
    if (!r) return
    scene.remove(r.mesh)
    disposeTree(r.mesh)
    r.imagery.dispose()
    r.shade?.dispose()
  }

  const api: ShadowScene = {
    setTerrain (near, far) {
      dropRing(rings.near)
      dropRing(rings.far)
      rings.near = makeRing(near, false)
      rings.far = makeRing(far, true)
      scene.add(rings.far.mesh, rings.near.mesh)
      keepAboveGround()
      requestRender()
    },
    setSun ({ azimuth, altitude }) {
      const [x, y, z] = skyDirection(azimuth, altitude)
      sunDir.set(x, y, z)
      const down = altitude <= SUN_DOWN_ALT_DEG
      sunDown = down ? 1 : 0
      for (const r of [rings.near, rings.far]) if (r) r.mesh.material.uniforms.uSunDown!.value = sunDown
      sunGroup.visible = !down
      sunDisc.position.set(x * VIEW.sunDistanceKm, y * VIEW.sunDistanceKm, z * VIEW.sunDistanceKm)
      const line = sunLineGeometry.getAttribute('position') as THREE.BufferAttribute
      line.setXYZ(0, 0, spotHeightKm, 0)
      line.setXYZ(1, x * VIEW.sunLineKm, spotHeightKm + y * VIEW.sunLineKm, z * VIEW.sunLineKm)
      line.needsUpdate = true
      const colours = skyColours(altitude)
      skyMaterial.uniforms.uTop!.value.copy(colours.top)
      skyMaterial.uniforms.uHorizon!.value.copy(colours.horizon)
      requestRender()
    },
    setMask (which, mask) {
      const r = rings[which]
      if (!r) return
      const uniforms = r.mesh.material.uniforms
      if (!mask) {
        uniforms.uHasShade!.value = 0
        requestRender()
        return
      }
      let texture = r.shade
      if (!texture || texture.image.width !== mask.size) {
        texture?.dispose()
        texture = new THREE.DataTexture(new Uint8Array(mask.size * mask.size), mask.size, mask.size, THREE.RedFormat)
        texture.magFilter = THREE.LinearFilter
        texture.minFilter = THREE.LinearFilter
        texture.flipY = false // row 0 is north, as v = 0
        r.shade = texture
        uniforms.uShade!.value = texture
      }
      ;(texture.image.data as Uint8Array).set(mask.data)
      texture.needsUpdate = true
      uniforms.uHasShade!.value = 1
      requestRender()
    },
    setSpotHeight (metres) {
      spotHeightKm = metres / 1000
      const line = heightGeometry.getAttribute('position') as THREE.BufferAttribute
      line.setXYZ(1, 0, spotHeightKm, 0)
      line.needsUpdate = true
      const sun = sunLineGeometry.getAttribute('position') as THREE.BufferAttribute
      const dy = sun.getY(1) - sun.getY(0)
      sun.setY(0, spotHeightKm)
      sun.setY(1, spotHeightKm + dy)
      sun.needsUpdate = true
      requestRender()
    },
    resize () {
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      if (!width || !height) return
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      requestRender()
    },
    dispose () {
      disposed = true
      if (frame) cancelAnimationFrame(frame)
      controls.removeEventListener('change', onChange)
      controls.dispose()
      canvas.removeEventListener('webglcontextlost', onContextLost)
      dropRing(rings.near)
      dropRing(rings.far)
      rings.near = null
      rings.far = null
      disposeTree(scene)
      sunDisc.material.dispose()
      sunTexture.dispose()
      renderer.dispose()
      // Free the context now, not when the browser runs out of them. The
      // listener is gone already, so this is not reported as a failure.
      renderer.forceContextLoss()
    }
  }
  sizeMarker()
  api.resize()
  return api
}

/** Vertices per edge of the terrain grid (the skirt's extra vertices are not counted). */
const sideOf = (mesh: TerrainMesh): number => {
  const all = mesh.uvs.length / 2
  // all = side² without a skirt, or side² + 4 (side - 1) = (side + 2)² − 8 with one.
  const side = Math.round(Math.sqrt(all))
  return side * side === all ? side : Math.round(Math.sqrt(all + 8) - 2)
}
