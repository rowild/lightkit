import { describe, expect, it } from 'vitest'
import omLatest from './fixtures/open-meteo-map-latest.json'
import metAvailable from './fixtures/met-norway-available.json'
import {
  RAIN_MIN_MM_H, RAIN_RULE, deltaHoursAt, hideBelow, isForecastMapLayer, metCloudPixel, metRainPixel, omFileUrl,
  parseMetTimes, parseOmLatest, pickStep, sourceHasLayer
} from '../app/utils/forecastMap'

const H = 3_600_000
const t = (iso: string) => Date.parse(iso)

describe('layers and sources', () => {
  it('knows its three layers', () => {
    expect(isForecastMapLayer('fc-rain')).toBe(true)
    expect(isForecastMapLayer('sky')).toBe(false)
    expect(isForecastMapLayer(null)).toBe(false)
  })

  it('MET Norway has clouds and rain, but no snow', () => {
    expect(sourceHasLayer('met-norway', 'fc-rain')).toBe(true)
    expect(sourceHasLayer('met-norway', 'fc-clouds')).toBe(true)
    expect(sourceHasLayer('met-norway', 'fc-snow')).toBe(false)
    expect(sourceHasLayer('open-meteo', 'fc-snow')).toBe(true)
  })
})

describe('Open-Meteo time list', () => {
  const parsed = parseOmLatest(omLatest)!

  it('reads the run and every valid time (real answer, 2026-12-05)', () => {
    expect(parsed.run).toBe(t('2026-12-05T00:00:00Z'))
    expect(parsed.times).toHaveLength(145)
    expect(parsed.times[0]).toBe(t('2026-12-05T00:00Z'))
    expect(parsed.times.at(-1)).toBe(t('2026-12-20T00:00Z'))
  })

  it('refuses an answer without times', () => {
    expect(parseOmLatest({})).toBeNull()
    expect(parseOmLatest({ reference_time: 'x', valid_times: [] })).toBeNull()
    expect(parseOmLatest(null)).toBeNull()
  })

  it('builds the file address of one hour of one run', () => {
    const url = omFileUrl(parsed.run, t('2026-12-08T18:00Z'), 'fc-rain', { deltaHours: 1, dark: false })
    expect(url).toBe('om://https://openmeteo.s3.amazonaws.com/data_spatial/ecmwf_ifs/2026/12/05/0000Z/2026-12-08T1800.om?variable=rain&delta_time_hours=1')
  })

  it('clouds need no step length; dark asks for the dark colours', () => {
    const url = omFileUrl(parsed.run, t('2026-12-05T06:00Z'), 'fc-clouds', { deltaHours: 1, dark: true })
    expect(url).toBe('om://https://openmeteo.s3.amazonaws.com/data_spatial/ecmwf_ifs/2026/12/05/0000Z/2026-12-05T0600.om?variable=cloud_cover&dark=true')
  })

  it('snow reads snowfall', () => {
    expect(omFileUrl(parsed.run, parsed.times[3]!, 'fc-snow', { deltaHours: 1, dark: false })).toContain('variable=snowfall&')
  })

  it('the step length is the gap to the previous time (the first: to the next)', () => {
    const times = [0, H, 2 * H, 5 * H, 11 * H]
    expect(deltaHoursAt(times, 0)).toBe(1)
    expect(deltaHoursAt(times, 2)).toBe(1)
    expect(deltaHoursAt(times, 3)).toBe(3)
    expect(deltaHoursAt(times, 4)).toBe(6)
    expect(deltaHoursAt([0], 0)).toBe(1)
  })
})

describe('MET Norway time list', () => {
  it('reads times and png addresses (real answer, 2026-12-05)', () => {
    const steps = parseMetTimes(metAvailable)
    expect(steps).toHaveLength(4)
    expect(steps[0]!.time).toBe(t('2026-12-05T03:00:00Z'))
    expect(steps[0]!.url).toMatch(/^https:\/\/tiles\.yr\.no\/api\/precipitation-amount\/.+\/202612050300\/tiles\/\{z\}\/\{x\}\/\{y\}\.png$/)
  })

  it('skips broken entries and refuses a broken answer', () => {
    expect(parseMetTimes({ times: [{ time: 'nope' }, { time: '2026-12-05T03:00:00Z', tiles: { png: 'https://x/{z}/{x}/{y}.png' } }] })).toHaveLength(1)
    expect(parseMetTimes({})).toEqual([])
    expect(parseMetTimes(null)).toEqual([])
  })
})

