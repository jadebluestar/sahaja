import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarCheck } from 'lucide-react'
import { fetchAllBookings, resolveBooking } from '../../api/admin'
import { PageHeader } from '../../components/ui/PageHeader'
import { Segmented } from '../../components/ui/Segmented'
import { Button } from '../../components/ui/Button'
import { DemoBadge, StatusBadge } from '../../components/ui/Badge'
import { EmptyState } from '../../components/ui/EmptyState'
import { Spinner } from '../../components/ui/Spinner'
import { ReasonDialog } from '../../components/domain/ReasonDialog'
import { useToast } from '../../components/ui/Toast'
import { BOOKING_STATUS } from '../../lib/status'
import { dateTime, money } from '../../lib/format'

export function BookingOverview() {
  const [params] = useSearchParams()
  const focus = params.get('focus')
  const [status, setStatus] = useState(focus ? 'all' : 'all')
  const [resolving, setResolving] = useState<{ id: string; outcome: 'completed' | 'cancelled' } | null>(null)
  const qc = useQueryClient()
  const toast = useToast()
  const q = useQuery({ queryKey: ['admin', 'bookings', status], queryFn: () => fetchAllBookings(status) })
  return (
    <div>
      <PageHeader title="Bookings" description="All bookings on the platform. Disputed bookings can be resolved here." />
      <Segmented label="Status" value={status} onChange={setStatus} options={[{ value: 'all', label: 'All' }, ...Object.entries(BOOKING_STATUS).map(([k, v]) => ({ value: k, label: v.label }))]} />
      {q.isLoading ? <Spinner /> : q.data?.length ? (
        <ul className="card divide-y divide-line">
          {q.data.map((b) => (
            <li key={b.id} className={`px-4 py-3 ${focus === b.id ? 'bg-blush-50' : ''}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold">{b.request?.title} {b.is_demo && <DemoBadge />}</p>
                  <p className="text-sm text-muted">{b.customer?.full_name} → {b.provider?.full_name} · {b.request?.area} · {money(b.agreed_price)}</p>
                  <p className="text-xs text-muted">Created {dateTime(b.created_at)}{b.cancellation_reason ? ` · ${b.cancellation_reason}` : ''}</p>
                </div>
                <StatusBadge map={BOOKING_STATUS} status={b.status} />
              </div>
              {b.status === 'disputed' && (
                <div className="mt-2 flex gap-2">
                  <Button size="sm" variant="secondary" onClick={() => setResolving({ id: b.id, outcome: 'completed' })}>Resolve as completed</Button>
                  <Button size="sm" variant="danger" onClick={() => setResolving({ id: b.id, outcome: 'cancelled' })}>Resolve as cancelled</Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : <EmptyState icon={CalendarCheck} title="No bookings" />}
      <ReasonDialog
        open={!!resolving}
        onClose={() => setResolving(null)}
        title={`Resolve as ${resolving?.outcome}`}
        label="Decision notes"
        description="Both parties are notified. Your notes are stored in the audit log."
        confirmLabel="Record decision"
        danger={resolving?.outcome === 'cancelled'}
        onConfirm={async (notes) => { await resolveBooking(resolving!.id, resolving!.outcome, notes); qc.invalidateQueries({ queryKey: ['admin'] }); toast.success('Booking resolved.') }}
      />
    </div>
  )
}
