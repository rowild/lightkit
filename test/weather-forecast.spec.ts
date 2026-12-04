import { describe, expect, it } from 'vitest'
import omFixture from './fixtures/open-meteo-field.json'
import owFixture from './fixtures/openweather-forecast.json'
import {
  beyondForecast, covers, gridCoordinates, openMeteoFieldUrl, openMeteoWindow,
  openWeatherForecastUrl, parseOpenMeteoField, parseOpenWeatherForecast,
  sampleSky, skyGridAt, valuesAt, windAt, type ForecastPoint
} from '../app/utils/weatherForecast'

const H = 3_600_000

const point = (over: Partial<ForecastPoint> = {}): ForecastPoint => ({
  lat: 47, lon: 12, times: [0, H], cloud: [0, 100], rain: [0, 2], snow: [0, 0],
  windSpeed: [10, 10], gust: [10, 20], windDir: [350, 10], ...over
})

describe('grid', () => {
  it('asks row-major from the south-west, inside the view', () => {
    const g = gridCoordinates([10, 40, 20, 50], 3)
    expect(g).toHaveLength(9)
    expect(g[0]!.lat).toBeCloseTo(40.8)
    expect(g[0]!.lon).toBeCloseTo(10.8)
    expect(g[2]!.lon).toBeCloseTo(19.2)
    expect(g[8]!.lat).toBeCloseTo(49.2)
  })

  it('clamps past the pole and the date line', () => {
    const g = gridCoordinates([170, 80, 200, 95], 2)
    expect(Math.max(...g.map((p) => p.lat))).toBeLessThanOrEqual(85)
    expect(Math.max(...g.map((p) => p.lon))).toBeLessThanOrEqual(180)
  })
})

describe('Open-Meteo', () => {
  it('asks for the chosen UTC day and one either side', () => {
    const now = Date.UTC(2026, 11, 4, 12)
    expect(openMeteoWindow(Date.UTC(2026, 11, 7, 9), now)).toEqual({ start: '2026-12-06', end: '2026-12-08' })
  })

  it('clamps the window to 16 days ahead', () => {
    const now = Date.UTC(2026, 11, 4, 12)
    const w = openMeteoWindow(Date.UTC(2027, 0, 30), now)
    expect(w.end).toBe('2026-12-19')
  })

  it('builds one request for all points', () => {
    const url = openMeteoFieldUrl([{ lat: 47, lon: 12.5 }, { lat: 47.5, lon: 13 }], { start: '2026-12-04', end: '2026-12-04' })
    expect(url).toContain('latitude=47.0000,47.5000')
    expect(url).toContain('longitude=12.5000,13.0000')
    expect(url).toContain('hourly=cloud_cover,precipitation,snowfall,')
    expect(url).toContain('timeformat=unixtime')
  })

  it('reads a real answer', () => {
    const pts = parseOpenMeteoField(omFixture)
    expect(pts).toHaveLength(2)
    expect(pts[0]!.times).toHaveLength(24)
    expect(pts[0]!.times[1]! - pts[0]!.times[0]!).toBe(H)
    expect(pts[0]!.cloud.every((c) => c >= 0 && c <= 100)).toBe(true)
  })

  it('splits rain and snow water', () => {
    const [p] = parseOpenMeteoField({ latitude: 1, longitude: 2, hourly: { time: [0], cloud_cover: [90], precipitation: [3], snowfall: [0.7], wind_speed_10m: [5], wind_direction_10m: [90], wind_gusts_10m: [9] } })
    expect(p!.snow[0]).toBeCloseTo(1)
    expect(p!.rain[0]).toBeCloseTo(2)
  })

  it('throws on an answer without hourly data', () => {
    expect(() => parseOpenMeteoField({ error: true, reason: 'x' })).toThrow(/open-meteo/)
  })
})

describe('OpenWeather', () => {
  it('builds the free forecast address', () => {
    expect(openWeatherForecastUrl(47, 12.5, 'k&y')).toBe('https://api.openweathermap.org/data/2.5/forecast?lat=47.0000&lon=12.5000&appid=k%26y')
  })

  it('reads the 3 hour steps in app units', () => {
    const p = parseOpenWeatherForecast(owFixture, { lat: 47.2, lon: 12.6 })
    expect(p.lat).toBe(47.2)
    expect(p.times).toHaveLength(4)
    expect(p.times[1]! - p.times[0]!).toBe(3 * H)
    expect(p.windSpeed[0]).toBeCloseTo(7.2)
    expect(p.gust[2]).toBeCloseTo(18)
    expect(p.rain[1]).toBeCloseTo(0.5)
    expect(p.snow[2]).toBeCloseTo(1)
    expect(p.rain[0]).toBe(0)
  })

  it('throws on an answer without a list', () => {
    expect(() => parseOpenWeatherForecast({ cod: '401' }, { lat: 0, lon: 0 })).toThrow(/openweather/)
  })
})

describe('values at a time', () => {
  it('mixes the two steps around the time', () => {
    const v = valuesAt(point(), H / 2)!
    expect(v.cloud).toBe(50)
    expect(v.rain).toBe(1)
    expect(v.gust).toBe(15)
  })

  it('mixes wind as a vector: 350 and 10 give north', () => {
    const v = valuesAt(point(), H / 2)!
    expect(Math.min(v.windDir, 360 - v.windDir)).toBeLessThan(0.001)
    expect(v.windSpeed).toBeCloseTo(10 * Math.cos((10 * Math.PI) / 180))
  })

  it('reaches one step past each end, not further', () => {
    const p = point()
    expect(covers(p, -H + 1)).toBe(true)
    expect(covers(p, 2 * H - 1)).toBe(true)
    expect(covers(p, 2 * H)).toBe(false)
    expect(valuesAt(p, 3 * H)).toBeNull()
    expect(valuesAt(p, 2 * H - 1)!.cloud).toBe(100)
  })

  it('knows when the whole grid is beyond the forecast', () => {
    expect(beyondForecast([point(), point()], 5 * H)).toBe(true)
    expect(beyondForecast([point(), point()], H)).toBe(false)
    expect(beyondForecast([], H)).toBe(false)
  })
})

describe('fields for drawing', () => {
  const grid = [
    point({ lat: 0, lon: 0, cloud: [0, 0] }), point({ lat: 0, lon: 1, cloud: [100, 100] }),
    point({ lat: 1, lon: 0, cloud: [0, 0] }), point({ lat: 1, lon: 1, cloud: [100, 100] })
  ]

  it('gives the wind of every point', () => {
    expect(windAt(grid, 0)).toHaveLength(4)
    expect(windAt(grid, 9 * H)).toEqual([])
  })

  it('samples the sky between the points, and carries the edge on', () => {
    const g = skyGridAt(grid, 0, 2, 2)!
    expect(sampleSky(g, 0.5, 0.5).cloud).toBeCloseTo(0.5)
    expect(sampleSky(g, -5, 0.5).cloud).toBeCloseTo(0)
    expect(sampleSky(g, 5, 0.5).cloud).toBeCloseTo(1)
  })

  it('gives no sky when a point has no data or the count is wrong', () => {
    expect(skyGridAt(grid, 9 * H, 2, 2)).toBeNull()
    expect(skyGridAt(grid.slice(0, 3), 0, 2, 2)).toBeNull()
  })
})
