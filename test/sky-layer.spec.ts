import { describe, expect, it } from 'vitest'
import { makeCloudTexture } from '../app/utils/skyLayer'

describe('cloud texture', () => {
  const tex = makeCloudTexture(64, 7)

  it('spreads its values evenly, so the drawn share follows the cover', () => {
    for (const cover of [0.1, 0.3, 0.6, 0.9]) {
      const share = tex.filter((v) => v > 1 - cover).length / tex.length
      expect(share).toBeCloseTo(cover, 1)
    }
  })

  it('stays in 0..1 and is the same on every visit', () => {
    expect(Math.min(...tex)).toBe(0)
    expect(Math.max(...tex)).toBe(1)
    expect(makeCloudTexture(64, 7)).toEqual(tex)
  })

  it('wraps without a seam', () => {
    const size = 64
    let edge = 0, inner = 0
    for (let y = 0; y < size; y++) {
      edge += Math.abs(tex[y * size + size - 1]! - tex[y * size]!)
      inner += Math.abs(tex[y * size + 31]! - tex[y * size + 32]!)
    }
    expect(edge).toBeLessThan(inner * 2 + 1)
  })
})
