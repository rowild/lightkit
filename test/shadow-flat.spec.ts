import { describe, expect, it } from 'vitest'
import { clampHeight, clampLevel, compassPoint, destination, flatShadow, shadowBearing, altitudeText, degreesText, lengthText } from '../app/utils/shadow/flat'

describe('flatShadow', () => {
  it('gives the length of a shadow on flat ground', () => {
    expect(flatShadow(1.8, { azimuth: 243, altitude: 14 }).length).toBeCloseTo(7.219, 2)
    expect(flatShadow(1.8, { azimuth: 243, altitude: 45 }).length).toBeCloseTo(1.8, 5)
    expect(flatShadow(15, { azimuth: 90, altitude: 6 }).length).toBeCloseTo(142.72, 1)
  })
  it('points away from the sun', () => {
    expect(shadowBearing(243)).toBe(63)
    expect(shadowBearing(10)).toBe(190)
    expect(flatShadow(2, { azimuth: 243, altitude: 14 }).bearing).toBe(63)
  })
  it('casts nothing when the sun is down', () => {
    expect(flatShadow(2, { azimuth: 300, altitude: -5 })).toEqual({ sunUp: false, bearing: 120, length: 0, capped: false })
    expect(flatShadow(2, { azimuth: 300, altitude: -0.833 }).sunUp).toBe(false)
  })
  it('caps a shadow that runs to the horizon', () => {
    expect(flatShadow(2, { azimuth: 300, altitude: -0.3 })).toMatchObject({ sunUp: true, length: 2000, capped: true })
    expect(flatShadow(120, { azimuth: 300, altitude: 1 })).toMatchObject({ length: 2000, capped: true })
    expect(flatShadow(2, { azimuth: 300, altitude: 1 }).capped).toBe(false)
  })
  it('casts no length from the ground itself', () => {
    expect(flatShadow(0, { azimuth: 180, altitude: 30 })).toMatchObject({ sunUp: true, length: 0, capped: false })
  })
})

describe('destination', () => {
  it('walks a distance along a bearing', () => {
    const east = destination(47, 11, 90, 1000)
    expect(east.lat).toBeCloseTo(47.0, 4)
    expect(east.lng).toBeCloseTo(11.013187, 5)
    const north = destination(47, 11, 0, 1000)
    expect(north.lat).toBeCloseTo(47.008993, 5)
    expect(north.lng).toBeCloseTo(11, 6)
    const southWest = destination(47, 11, 225, 5000)
    expect(southWest.lat).toBeCloseTo(46.968195, 5)
    expect(southWest.lng).toBeCloseTo(10.953406, 5)
  })
})

describe('compassPoint', () => {
  it('names a bearing', () => {
    expect(compassPoint(0)).toBe('N')
    expect(compassPoint(63)).toBe('ENE')
    expect(compassPoint(243)).toBe('WSW')
    expect(compassPoint(359)).toBe('N')
    expect(compassPoint(-90)).toBe('W')
  })
})

describe('clampHeight', () => {
  it('keeps a stored height inside the control', () => {
    expect(clampHeight(15)).toBe(15)
    expect(clampHeight(9999)).toBe(120)
    expect(clampHeight(-4)).toBe(0)
    expect(clampHeight('banana')).toBe(2)
    expect(clampHeight(NaN)).toBe(2)
  })
})

describe('clampLevel', () => {
  it('keeps only a step that exists', () => {
    expect(clampLevel('terrain')).toBe('terrain')
    expect(clampLevel('flat')).toBe('flat')
    expect(clampLevel('3d')).toBe('flat')
    expect(clampLevel(null)).toBe('flat')
    expect(clampLevel(7)).toBe('flat')
  })
})

describe('reading text', () => {
  it('never shows 360°: a bearing rounds into 0..359', () => {
    expect(degreesText(359.6)).toBe(0)
    expect(degreesText(12.4)).toBe(12)
    expect(degreesText(-0.4)).toBe(0)
  })
  it('never shows a sun that is up as below the horizon', () => {
    expect(altitudeText(-0.5)).toBe(0)
    expect(altitudeText(23.6)).toBe(24)
  })
  it('picks the unit from the rounded length', () => {
    expect(lengthText(8.34)).toBe('8.3 m')
    expect(lengthText(9.97)).toBe('10 m')
    expect(lengthText(999.6)).toBe('1.0 km')
    expect(lengthText(1543)).toBe('1.5 km')
  })
})
