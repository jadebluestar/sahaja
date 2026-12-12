import { supabase } from '../lib/supabase'

export async function fileReport(input: {
  reporterId: string
  reportedUserId?: string | null
  bookingId?: string | null
  requestId?: string | null
  reason: 'safety' | 'fraud' | 'harassment' | 'no_show' | 'inappropriate' | 'other'
  details: string
}) {
  const { error } = await supabase.from('reports').insert({
    reporter_id: input.reporterId,
    reported_user_id: input.reportedUserId ?? null,
    booking_id: input.bookingId ?? null,
    request_id: input.requestId ?? null,
    reason: input.reason,
    details: input.details,
  })
  if (error) throw error
}

export async function fetchMyReports(userId: string) {
  const { data, error } = await supabase
    .from('reports')
    .select('id, reason, status, created_at, details')
    .eq('reporter_id', userId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}
