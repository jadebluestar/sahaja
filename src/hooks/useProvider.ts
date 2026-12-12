import { useQuery } from '@tanstack/react-query'
import { fetchProviderProfile, fetchProviderServices } from '../api/providers'
import { fetchOpenRequests, type RequestFilters } from '../api/requests'
import { haversineKm } from '../lib/geo'
import { useLocalities } from './useReference'

export function useMyProvider(userId: string) {
  const profile = useQuery({ queryKey: ['provider-profile', userId], queryFn: () => fetchProviderProfile(userId) })
  const services = useQuery({ queryKey: ['provider-services', userId], queryFn: () => fetchProviderServices(userId) })
  return { profile, services, categoryIds: (services.data ?? []).map((s) => s.category_id) }
}

/**
 * Open requests, filtered with explicit, user-visible rules:
 * category filters run in the database; approximate distance is computed
 * from locality centres and compared to the chosen radius.
 */
export function useOpenRequests(userId: string, filters: RequestFilters, origin: string | null | undefined, radiusKm: number | null) {
  const { byName } = useLocalities()
  const q = useQuery({
    queryKey: ['open-requests', filters],
    queryFn: () => fetchOpenRequests(filters, userId),
  })
  const from = origin ? byName.get(origin) : undefined
  const withDistance = (q.data ?? []).map((r) => {
    const to = byName.get(r.area)
    const distanceKm = from && to ? haversineKm(from, to) : null
    return { ...r, distanceKm }
  })
  const list = radiusKm && from ? withDistance.filter((r) => r.distanceKm == null || r.distanceKm <= radiusKm) : withDistance
  return { ...q, list }
}
