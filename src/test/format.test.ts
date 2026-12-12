import { describe, expect, it } from 'vitest'
import { calendarDate, distanceLabel, initials, money } from '../lib/format'
import { haversineKm } from '../lib/geo'

describe('format', () => {
  it('formats rupees in Indian style', () => {
    expect(money(100000)).toBe('₹1,00,000')
  })
  it('keeps calendar dates stable across time zones', () => {
    expect(calendarDate('2026-12-14')).toContain('14')
  })
  it('builds initials from letter words only', () => {
    expect(initials('Asha Kulkarni (Demo)')).toBe('AK')
    expect(initials('')).toBe('?')
  })
  it('labels distances as approximate', () => {
    expect(distanceLabel(0.4)).toMatch(/approx/)
    expect(distanceLabel(3.6)).toBe('about 4 km away (approx.)')
    expect(distanceLabel(null)).toBeNull()
  })
})

describe('haversineKm', () => {
  it('computes short Belagavi distances', () => {
    const tilakwadi = { lat: 15.8353, lng: 74.5098 }
    const camp = { lat: 15.858, lng: 74.517 }
    const d = haversineKm(tilakwadi, camp)
    expect(d).toBeGreaterThan(2)
    expect(d).toBeLessThan(3.5)
    expect(haversineKm(camp, camp)).toBe(0)
  })
})
