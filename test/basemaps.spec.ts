import { describe, expect, it } from 'vitest'
import { availableBasemaps, basemapUrl, basemaps, resolveBasemap } from '../app/data/basemaps'

const day = basemaps.find((b) => b.id === 'light')!

describe('basemaps and the Carto key', () => {
  it('hides the Carto maps without a key', () => {
    expect(availableBasemaps('').map((b) => b.id)).toEqual(['satellite', 'terrain'])
    expect(availableBasemaps(null).map((b) => b.id)).toEqual(['satellite', 'terrain'])
    expect(availableBasemaps('   ').map((b) => b.id)).toEqual(['satellite', 'terrain'])
  })

  it('shows all four with a key', () => {
    expect(availableBasemaps('abc').map((b) => b.id)).toEqual(['satellite', 'terrain', 'dark', 'light'])
  })

  it('puts the key into the Carto address, encoded', () => {
    expect(basemapUrl(day, ' a b&c ')).toBe('https://basemaps.cartocdn.com/rastertiles/light_all/{z}/{x}/{y}.png?key=a%20b%26c')
  })

  it('leaves a map without a key as it is', () => {
    expect(basemapUrl(basemaps[0]!, 'abc')).toBe(basemaps[0]!.url)
  })

  it('falls back to World for a Carto choice without a key', () => {
    expect(resolveBasemap('light', '').id).toBe('satellite')
    expect(resolveBasemap('light', 'abc').id).toBe('light')
    expect(resolveBasemap('nope', 'abc').id).toBe('satellite')
    expect(resolveBasemap(null, 'abc').id).toBe('satellite')
  })
})
