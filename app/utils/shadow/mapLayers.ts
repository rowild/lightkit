/**
 * The Shadow Check's own layers on the OpenLayers map (browser only).
 *
 * One vector layer for the flat drawing (sun line, shadow arrow, sunrise and
 * sunset lines) and one image layer for the terrain shadow mask (Phase 2).
 * Draw order: weather 5, mask 6, these lines 8, the marker 10.
 */
import { destination } from './flat'
import type { FlatShadow } from './flat'

export interface FlatDrawing {
  spot: { lat: number; lng: number }
  sunAzimuth: number
  shadow: FlatShadow
  sunriseAzimuth: number | null
  sunsetAzimuth: number | null
}

export interface MaskDrawing {
  /** Already coloured, north up. */
  canvas: HTMLCanvasElement | OffscreenCanvas
  /** EPSG:3857: minX, minY, maxX, maxY. */
  extent: [number, number, number, number]
}

export interface ShadowMapLayers {
  setFlat(drawing: FlatDrawing | null): void
  setMask(drawing: MaskDrawing | null): void
  dispose(): void
}

const SUN_SOFT = 'rgba(245, 185, 66, 0.6)'
const SHADOW = 'rgba(11, 20, 32, 0.85)'
/** A light edge under the dark arrow, so it reads on a dark photo map too. */
const SHADOW_HALO = 'rgba(255, 255, 255, 0.7)'
/** The sun line and the sunrise and sunset lines: this share of the view's shorter edge. */
const GUIDE_SHARE = 0.35
/** The arrowhead: this share of the arrow, but never more than this share of the view. */
const HEAD_SHARE = 0.25
const HEAD_VIEW_SHARE = 0.04
const HEAD_ANGLE_DEG = 25

/** The sun line's width in CSS pixels (was 3 px, Robert asked for thinner, 2026-12-05). */
export const SUN_STREAK_WIDTH = 2
/**
 * The sun line fades in like light coming in: see-through at the sun end (0),
 * full colour at the spot (1). Eased, so the faint part is long and soft.
 */
export const SUN_STREAK_STOPS: readonly (readonly [number, string])[] = [
  [0, 'rgba(245, 185, 66, 0)'],
  [0.35, 'rgba(245, 185, 66, 0.15)'],
  [0.7, 'rgba(245, 185, 66, 0.55)'],
  [1, 'rgba(245, 185, 66, 1)']
]

/**
 * OpenLayers strokes in one colour only, so the sun line draws itself: a
 * canvas gradient from the sun end to the spot. `coordinates` are canvas
 * pixels (device pixels), so the width is scaled by the pixel ratio.
 */
const drawSunStreak = (coordinates: unknown, state: { context: CanvasRenderingContext2D; pixelRatio: number }) => {
  const [spot, sunEnd] = coordinates as number[][]
  if (!spot || !sunEnd) return
  const ctx = state.context
  const gradient = ctx.createLinearGradient(sunEnd[0]!, sunEnd[1]!, spot[0]!, spot[1]!)
  for (const [offset, colour] of SUN_STREAK_STOPS) gradient.addColorStop(offset, colour)
  ctx.save()
  ctx.strokeStyle = gradient
  ctx.lineWidth = SUN_STREAK_WIDTH * state.pixelRatio
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(sunEnd[0]!, sunEnd[1]!)
  ctx.lineTo(spot[0]!, spot[1]!)
  ctx.stroke()
  ctx.restore()
}

