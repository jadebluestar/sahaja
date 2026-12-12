import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, CheckCheck, Trash2 } from 'lucide-react'
import { useSessionUser } from '../../auth/AuthProvider'
import { deleteNotification, fetchNotifications, markRead } from '../../api/notifications'
import { PageHeader } from '../../components/ui/PageHeader'
import { Button } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { Spinner } from '../../components/ui/Spinner'
import { Alert } from '../../components/ui/Alert'
import { relativeTime } from '../../lib/format'
import type { Notification } from '../../lib/types'

export function Notifications() {
  const { user } = useSessionUser()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const q = useQuery({ queryKey: ['notifications', user.id], queryFn: () => fetchNotifications(user.id) })
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['notifications', user.id] })
    qc.invalidateQueries({ queryKey: ['unread', user.id] })
  }
  const readAll = useMutation({ mutationFn: (ids: string[]) => markRead(ids), onSuccess: refresh })
  const remove = useMutation({ mutationFn: deleteNotification, onSuccess: refresh })

  const items = q.data ?? []
  const unread = items.filter((n) => !n.read_at)
  const anySent = items.some((n) => n.email_status === 'sent')

  const open = async (n: Notification) => {
    if (!n.read_at) await markRead([n.id]).then(refresh).catch(() => undefined)
    if (n.link) navigate(n.link)
  }

  return (
    <div>
      <PageHeader
        title="Notifications"
        description="Updates about your requests, applications, bookings and verification."
        actions={unread.length > 0 && (
          <Button variant="secondary" icon={<CheckCheck className="size-4" />} loading={readAll.isPending} onClick={() => readAll.mutate(unread.map((n) => n.id))}>
            Mark all as read
          </Button>
        )}
      />
      {items.length > 0 && !anySent && (
        <Alert tone="info" className="mb-4">
          Email notifications are not being delivered in this environment. All updates appear here, and update live while this page is open.
        </Alert>
      )}
      {q.isLoading && <Spinner />}
      {q.isSuccess && !items.length && (
        <EmptyState icon={Bell} title="No notifications yet" body="When someone applies to your request, selects you, or a booking changes, you'll see it here." />
      )}
      <ul className="card divide-y divide-line">
        {items.map((n) => (
          <li key={n.id} className={`flex items-start gap-3 px-4 py-3 ${n.read_at ? '' : 'bg-blush-50/60'}`}>
            <span className={`mt-2 size-2 shrink-0 rounded-full ${n.read_at ? 'bg-transparent' : 'bg-rose-600'}`} aria-hidden />
            <button onClick={() => open(n)} className="min-w-0 flex-1 text-left">
              <p className="font-semibold">{n.title}{!n.read_at && <span className="sr-only"> (unread)</span>}</p>
              {n.body && <p className="text-sm text-ink-soft">{n.body}</p>}
              <p className="mt-0.5 text-xs text-muted">{relativeTime(n.created_at)}</p>
            </button>
            <button onClick={() => remove.mutate(n.id)} className="rounded p-1.5 text-muted hover:bg-canvas hover:text-ink" aria-label="Delete notification">
              <Trash2 className="size-4" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
