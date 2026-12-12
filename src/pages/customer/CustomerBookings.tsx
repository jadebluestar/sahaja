import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { CalendarCheck, ChevronRight } from 'lucide-react'
import { useSessionUser } from '../../auth/AuthProvider'
import { fetchMyBookings, type BookingWithRelations } from '../../api/bookings'
import { PageHeader } from '../../components/ui/PageHeader'
import { Segmented } from '../../components/ui/Segmented'
import { Avatar } from '../../components/ui/Avatar'
import { DemoBadge, StatusBadge } from '../../components/ui/Badge'
import { EmptyState } from '../../components/ui/EmptyState'
import { Spinner } from '../../components/ui/Spinner'
import { BOOKING_STATUS } from '../../lib/status'
import { calendarDate, clockTime, money } from '../../lib/format'

export function BookingRow({ b, as }: { b: BookingWithRelations; as: 'customer' | 'provider' }) {
  const other = as === 'customer' ? b.provider : b.customer
  return (
    <li>
      <Link to={`/app/bookings/${b.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-canvas">
        <Avatar name={other?.full_name} path={other?.avatar_path} size={40} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{b.request?.title}</p>
          <p className="truncate text-sm text-muted">
            {other?.full_name} · {calendarDate(b.request?.preferred_date)}, {clockTime(b.request?.start_time)} · {money(b.agreed_price)}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <StatusBadge map={BOOKING_STATUS} status={b.status} />
          {b.is_demo && <DemoBadge />}
        </div>
        <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
      </Link>
    </li>
  )
}

type Tab = 'active' | 'completed' | 'cancelled'
const groups: Record<Tab, string[]> = {
  active: ['confirmed', 'in_progress', 'completion_pending', 'disputed'],
  completed: ['completed'],
  cancelled: ['cancelled'],
}

export function BookingsList({ as }: { as: 'customer' | 'provider' }) {
  const { user } = useSessionUser()
  const [tab, setTab] = useState<Tab>('active')
  const q = useQuery({ queryKey: ['bookings', as, user.id], queryFn: () => fetchMyBookings(user.id, as) })
  const all = q.data ?? []
  const list = all.filter((b) => groups[tab].includes(b.status))
  return (
    <div>
      <PageHeader
        title={as === 'customer' ? 'My bookings' : 'My jobs'}
        description={as === 'customer' ? 'Providers you have selected for your requests.' : 'Requests where a customer selected you.'}
      />
      <Segmented
        label="Booking status"
        value={tab}
        onChange={setTab}
        options={(['active', 'completed', 'cancelled'] as Tab[]).map((t) => ({
          value: t, label: t[0].toUpperCase() + t.slice(1), count: all.filter((b) => groups[t].includes(b.status)).length,
        }))}
      />
      {q.isLoading ? <Spinner /> : list.length ? (
        <ul className="card divide-y divide-line">{list.map((b) => <BookingRow key={b.id} b={b} as={as} />)}</ul>
      ) : (
        <EmptyState
          icon={CalendarCheck}
          title={`No ${tab} bookings`}
          body={as === 'customer' ? 'Bookings are created when you select an applicant for one of your requests.' : 'When a customer selects your application, the job appears here.'}
        />
      )}
    </div>
  )
}

export function CustomerBookings() {
  return <BookingsList as="customer" />
}
