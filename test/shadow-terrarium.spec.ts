import { describe, expect, it } from 'vitest'
import { decodeTerrarium } from '../app/utils/shadow/terrarium'

describe('decodeTerrarium', () => {
  it('reads metres out of pixels', () => {
    const heights = decodeTerrarium(new Uint8ClampedArray([
      128, 0, 0, 255,      // sea level
      142, 214, 0, 255,    // 3798 m, the Grossglockner
      127, 255, 128, 255,  // half a metre below the sea
      128, 0, 64, 0        // alpha is ignored
    ]))
    expect(Array.from(heights)).toEqual([0, 3798, -0.5, 0.25])
  })
})
