import { supabase } from '../lib/supabase'
import type { ApplicationFormValues } from '../lib/validation'
import { kickEmailDispatch } from './notifications'

export async function applyToRequest(requestId: string, v: ApplicationFormValues) {
  const { data, error } = await supabase.rpc('apply_to_request', {
    p_request: requestId,
    p_introduction: v.introduction,
    p_experience: v.experience ?? '',
    p_proposed_price: v.proposed_price,
    p_availability_confirmed: v.availability_confirmed,
  })
  if (error) throw error
  kickEmailDispatch()
  return data
}

export async function withdrawApplication(id: string) {
  const { error } = await supabase.rpc('withdraw_application', { p_application: id })
  if (error) throw error
  kickEmailDispatch()
}

export async function selectApplication(id: string): Promise<string> {
  const { data, error } = await supabase.rpc('select_application', { p_application: id })
  if (error) throw error
  kickEmailDispatch()
  return data
}

export async function fetchMyApplicationFor(requestId: string, providerId: string) {
  const { data, error } = await supabase
    .from('applications')
    .select('*')
    .eq('request_id', requestId)
    .eq('provider_id', providerId)
    .maybeSingle()
  if (error) throw error
  return data
}

export async function fetchMyApplications(providerId: string) {
  const { data, error } = await supabase
    .from('applications')
    .select('*, request:service_requests(id, title, area, preferred_date, start_time, status, budget_amount, budget_type, is_demo, category:service_categories(name)), booking:bookings(id, status)')
    .eq('provider_id', providerId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}

/** Applications to one of the caller's requests, with the applicant's public profile. */
export async function fetchApplicationsForRequest(requestId: string) {
  const { data, error } = await supabase
    .from('applications')
    .select('*, provider:profiles!applications_provider_id_fkey(id, full_name, area, avatar_path, is_demo, provider_profile:provider_profiles(headline, experience_years, available_days, service_radius_km))')
    .eq('request_id', requestId)
    .order('created_at', { ascending: true })
  if (error) throw error
  return data
}
