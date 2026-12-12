import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ClipboardList } from 'lucide-react'
import { useSessionUser } from '../../auth/AuthProvider'
import { fetchMyApplications } from '../../api/applications'
import { PageHeader } from '../../components/ui/PageHeader'
import { Segmented } from '../../components/ui/Segmented'
import { DemoBadge, StatusBadge } from '../../components/ui/Badge'
import { EmptyState } from '../../components/ui/EmptyState'
import { Spinner } from '../../components/ui/Spinner'
import { LinkButton } from '../../components/ui/Button'
import { APPLICATION_STATUS } from '../../lib/status'
import { calendarDate, money, relativeTime } from '../../lib/format'

type Tab = 'pending' | 'accepted' | 'closed'
const reasonText: Record<string, string> = {
  another_selected: 'The customer chose another provider.',
  request_cancelled: 'The customer cancelled the request.',
  booking_cancelled: 'The booking was cancelled.',
}

export function MyApplications() {
  const { user } = useSessionUser()
  const [tab, setTab] = useState<Tab>('pending')
  const q = useQuery({ queryKey: ['applications', 'mine', user.id], queryFn: () => fetchMyApplications(user.id) })
  const all = q.data ?? []
  const match = (s: string) => (tab === 'pending' ? s === 'pending' : tab === 'accepted' ? s === 'accepted' : ['rejected', 'withdrawn'].includes(s))
  const list = all.filter((a) => match(a.status))
  return (
    <div>
      <PageHeader title="My applications" description="Requests you've applied to. You can withdraw a pending application from the request page." />
      <Segmented label="Application status" value={tab} onChange={setTab} options={[
        { value: 'pending', label: 'Pending', count: all.filter((a) => a.status === 'pending').length },
        { value: 'accepted', label: 'Selected', count: all.filter((a) => a.status === 'accepted').length },
        { value: 'closed', label: 'Closed', count: all.filter((a) => ['rejected', 'withdrawn'].includes(a.status)).length },
      ]} />
      {q.isLoading ? <Spinner /> : list.length ? (
        <ul className="card divide-y divide-line">
          {list.map((a) => {
            const booking = a.booking && a.booking.status !== 'cancelled' ? a.booking : null
            return (
              <li key={a.id}>
                <Link to={booking ? `/app/bookings/${booking.id}` : `/app/provider/requests/${a.request_id}`} className="flex items-start justify-between gap-3 px-4 py-3 hover:bg-canvas">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-rose-700">{a.request?.category?.name}</p>
                    <p className="truncate font-semibold">{a.request?.title}</p>
                    <p className="text-sm text-muted">{a.request?.area} · {calendarDate(a.request?.preferred_date)} · you proposed {money(a.proposed_price)} · applied {relativeTime(a.created_at)}</p>
                    {a.status_reason && <p className="text-sm text-muted">{reasonText[a.status_reason]}</p>}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <StatusBadge map={APPLICATION_STATUS} status={a.status} />
                    {a.request?.is_demo && <DemoBadge />}
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      ) : (
        <EmptyState icon={ClipboardList} title="No applications here" action={<LinkButton to="/app/provider/requests" size="sm">Find work</LinkButton>} />
      )}
    </div>
  )
}