describe('pickStep', () => {
  const times = [10 * H, 11 * H, 12 * H, 15 * H]

  it('takes the nearest step', () => {
    expect(pickStep(times, 10.4 * H)).toBe(0)
    expect(pickStep(times, 10.6 * H)).toBe(1)
    expect(pickStep(times, 13.6 * H)).toBe(3)
  })

  it('allows one hour beyond each end, no more', () => {
    expect(pickStep(times, 9 * H)).toBe(0)
    expect(pickStep(times, 16 * H)).toBe(3)
    expect(pickStep(times, 8.9 * H)).toBe(-1)
    expect(pickStep(times, 16.1 * H)).toBe(-1)
    expect(pickStep([], 10 * H)).toBe(-1)
  })
})

describe('MET pictures to map colours', () => {
  it('rain: black (no rain) and white (no data) become see-through', () => {
    expect(metRainPixel(0, 0, 0)[3]).toBe(0)
    expect(metRainPixel(255, 255, 255)[3]).toBe(0)
    expect(metRainPixel(0, 170, 255)).toEqual([0, 170, 255, 255])
  })

  it('rain: the two drizzle colours (under 0.2 mm/h) are hidden too', () => {
    expect(metRainPixel(0x91, 0xE4, 0xFF)[3]).toBe(0)
    expect(metRainPixel(0x5E, 0xD7, 0xFF)[3]).toBe(0)
    expect(metRainPixel(0x00, 0x80, 0xFF)[3]).toBe(255)
  })

  it('clouds: red channel = cloud % × 2, drawn as white with that much cover', () => {
    expect(metCloudPixel(0)[3]).toBe(0)
    expect(metCloudPixel(200)).toEqual([255, 255, 255, 230])
    expect(metCloudPixel(100)[3]).toBe(115)
  })
})

describe('rain rule', () => {
  it('claims rain only when it can make it', () => {
    expect(RAIN_RULE.pattern.test('rain')).toBe(true)
    expect(RAIN_RULE.pattern.test('rain_sum')).toBe(false)
    expect(RAIN_RULE.getSourceVars({ variable: 'rain', stored: new Set(['precipitation', 'snowfall_water_equivalent', 'showers']) }))
      .toEqual(['precipitation', 'snowfall_water_equivalent'])
    expect(RAIN_RULE.getSourceVars({ variable: 'rain', stored: new Set(['rain', 'precipitation', 'snowfall_water_equivalent']) })).toBeNull()
    expect(RAIN_RULE.getSourceVars({ variable: 'rain', stored: new Set(['precipitation']) })).toBeNull()
  })

  it('rain = precipitation less snow water, never below 0; showers stay in', () => {
    const out = RAIN_RULE.process([new Float32Array([3, 1, 0, NaN]), new Float32Array([1, 2, 0, 0])])
    expect(Array.from(out.values).slice(0, 3)).toEqual([2, 0, 0])
    expect(Number.isNaN(out.values[3])).toBe(true)
  })
})

describe('hideBelow', () => {
  it('makes every step that ends at or below the minimum see-through', () => {
    // Open-Meteo's precipitation scale starts like this (0.01, 0.055, 0.2, 1 …).
    const scale = { type: 'breakpoint', unit: 'mm/h', breakpoints: [0.01, 0.055, 0.2, 1], colors: [[225, 243, 254, 0], [133, 204, 250, 0.4], [113, 184, 250, 0.6], [0, 0, 255, 0.64]] }
    const out = hideBelow(scale, RAIN_MIN_MM_H)
    expect(out.colors).toEqual([[225, 243, 254, 0], [133, 204, 250, 0], [113, 184, 250, 0.6], [0, 0, 255, 0.64]])
    expect(scale.colors[1]![3]).toBe(0.4)
  })
})
