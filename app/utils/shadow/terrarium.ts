/**
 * Terrarium height tiles store metres in the colour of each pixel (spec 7.3):
 * height = R * 256 + G + B / 256 - 32768. Alpha carries nothing.
 */
export const decodeTerrarium = (rgba: Uint8ClampedArray | Uint8Array): Float32Array => {
  const heights = new Float32Array(rgba.length / 4)
  for (let i = 0, p = 0; i < heights.length; i++, p += 4) {
    heights[i] = rgba[p]! * 256 + rgba[p + 1]! + rgba[p + 2]! / 256 - 32768
  }
  return heights
}
