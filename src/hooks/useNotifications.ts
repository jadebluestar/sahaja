import { useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { fetchUnreadCount } from '../api/notifications'

/** Unread notification count (query only; kept fresh by useNotificationsRealtime). */
export function useUnreadCount(userId: string | undefined) {
  const q = useQuery({
    queryKey: ['unread', userId],
    queryFn: () => fetchUnreadCount(userId!),
    enabled: !!userId,
    refetchInterval: 120_000,
  })
  return q.data ?? 0
}

/**
 * One Supabase Realtime subscription per signed-in session (mounted once in AppLayout).
 * RLS ensures only the user's own notification rows are delivered.
 */
export function useNotificationsRealtime(userId: string | undefined) {
  const qc = useQueryClient()
  useEffect(() => {
    if (!userId) return
    const channel = supabase
      .channel(`notifications:${userId}:${crypto.randomUUID()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` }, () => {
        qc.invalidateQueries({ queryKey: ['unread', userId] })
        qc.invalidateQueries({ queryKey: ['notifications', userId] })
        // A notification usually accompanies a status change: refresh affected views.
        for (const key of ['booking', 'bookings', 'applications', 'my-requests', 'request', 'trust', 'my-credentials', 'identity-checks']) {
          qc.invalidateQueries({ queryKey: [key] })
        }
      })
      .subscribe()
    return () => {
      void supabase.removeChannel(channel)
    }
  }, [userId, qc])
}
