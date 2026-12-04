import { describe, expect, it } from 'vitest'
import fixture from './fixtures/open-meteo-sky.json'
import { openMeteoSkyUrl, parseOpenMeteo, sampleAt, skyReading, skyText, spotKey } from '../app/utils/shadow/sky'
import type { SkySample, SkySeries } from '../app/utils/shadow/sky'

const H = 3_600_000
const T0 = Date.UTC(2026, 11, 3, 12)
const sample = (over: Partial<SkySample> = {}): SkySample => ({
  start: T0, end: T0 + H, low: 0, mid: 0, high: 0, total: 0, fogProbability: null, visibility: 20000, ...over
})
const series = (...samples: SkySample[]): SkySeries => ({ source: 'open-meteo', fetchedAt: T0, samples })

describe('sampleAt', () => {
  const s = series(sample(), sample({ start: T0 + H, end: T0 + 2 * H, low: 80 }))
  it('finds the step that holds the instant', () => {
    expect(sampleAt(s, T0)?.low).toBe(0)
    expect(sampleAt(s, T0 + H - 1)?.low).toBe(0)
    expect(sampleAt(s, T0 + H)?.low).toBe(80)
  })
  it('gives null outside the forecast, never the nearest step', () => {
    expect(sampleAt(s, T0 - 1)).toBeNull()
    expect(sampleAt(s, T0 + 2 * H)).toBeNull()
    expect(sampleAt(series(), T0)).toBeNull()
  })
})

describe('skyReading', () => {
  const at = (over: Partial<SkySample>) => skyReading(series(sample(over)), T0)
  it('takes the larger of low and mid cloud as the blocking cloud', () => {
    expect(at({ low: 20, mid: 55, high: 100, total: 100 })?.blocking).toBe(55)
  })
  it('falls back to low, then to total, then to nothing', () => {
    expect(at({ low: 40, mid: null, total: 90 })?.blocking).toBe(40)
    expect(at({ low: null, mid: null, total: 90 })?.blocking).toBe(90)
    expect(at({ low: null, mid: null, total: null })).toBeNull()
  })
  it('draws the lines at 30 and 70', () => {
    expect(at({ low: 29 })?.verdict).toBe('clear')
    expect(at({ low: 30 })?.verdict).toBe('mixed')
    expect(at({ low: 69 })?.verdict).toBe('mixed')
    expect(at({ low: 70 })?.verdict).toBe('blocked')
  })
  it('knows fog from a probability or from the visibility', () => {
    expect(at({ fogProbability: 50 })?.fog).toBe(true)
    expect(at({ fogProbability: 49 })?.fog).toBe(false)
    expect(at({ visibility: 999 })?.fog).toBe(true)
    expect(at({ visibility: 1000 })?.fog).toBe(false)
    expect(at({ visibility: null })?.fog).toBe(false)
  })
  it('has no reading outside the forecast', () => {
    expect(skyReading(series(sample()), T0 + 17 * 24 * H)).toBeNull()
  })
})

describe('skyText', () => {
  const text = (over: Partial<SkySample>) => skyText(skyReading(series(sample(over)), T0)!)
  it('says it in a few words', () => {
    expect(text({ low: 12 })).toBe('Clear sky likely · cloud 12 %')
    expect(text({ low: 50 })).toBe('Sun on and off · cloud 50 %')
    expect(text({ low: 80, visibility: 400 })).toBe('Sun unlikely · cloud 80 % · fog likely')
  })
})

describe('parseOpenMeteo', () => {
  it('reads a real answer', () => {
    const s = parseOpenMeteo(fixture, T0)
    expect(s.source).toBe('open-meteo')
    expect(s.fetchedAt).toBe(T0)
    expect(s.samples).toHaveLength(48)
    expect(s.samples[0].end - s.samples[0].start).toBe(H)
    expect(s.samples[1].start).toBe(s.samples[0].end)
    for (const x of s.samples) {
      for (const v of [x.low, x.mid, x.high, x.total]) expect(v === null || (v >= 0 && v <= 100)).toBe(true)
    }
  })
  it('turns an odd value into null and clamps percentages', () => {
    const s = parseOpenMeteo({ hourly: {
      time: [1796256000], cloud_cover: [140], cloud_cover_low: [null],
      cloud_cover_mid: ['x'], cloud_cover_high: [-3], visibility: [500]
    } }, T0)
    expect(s.samples[0]).toMatchObject({
      start: 1796256000000, end: 1796256000000 + H,
      total: 100, low: null, mid: null, high: 0, visibility: 500, fogProbability: null
    })
  })
  it('counts a missing variable as unknown', () => {
    const s = parseOpenMeteo({ hourly: { time: [1796256000], cloud_cover: [40] } }, T0)
    expect(s.samples[0]).toMatchObject({ total: 40, low: null, mid: null, high: null, visibility: null })
  })
  it('throws on an answer without hours or with ragged arrays', () => {
    expect(() => parseOpenMeteo({}, T0)).toThrow(/^open-meteo/)
    expect(() => parseOpenMeteo(null, T0)).toThrow(/^open-meteo/)
    expect(() => parseOpenMeteo({ hourly: { time: [1, 2], cloud_cover: [1] } }, T0)).toThrow(/^open-meteo/)
  })
})

describe('spotKey and the URL', () => {
  it('rounds the spot to two decimals, so that near spots share one answer', () => {
    expect(spotKey(47.12341, 11.98768)).toBe('47.12,11.99')
  })
  it('builds the keyless Open-Meteo URL', () => {
    expect(openMeteoSkyUrl(47.12341, 11.98768)).toBe(
      'https://api.open-meteo.com/v1/forecast?latitude=47.1234&longitude=11.9877' +
      '&hourly=cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,visibility' +
      '&forecast_days=16&timeformat=unixtime&timezone=UTC'
    )
  })
})

describe('isFresh', () => {
  it('keeps a forecast for one hour after it was fetched, not longer', async () => {
    const { isFresh } = await import('../app/utils/shadow/sky')
    const s = series(sample())
    expect(isFresh(s, T0)).toBe(true)
    expect(isFresh(s, T0 + H - 1)).toBe(true)
    expect(isFresh(s, T0 + H)).toBe(false)
    expect(isFresh(null, T0)).toBe(false)
  })
})

describe('OpenWeather for the Sky line', () => {
  it('reads total cloud in 3 hour steps', async () => {
    const { parseOpenWeatherSky, skyReading, openWeatherSkyUrl } = await import('../app/utils/shadow/sky')
    const json = (await import('./fixtures/openweather-forecast.json')).default
    const series = parseOpenWeatherSky(json, 5)
    expect(series.source).toBe('openweather')
    expect(series.samples).toHaveLength(4)
    expect(series.samples[1]!.end - series.samples[1]!.start).toBe(3 * 3_600_000)
    const reading = skyReading(series, series.samples[1]!.start + 1000)!
    expect(reading.blocking).toBe(80)
    expect(reading.verdict).toBe('blocked')
    expect(reading.source).toBe('openweather')
    expect(skyReading(series, series.samples[2]!.start)!.fog).toBe(false)
    expect(openWeatherSkyUrl(47, 13, 'a b')).toContain('appid=a%20b')
  })

  it('throws on an answer without a list', async () => {
    const { parseOpenWeatherSky } = await import('../app/utils/shadow/sky')
    expect(() => parseOpenWeatherSky({ cod: '401' }, 0)).toThrow(/openweather/)
  })
})
