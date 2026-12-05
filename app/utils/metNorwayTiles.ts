import type ImageTileSource from 'ol/source/ImageTile'
import type { LoaderOptions } from 'ol/source/DataTile'
import { MET_MAX_ZOOM, metCloudPixel, metRainPixel } from './forecastMap'

/**
 * MET Norway's forecast tiles, recoloured for the map.
 *
 * Their pictures are not made to lie over a map: rain has a black ground (no
 * rain) and white where there is no data; clouds are data, the cover in the
 * red channel. Each tile is drawn once into a canvas and given see-through
 * pixels where there is nothing to show.
 */

const loadImage = (url: string, options: LoaderOptions) => new Promise<HTMLImageElement>((resolve, reject) => {
  const image = new Image()
  image.crossOrigin = options.crossOrigin ?? 'anonymous'
  image.addEventListener('load', () => resolve(image), { once: true })
  image.addEventListener('error', () => reject(new Error('MET Norway tile failed to load')), { once: true })
  image.src = url
})

const recolour = (image: HTMLImageElement, kind: 'rain' | 'clouds') => {
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('Tile canvas is unavailable')
  context.drawImage(image, 0, 0)
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height)
  const d = pixels.data
  for (let i = 0; i < d.length; i += 4) {
    const out = kind === 'rain' ? metRainPixel(d[i]!, d[i + 1]!, d[i + 2]!) : metCloudPixel(d[i]!)
    d[i] = out[0]; d[i + 1] = out[1]; d[i + 2] = out[2]; d[i + 3] = out[3]
  }
  context.putImageData(pixels, 0, 0)
  return canvas
}

/**
 * @param template - One hour's png address with `{z}/{x}/{y}` (from `available.json`).
 */
export function createMetNorwayTileSource(
  Source: typeof ImageTileSource,
  input: { template: string; kind: 'rain' | 'clouds'; attribution: string }
): ImageTileSource {
  return new Source({
    attributions: input.attribution,
    maxZoom: MET_MAX_ZOOM,
    crossOrigin: 'anonymous',
    loader: async (z: number, x: number, y: number, options: LoaderOptions) => {
      const url = input.template.replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y))
      return recolour(await loadImage(url, options), input.kind)
    }
  })
}
