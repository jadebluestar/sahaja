import { supabase } from '../lib/supabase'
import { env } from '../lib/env'

export async function fetchNotifications(userId: string) {
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(100)
  if (error) throw error
  return data
}

export async function fetchUnreadCount(userId: string): Promise<number> {
  const { count, error } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .is('read_at', null)
  if (error) throw error
  return count ?? 0
}

export async function markRead(ids: string[]) {
  if (!ids.length) return
  const { error } = await supabase.from('notifications').update({ read_at: new Date().toISOString() }).in('id', ids)
  if (error) throw error
}

export async function deleteNotification(id: string) {
  const { error } = await supabase.from('notifications').delete().eq('id', id)
  if (error) throw error
}

/**
 * Asks the server-side email function to deliver pending notification emails.
 * Fire-and-forget: core actions never wait for or fail because of email.
 */
export function kickEmailDispatch() {
  if (!env.emailDispatchEnabled) return
  void supabase.functions.invoke('send-notification-emails', { body: {} }).catch(() => undefined)
}
