import { supabase } from '../lib/supabase'
import { kickEmailDispatch } from './notifications'

const BOOKING_SELECT = '*, request:service_requests(id, title, area, preferred_date, start_time, duration_hours, description, instructions, required_skills, category:service_categories(name, safety_note)), customer:profiles!bookings_customer_id_fkey(id, full_name, area, avatar_path, is_demo), provider:profiles!bookings_provider_id_fkey(id, full_name, area, avatar_path, is_demo)'

export async function fetchBooking(id: string) {
  const { data, error } = await supabase.from('bookings').select(BOOKING_SELECT).eq('id', id).maybeSingle()
  if (error) throw error
  return data
}
export type BookingWithRelations = NonNullable<Awaited<ReturnType<typeof fetchBooking>>>

export async function fetchMyBookings(userId: string, as: 'customer' | 'provider') {
  const { data, error } = await supabase
    .from('bookings')
    .select(BOOKING_SELECT)
    .eq(as === 'customer' ? 'customer_id' : 'provider_id', userId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}

async function rpcVoid(fn: 'confirm_booking' | 'request_completion' | 'confirm_completion', id: string) {
  const { error } = await supabase.rpc(fn, { p_booking: id })
  if (error) throw error
  kickEmailDispatch()
}

export const confirmBooking = (id: string) => rpcVoid('confirm_booking', id)
export const requestCompletion = (id: string) => rpcVoid('request_completion', id)
export const confirmCompletion = (id: string) => rpcVoid('confirm_completion', id)

export async function cancelBooking(id: string, reason: string) {
  const { error } = await supabase.rpc('cancel_booking', { p_booking: id, p_reason: reason })
  if (error) throw error
  kickEmailDispatch()
}

export async function disputeBooking(id: string, details: string) {
  const { error } = await supabase.rpc('dispute_booking', { p_booking: id, p_details: details })
  if (error) throw error
  kickEmailDispatch()
}

export async function issueStartCode(id: string): Promise<{ code: string; expires_at: string }> {
  const { data, error } = await supabase.rpc('issue_start_code', { p_booking: id })
  if (error) throw error
  return data as unknown as { code: string; expires_at: string }
}

export async function startBooking(id: string, code: string): Promise<{ ok: boolean; error?: string; attempts_left?: number }> {
  const { data, error } = await supabase.rpc('start_booking', { p_booking: id, p_code: code })
  if (error) throw error
  const res = data as unknown as { ok: boolean; error?: string; attempts_left?: number }
  if (res.ok) kickEmailDispatch()
  return res
}

export async function fetchBookingContact(id: string): Promise<{ available: boolean; phone?: string | null }> {
  const { data, error } = await supabase.rpc('get_booking_contact', { p_booking: id })
  if (error) throw error
  return data as unknown as { available: boolean; phone?: string | null }
}

export async function submitReview(id: string, rating: number, comment: string) {
  const { error } = await supabase.rpc('submit_review', { p_booking: id, p_rating: rating, p_comment: comment })
  if (error) throw error
  kickEmailDispatch()
}

export async function fetchBookingReviews(id: string) {
  const { data, error } = await supabase.from('reviews').select('*').eq('booking_id', id)
  if (error) throw error
  return data
}
