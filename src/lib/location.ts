import { useCallback, useState } from 'react'

/**
 * Approximate location of the person using this browser.
 *
 * Privacy: coordinates are rounded to 3 decimal places (~100 m), kept only in sessionStorage for
 * this browser session, and sent to the server only as arguments to a single distance query.
 * They are never saved to the database or shown to anyone.
 */
export type ApproxLocation = { lat: number; lng: number }
export type LocationStatus = 'idle' | 'locating' | 'ready' | 'denied' | 'unavailable' | 'unsupported'

const KEY = 'sahaja-approx-location'

export const roundCoord = (n: number) => Math.round(n * 1000) / 1000

function readStored(): ApproxLocation | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as ApproxLocation | null
    return v && Number.isFinite(v.lat) && Number.isFinite(v.lng) ? v : null
  } catch {
    return null
  }
}

/** Browser Geolocation, low accuracy (city-block level is all a distance estimate needs). */
export function getApproxPosition(): Promise<ApproxLocation> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator) || !window.isSecureContext) { reject(Object.assign(new Error('unsupported'), { code: -1 })); return }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: roundCoord(pos.coords.latitude), lng: roundCoord(pos.coords.longitude) }),
      (err) => reject(err),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 10 * 60_000 },
    )
  })
}

export function useApproxLocation() {
  const [location, setLocation] = useState<ApproxLocation | null>(readStored)
  const [status, setStatus] = useState<LocationStatus>(() => (readStored() ? 'ready' : 'idle'))

  const request = useCallback(async () => {
    setStatus('locating')
    try {
      const loc = await getApproxPosition()
      sessionStorage.setItem(KEY, JSON.stringify(loc))
      setLocation(loc)
      setStatus('ready')
    } catch (e) {
      const code = (e as GeolocationPositionError | { code?: number })?.code
      setStatus(code === 1 ? 'denied' : code === -1 ? 'unsupported' : 'unavailable')
    }
  }, [])

  const clear = useCallback(() => {
    sessionStorage.removeItem(KEY)
    setLocation(null)
    setStatus('idle')
  }, [])

  return { location, status, request, clear }
}

export const LOCATION_MESSAGES: Record<Exclude<LocationStatus, 'idle' | 'locating' | 'ready'>, string> = {
  denied: 'Location permission was declined. Choose your area instead — distances will be measured from its centre.',
  unavailable: "We couldn't get your location right now. Choose your area instead.",
  unsupported: 'This browser cannot share a location. Choose your area instead.',
}

export type DistanceBasis = 'location' | 'area' | null | undefined

/** "Approximately 3.5 km away". Straight-line distance, always labelled approximate. */
export function approxDistanceLabel(km: number | null | undefined): string | null {
  if (km == null || !Number.isFinite(km)) return null
  if (km < 1) return 'Less than 1 km away (approx.)'
  if (km < 10) return `Approximately ${km.toFixed(1).replace(/\.0$/, '')} km away`
  return `Approximately ${Math.round(km)} km away`
}

export function distanceBasisNote(basis: DistanceBasis): string | null {
  if (basis === 'area') return "measured to the centre of the provider's area"
  if (basis === 'location') return 'straight-line, not road distance'
  return null
}
