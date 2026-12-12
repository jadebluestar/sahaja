import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const row = (over: Record<string, unknown>) => ({
  approved_credentials: 0, area: 'Angol', available_days: ['mon'], avatar_path: null, avg_rating: null, categories: [],
  completed_count: 0, distance_basis: null, distance_km: null, experience_years: 3, full_name: 'X', headline: 'Helper',
  identity_approved: true, is_accepting_work: true, is_demo: true, review_count: 0, service_radius_km: 5, skills: [], user_id: 'u',
  ...over,
})
const searchProviders = vi.fn()
vi.mock('../api/providers', () => ({ searchProviders: (...a: unknown[]) => searchProviders(...a) }))
vi.mock('../auth/AuthProvider', () => ({ useSessionUser: () => ({ user: { id: 'me' }, profile: { area: 'Tilakwadi' } }) }))
vi.mock('../hooks/useReference', () => ({
  useCategories: () => ({ all: [], groups: [], services: [], byId: new Map() }),
  useLocalities: () => ({ all: [{ name: 'Tilakwadi', lat: 15.84, lng: 74.51 }], byName: new Map() }),
}))
vi.mock('../api/storage', () => ({ avatarUrl: () => null }))
const { FindProviders } = await import('../pages/customer/FindProviders')

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}><MemoryRouter><FindProviders /></MemoryRouter></QueryClientProvider>,
  )
}

describe('FindProviders distance', () => {
  beforeEach(() => {
    searchProviders.mockResolvedValue([
      row({ user_id: 'a', full_name: 'Ramesh', distance_km: 1.23, distance_basis: 'location' }),
      row({ user_id: 'b', full_name: 'Priya', distance_km: 0.4, distance_basis: 'area' }),
      row({ user_id: 'c', full_name: 'Zed', area: null, distance_km: null, distance_basis: null }),
    ])
  })
  afterEach(() => { cleanup(); sessionStorage.clear(); vi.unstubAllGlobals() })

  it('shows approximate labels, and a fallback instead of inventing a distance', async () => {
    renderPage()
    expect(await screen.findByText('Approximately 1.2 km away')).toBeTruthy()
    expect(screen.getByText('Less than 1 km away (approx.)')).toBeTruthy()
    expect(screen.getByText('Distance unavailable')).toBeTruthy()
    expect(screen.getByText(/not road or travel distance/)).toBeTruthy()
    // Starts from the profile area, nearest first, without device coordinates.
    expect(searchProviders).toHaveBeenCalledWith(expect.objectContaining({ area: 'Tilakwadi', sort: 'distance', lat: null, lng: null }))
  })

  it('falls back to choosing an area when location is denied', async () => {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition: (_ok: PositionCallback, err: PositionErrorCallback) => err({ code: 1 } as GeolocationPositionError) },
    })
    vi.stubGlobal('isSecureContext', true)
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: /use my current location/i }))
    expect(await screen.findByText(/Location permission was declined/)).toBeTruthy()
    expect(screen.getByLabelText('Near')).toBeTruthy() // the area select is still there
  })

  it('sends rounded device coordinates once location is shared', async () => {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition: (ok: PositionCallback) => ok({ coords: { latitude: 15.8261234, longitude: 74.5189876 } } as GeolocationPosition) },
    })
    vi.stubGlobal('isSecureContext', true)
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: /use my current location/i }))
    await waitFor(() => expect(searchProviders).toHaveBeenLastCalledWith(expect.objectContaining({ lat: 15.826, lng: 74.519 })))
    expect(screen.getByText(/Your current location \(approx\.\)/)).toBeTruthy()
  })
})
