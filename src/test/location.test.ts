import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { approxDistanceLabel, distanceBasisNote, roundCoord, useApproxLocation } from '../lib/location'

describe('approxDistanceLabel', () => {
  it('labels every distance as approximate', () => {
    expect(approxDistanceLabel(0.4)).toBe('Less than 1 km away (approx.)')
    expect(approxDistanceLabel(1.23)).toBe('Approximately 1.2 km away')
    expect(approxDistanceLabel(3)).toBe('Approximately 3 km away')
    expect(approxDistanceLabel(12.6)).toMatch(/^Approximately 13 km away/)
  })
  it('never invents a distance', () => {
    expect(approxDistanceLabel(null)).toBeNull()
    expect(approxDistanceLabel(undefined)).toBeNull()
    expect(approxDistanceLabel(Number.NaN)).toBeNull()
  })
  it('explains what the distance is measured to', () => {
    expect(distanceBasisNote('location')).toMatch(/not road distance/)
    expect(distanceBasisNote('area')).toMatch(/centre of the provider's area/)
    expect(distanceBasisNote(null)).toBeNull()
  })
})

describe('roundCoord', () => {
  it('keeps only ~100 m precision', () => {
    expect(roundCoord(15.849612)).toBe(15.85)
    expect(roundCoord(74.497648)).toBe(74.498)
  })
})

describe('useApproxLocation', () => {
  const original = Object.getOwnPropertyDescriptor(navigator, 'geolocation')
  afterEach(() => {
    sessionStorage.clear()
    if (original) Object.defineProperty(navigator, 'geolocation', original)
    else delete (navigator as { geolocation?: unknown }).geolocation
    vi.unstubAllGlobals()
  })
  function mockGeo(impl: (ok: PositionCallback, err: PositionErrorCallback) => void) {
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: impl } })
    vi.stubGlobal('isSecureContext', true)
  }

  it('reports denial so the page can fall back to choosing an area', async () => {
    mockGeo((_ok, err) => err({ code: 1, message: 'denied' } as GeolocationPositionError))
    const { result } = renderHook(() => useApproxLocation())
    await act(() => result.current.request())
    expect(result.current.status).toBe('denied')
    expect(result.current.location).toBeNull()
    expect(sessionStorage.getItem('sahaja-approx-location')).toBeNull()
  })

  it('rounds coordinates and keeps them only for the session', async () => {
    mockGeo((ok) => ok({ coords: { latitude: 15.8496123, longitude: 74.4976481 } } as GeolocationPosition))
    const { result } = renderHook(() => useApproxLocation())
    await act(() => result.current.request())
    expect(result.current.status).toBe('ready')
    expect(result.current.location).toEqual({ lat: 15.85, lng: 74.498 })
    act(() => result.current.clear())
    expect(result.current.location).toBeNull()
    expect(sessionStorage.getItem('sahaja-approx-location')).toBeNull()
  })
})
