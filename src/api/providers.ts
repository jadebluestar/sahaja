import { supabase } from '../lib/supabase'

export async function fetchProviderProfile(userId: string) {
  const { data, error } = await supabase.from('provider_profiles').select('*').eq('user_id', userId).maybeSingle()
  if (error) throw error
  return data
}

export type ProviderProfileInput = {
  headline: string
  about: string | null
  experience_years: number
  service_radius_km: number
  available_days: string[]
  available_from: string | null
  available_until: string | null
  is_accepting_work: boolean
}

export async function saveProviderProfile(userId: string, input: ProviderProfileInput, exists: boolean) {
  const { error } = exists
    ? await supabase.from('provider_profiles').update(input).eq('user_id', userId)
    : await supabase.from('provider_profiles').insert({ user_id: userId, ...input })
  if (error) throw error
}

export async function fetchProviderServices(userId: string) {
  const { data, error } = await supabase
    .from('provider_services')
    .select('*, category:service_categories(id, name, slug, requires_credential, requires_identity, credential_hint, parent_id)')
    .eq('provider_id', userId)
    .order('created_at')
  if (error) throw error
  return data
}

export async function addProviderService(userId: string, input: { category_id: string; description: string | null; skills: string[]; rate_hint: number | null }) {
  const { error } = await supabase.from('provider_services').insert({ provider_id: userId, ...input })
  if (error) {
    if (error.code === '23505') throw new Error('You already offer this service. Edit it instead.')
    throw error
  }
}

export async function updateProviderService(id: string, input: { description: string | null; skills: string[]; rate_hint: number | null }) {
  const { error } = await supabase.from('provider_services').update(input).eq('id', id)
  if (error) throw error
}

export async function deleteProviderService(id: string) {
  const { error } = await supabase.from('provider_services').delete().eq('id', id)
  if (error) throw error
}

export type ProviderSearch = {
  category?: string | null
  query?: string | null
  area?: string | null
  maxKm?: number | null
  availableOnly?: boolean
  day?: string | null
  /** Customer's rounded, unsaved coordinates. Take precedence over `area` as the origin. */
  lat?: number | null
  lng?: number | null
  sort?: 'distance' | 'name'
}

export async function searchProviders(s: ProviderSearch) {
  const base = {
    p_category: s.category || undefined,
    p_query: s.query || undefined,
    p_area: s.area || undefined,
    p_max_km: s.maxKm ?? undefined,
    p_available_only: s.availableOnly ?? false,
    p_day: s.day || undefined,
  }
  const { data, error } = await supabase.rpc('search_providers', { ...base, p_lat: s.lat ?? undefined, p_lng: s.lng ?? undefined, p_sort: s.sort ?? 'distance' })
  // Database without migration 20261212000007 yet: fall back to the older area-only search.
  if (error?.code === 'PGRST202') {
    const old = await supabase.rpc('search_providers', base as never)
    if (old.error) throw old.error
    return ((old.data ?? []) as unknown as NonNullable<typeof data>).map((r) => ({ ...r, distance_basis: r.distance_km == null ? null : 'area' }))
  }
  if (error) throw error
  return data
}

/** Approximate straight-line distance to one provider. Coordinates never leave the server. */
export async function fetchProviderDistance(providerId: string, origin: { lat?: number | null; lng?: number | null; area?: string | null }) {
  const { data, error } = await supabase.rpc('provider_distance', {
    p_provider: providerId,
    p_lat: origin.lat ?? undefined,
    p_lng: origin.lng ?? undefined,
    p_area: origin.area ?? undefined,
  })
  if (error) throw error
  return (data ?? { km: null, basis: null }) as { km: number | null; basis: 'location' | 'area' | null }
}

/** The provider's own approximate work location (only they can read it). */
export async function fetchMyProviderLocation(userId: string) {
  const { data, error } = await supabase.from('provider_locations').select('approx_lat, approx_lng, source, updated_at').eq('provider_id', userId).maybeSingle()
  if (error) throw error
  return data
}

export async function setMyProviderLocation(lat: number, lng: number, source: 'device' | 'area') {
  const { error } = await supabase.rpc('set_my_provider_location', { p_lat: lat, p_lng: lng, p_source: source })
  if (error) throw error
}

export async function clearMyProviderLocation() {
  const { error } = await supabase.rpc('clear_my_provider_location')
  if (error) throw error
}

export async function fetchCredentialSummaries(providerId: string) {
  const { data, error } = await supabase
    .from('credential_summaries')
    .select('*, category:service_categories(name)')
    .eq('provider_id', providerId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}