export const createShadowMapLayers = async (map: any): Promise<ShadowMapLayers> => {
  const [
    { default: VectorLayer },
    { default: VectorSource },
    { default: ImageLayer },
    { default: ImageCanvasSource },
    { default: Feature },
    { default: LineString },
    { default: MultiLineString },
    { default: Style },
    { default: Stroke },
    { fromLonLat }
  ] = await Promise.all([
    import('ol/layer/Vector'),
    import('ol/source/Vector'),
    import('ol/layer/Image'),
    import('ol/source/ImageCanvas'),
    import('ol/Feature'),
    import('ol/geom/LineString'),
    import('ol/geom/MultiLineString'),
    import('ol/style/Style'),
    import('ol/style/Stroke'),
    import('ol/proj')
  ])

  const styles = {
    sun: new Style({ renderer: drawSunStreak as any }),
    sunrise: new Style({ stroke: new Stroke({ color: SUN_SOFT, width: 1.5, lineDash: [6, 6] }) }),
    sunset: new Style({ stroke: new Stroke({ color: SUN_SOFT, width: 1.5, lineDash: [2, 6] }) }),
    shadow: [
      new Style({ stroke: new Stroke({ color: SHADOW_HALO, width: 7, lineCap: 'round', lineJoin: 'round' }) }),
      new Style({ stroke: new Stroke({ color: SHADOW, width: 4, lineCap: 'round', lineJoin: 'round' }) })
    ]
  }

  const source = new VectorSource()
  const vectorLayer = new VectorLayer({ source, zIndex: 8, updateWhileAnimating: true, updateWhileInteracting: true })

  let mask: MaskDrawing | null = null
  const maskSource = new ImageCanvasSource({
    canvasFunction: (extent: number[], _resolution: number, _pixelRatio: number, size: number[]) => {
      const canvas = document.createElement('canvas')
      canvas.width = size[0]!
      canvas.height = size[1]!
      if (!mask) return canvas
      const ctx = canvas.getContext('2d')!
      ctx.imageSmoothingEnabled = true
      const [minX, minY, maxX, maxY] = extent as [number, number, number, number]
      const sx = canvas.width / (maxX - minX)
      const sy = canvas.height / (maxY - minY)
      const [mx0, my0, mx1, my1] = mask.extent
      ctx.drawImage(
        mask.canvas as CanvasImageSource,
        (mx0 - minX) * sx,
        (maxY - my1) * sy,
        (mx1 - mx0) * sx,
        (my1 - my0) * sy
      )
      return canvas
    },
    ratio: 1
  })
  const maskLayer = new ImageLayer({ source: maskSource, zIndex: 6, visible: false })

  map.addLayer(maskLayer)
  map.addLayer(vectorLayer)

  let flat: FlatDrawing | null = null

  /** Ground metres of the view's shorter edge at the spot's latitude. */
  const viewShortEdgeMetres = (lat: number): number => {
    const size = map.getSize()
    const resolution = map.getView().getResolution()
    if (!size || !resolution) return 2000
    // Web Mercator stretches by 1 / cos(latitude).
    return Math.min(size[0], size[1]) * resolution * Math.cos((lat * Math.PI) / 180)
  }

  const line = (from: { lat: number; lng: number }, bearing: number, metres: number): number[][] => {
    const to = destination(from.lat, from.lng, bearing, metres)
    return [fromLonLat([from.lng, from.lat]), fromLonLat([to.lng, to.lat])]
  }

  const redraw = () => {
    source.clear()
    if (!flat) return
    const { spot, sunAzimuth, shadow, sunriseAzimuth, sunsetAzimuth } = flat
    const view = viewShortEdgeMetres(spot.lat)
    const guide = view * GUIDE_SHARE
    const features: any[] = []

    if (sunriseAzimuth !== null) {
      const f = new Feature(new LineString(line(spot, sunriseAzimuth, guide)))
      f.setStyle(styles.sunrise)
      features.push(f)
    }
    if (sunsetAzimuth !== null) {
      const f = new Feature(new LineString(line(spot, sunsetAzimuth, guide)))
      f.setStyle(styles.sunset)
      features.push(f)
    }
    if (shadow.sunUp) {
      const sun = new Feature(new LineString(line(spot, sunAzimuth, guide)))
      sun.setStyle(styles.sun)
      features.push(sun)
    }
    if (shadow.sunUp && shadow.length > 0) {
      const tip = destination(spot.lat, spot.lng, shadow.bearing, shadow.length)
      const head = Math.min(shadow.length * HEAD_SHARE, view * HEAD_VIEW_SHARE)
      const back = shadow.bearing + 180
      const arrow = new Feature(new MultiLineString([
        line(spot, shadow.bearing, shadow.length),
        line(tip, back - HEAD_ANGLE_DEG, head),
        line(tip, back + HEAD_ANGLE_DEG, head)
      ]))
      arrow.setStyle(styles.shadow)
      features.push(arrow)
    }
    source.addFeatures(features)
  }

  map.on('moveend', redraw)

  return {
    setFlat (drawing) {
      flat = drawing
      redraw()
    },
    setMask (drawing) {
      mask = drawing
      maskLayer.setVisible(!!drawing)
      maskSource.changed()
    },
    dispose () {
      map.un('moveend', redraw)
      map.removeLayer(vectorLayer)
      map.removeLayer(maskLayer)
      source.clear()
      flat = null
      mask = null
    }
  }
}
