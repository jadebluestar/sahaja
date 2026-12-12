import { supabase } from '../lib/supabase'
import type { AccountType, TrustSummary } from '../lib/types'

export async function fetchProfile(id: string) {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', id).maybeSingle()
  if (error) throw error
  return data
}

export async function updateProfile(id: string, patch: { full_name?: string; area?: string | null; bio?: string | null; avatar_path?: string | null; onboarded?: boolean }) {
  const { error } = await supabase.from('profiles').update(patch).eq('id', id)
  if (error) throw error
}

/** One-time choice; the database refuses to change it afterwards. */
export async function setAccountType(type: AccountType) {
  const { error } = await supabase.rpc('set_account_type', { p_type: type })
  if (error) throw error
}

export async function fetchIsAdmin(): Promise<boolean> {
  const { data, error } = await supabase.rpc('is_admin')
  if (error) return false
  return data === true
}

export async function fetchTrust(userId: string): Promise<TrustSummary> {
  const { data, error } = await supabase.rpc('get_trust_summary', { p_user: userId })
  if (error) throw error
  return data as unknown as TrustSummary
}

export async function fetchReviewsFor(userId: string) {
  const { data, error } = await supabase
    .from('reviews')
    .select('*, reviewer:profiles!reviews_reviewer_id_fkey(id, full_name, is_demo)')
    .eq('reviewee_id', userId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}

export async function fetchReviewsBy(userId: string) {
  const { data, error } = await supabase
    .from('reviews')
    .select('*, reviewee:profiles!reviews_reviewee_id_fkey(id, full_name)')
    .eq('reviewer_id', userId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}
