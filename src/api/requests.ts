import { supabase } from '../lib/supabase'
import type { RequestFormValues } from '../lib/validation'
import { kickEmailDispatch } from './notifications'

const REQUEST_SELECT = '*, category:service_categories(id, name, slug, parent_id, requires_credential, requires_identity, credential_hint, safety_note, risk_level), customer:profiles!service_requests_customer_id_fkey(id, full_name, area, avatar_path, is_demo)'

export type RequestInput = RequestFormValues & { photo_paths: string[]; status: 'draft' | 'open' }

function toRow(v: RequestInput) {
  return {
    title: v.title,
    category_id: v.category_id,
    description: v.description,
    required_skills: v.required_skills,
    area: v.area,
    preferred_date: v.preferred_date,
    start_time: v.start_time,
    duration_hours: v.duration_hours,
    budget_amount: v.budget_amount,
    budget_type: v.budget_type,
    instructions: v.instructions || null,
    photo_paths: v.photo_paths,
    status: v.status,
  }
}

export async function createRequest(customerId: string, v: RequestInput) {
  const { data, error } = await supabase
    .from('service_requests')
    .insert({ customer_id: customerId, ...toRow(v) })
    .select('id')
    .single()
  if (error) throw error
  return data.id
}

export async function updateRequest(id: string, v: RequestInput) {
  const { data, error } = await supabase.from('service_requests').update(toRow(v)).eq('id', id).select('id')
  if (error) throw error
  if (!data.length) throw new Error('This request can no longer be edited.')
}

export async function publishDraft(id: string) {
  const { data, error } = await supabase.from('service_requests').update({ status: 'open' }).eq('id', id).select('id')
  if (error) throw error
  if (!data.length) throw new Error('This request can no longer be published.')
}

export async function deleteDraft(id: string) {
  const { error } = await supabase.from('service_requests').delete().eq('id', id)
  if (error) throw error
}

export async function cancelRequest(id: string, reason: string) {
  const { error } = await supabase.rpc('cancel_request', { p_request: id, p_reason: reason })
  if (error) throw error
  kickEmailDispatch()
}

export async function fetchRequest(id: string) {
  const { data, error } = await supabase.from('service_requests').select(REQUEST_SELECT).eq('id', id).maybeSingle()
  if (error) throw error
  return data
}

export async function fetchMyRequests(customerId: string) {
  const { data, error } = await supabase
    .from('service_requests')
    .select(`${REQUEST_SELECT}, applications(id, status)`)
    .eq('customer_id', customerId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}

export type RequestFilters = {
  categoryIds?: string[] | null
  area?: string | null
  dateFrom?: string | null
  dateTo?: string | null
  maxDuration?: number | null
  minBudget?: number | null
  skill?: string | null
}

export async function fetchOpenRequests(f: RequestFilters, excludeCustomer?: string) {
  let q = supabase
    .from('service_requests')
    .select(REQUEST_SELECT)
    .eq('status', 'open')
    .order('preferred_date', { ascending: true })
    .limit(200)
  if (excludeCustomer) q = q.neq('customer_id', excludeCustomer)
  if (f.categoryIds && f.categoryIds.length) q = q.in('category_id', f.categoryIds)
  if (f.area) q = q.eq('area', f.area)
  if (f.dateFrom) q = q.gte('preferred_date', f.dateFrom)
  if (f.dateTo) q = q.lte('preferred_date', f.dateTo)
  if (f.maxDuration) q = q.lte('duration_hours', f.maxDuration)
  if (f.minBudget) q = q.gte('budget_amount', f.minBudget)
  if (f.skill) q = q.contains('required_skills', [f.skill])
  const { data, error } = await q
  if (error) throw error
  return data
}

export type RequestWithRelations = NonNullable<Awaited<ReturnType<typeof fetchRequest>>>
