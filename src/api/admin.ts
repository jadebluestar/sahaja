import { supabase } from '../lib/supabase'
import { kickEmailDispatch } from './notifications'
import { removeFiles } from './storage'

export type AdminOverview = {
  users_total: number
  users_suspended: number
  providers_total: number
  customers_with_requests: number
  identity_pending: number
  credentials_pending: number
  reports_open: number
  requests_open: number
  bookings: Record<string, number>
}

export async function fetchOverview(): Promise<AdminOverview> {
  const { data, error } = await supabase.rpc('admin_overview')
  if (error) throw error
  return data as unknown as AdminOverview
}

/** status: pending | approved | rejected, or 'auto' = automatic decisions no person has checked yet. */
export async function fetchIdentityQueue(status: string) {
  let q = supabase
    .from('verification_checks')
    .select('*, user:profiles!verification_checks_user_id_fkey(id, full_name, area, is_demo)')
  q = status === 'auto' ? q.eq('auto_decided', true).is('reviewer_id', null) : q.eq('status', status)
  const { data, error } = await q.order('submitted_at', { ascending: true }).limit(100)
  if (error) throw error
  return data
}

export async function reviewIdentity(id: string, decision: 'approved' | 'rejected', reason: string) {
  const { data, error } = await supabase.rpc('admin_review_identity', { p_check: id, p_decision: decision, p_reason: reason })
  if (error) throw error
  // Data minimisation: the ID photo and selfie are deleted once a person records a decision.
  const d = data as { document_path?: string | null; selfie_path?: string | null } | null
  const paths = [d?.document_path, d?.selfie_path].filter((p): p is string => !!p)
  if (paths.length) await removeFiles('identity-documents', paths).catch(() => undefined)
  kickEmailDispatch()
}

export async function fetchCredentialQueue(status: string) {
  const { data, error } = await supabase
    .from('credentials')
    .select('*, provider:profiles!credentials_provider_id_fkey(id, full_name, area, is_demo), category:service_categories(name, requires_credential)')
    .eq('status', status)
    .order('created_at', { ascending: true })
    .limit(100)
  if (error) throw error
  return data
}

export async function reviewCredential(id: string, decision: 'approved' | 'rejected' | 'expired', reason: string) {
  const { error } = await supabase.rpc('admin_review_credential', { p_credential: id, p_decision: decision, p_reason: reason })
  if (error) throw error
  kickEmailDispatch()
}

export async function fetchUsers(search: string) {
  const { data, error } = await supabase.rpc('admin_list_users', { p_search: search || undefined })
  if (error) throw error
  return data
}

export async function setAccountStatus(userId: string, status: 'active' | 'suspended', reason: string) {
  const { error } = await supabase.rpc('admin_set_account_status', { p_user: userId, p_status: status, p_reason: reason })
  if (error) throw error
}

export async function fetchReports(status: string) {
  let q = supabase
    .from('reports')
    .select('*, reporter:profiles!reports_reporter_id_fkey(id, full_name), reported:profiles!reports_reported_user_id_fkey(id, full_name, account_status)')
    .order('created_at', { ascending: false })
    .limit(200)
  if (status !== 'all') q = q.eq('status', status)
  const { data, error } = await q
  if (error) throw error
  return data
}

export async function updateReport(id: string, status: string, notes: string) {
  const { error } = await supabase.rpc('admin_update_report', { p_report: id, p_status: status, p_notes: notes })
  if (error) throw error
  kickEmailDispatch()
}

export async function fetchAllBookings(status: string) {
  let q = supabase
    .from('bookings')
    .select('*, request:service_requests(title, area), customer:profiles!bookings_customer_id_fkey(full_name), provider:profiles!bookings_provider_id_fkey(full_name)')
    .order('created_at', { ascending: false })
    .limit(200)
  if (status !== 'all') q = q.eq('status', status)
  const { data, error } = await q
  if (error) throw error
  return data
}

export async function resolveBooking(id: string, outcome: 'completed' | 'cancelled', notes: string) {
  const { error } = await supabase.rpc('admin_resolve_booking', { p_booking: id, p_outcome: outcome, p_notes: notes })
  if (error) throw error
  kickEmailDispatch()
}

export async function fetchActiveRequests() {
  const { data, error } = await supabase
    .from('service_requests')
    .select('id, title, area, status, preferred_date, is_demo, created_at, category:service_categories(name)')
    .in('status', ['open', 'assigned', 'in_progress'])
    .order('created_at', { ascending: false })
    .limit(50)
  if (error) throw error
  return data
}

export type CategoryInput = {
  name: string
  slug: string
  parent_id: string | null
  description: string | null
  risk_level: 'standard' | 'elevated' | 'regulated'
  requires_credential: boolean
  requires_identity: boolean
  credential_hint: string | null
  safety_note: string | null
  is_active: boolean
  sort_order: number
}

export async function saveCategory(id: string | null, input: CategoryInput) {
  const { error } = id
    ? await supabase.from('service_categories').update(input).eq('id', id)
    : await supabase.from('service_categories').insert(input)
  if (error) {
    if (error.code === '23505') throw new Error('A category with this slug already exists.')
    throw error
  }
}

export async function fetchAudit() {
  const { data, error } = await supabase
    .from('audit_events')
    .select('*, actor:profiles!audit_events_actor_id_fkey(full_name)')
    .order('created_at', { ascending: false })
    .limit(200)
  if (error) throw error
  return data
}
