import { useQuery } from '@tanstack/react-query'
import { History } from 'lucide-react'
import { useSessionUser } from '../../auth/AuthProvider'
import { fetchMyBookings } from '../../api/bookings'
import { fetchReviewsFor } from '../../api/profiles'
import { PageHeader } from '../../components/ui/PageHeader'
import { EmptyState } from '../../components/ui/EmptyState'
import { Spinner } from '../../components/ui/Spinner'
import { StarRating } from '../../components/ui/StarRating'
import { TrustPanel } from '../../components/domain/TrustBadges'
import { LinkButton } from '../../components/ui/Button'
import { calendarDate, dateTime, money } from '../../lib/format'
import { Link } from 'react-router-dom'

export function WorkHistory() {
  const { user } = useSessionUser()
  const bookings = useQuery({ queryKey: ['bookings', 'provider', user.id], queryFn: () => fetchMyBookings(user.id, 'provider') })
  const reviews = useQuery({ queryKey: ['reviews-for', user.id], queryFn: () => fetchReviewsFor(user.id) })
  const completed = (bookings.data ?? []).filter((b) => b.status === 'completed')
  const reviewByBooking = new Map((reviews.data ?? []).filter((r) => r.reviewer_role === 'customer').map((r) => [r.booking_id, r]))
  const earnings = completed.reduce((s, b) => s + b.agreed_price, 0)

  return (
    <div>
      <PageHeader title="Work history" description="Bookings where the customer confirmed the work was completed." />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div>
          {bookings.isLoading ? <Spinner /> : completed.length ? (
            <>
              <p className="mb-3 text-sm text-muted">{completed.length} completed · {money(earnings)} in agreed prices (paid directly, not tracked by Sahaja)</p>
              <ul className="card divide-y divide-line">
                {completed.map((b) => {
                  const rv = reviewByBooking.get(b.id)
                  return (
                    <li key={b.id} className="px-4 py-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <Link to={`/app/bookings/${b.id}`} className="font-semibold hover:underline">{b.request?.title}</Link>
                          <p className="text-sm text-muted">{b.request?.category?.name} · {b.customer?.full_name} · {calendarDate(b.request?.preferred_date)}</p>
                          <p className="text-xs text-muted">Completed {dateTime(b.completed_at)}</p>
                        </div>
                        <p className="shrink-0 font-semibold">{money(b.agreed_price)}</p>
                      </div>
                      {rv ? (
                        <div className="mt-2"><StarRating value={rv.rating} size={14} />{rv.comment && <p className="text-sm text-ink-soft">“{rv.comment}”</p>}</div>
                      ) : <p className="mt-1 text-xs text-muted">No review from the customer yet.</p>}
                    </li>
                  )
                })}
              </ul>
            </>
          ) : (
            <EmptyState icon={History} title="No completed work yet" body="Completed bookings and reviews build your work history." action={<LinkButton to="/app/provider/requests" size="sm">Find work</LinkButton>} />
          )}
        </div>
        <aside><TrustPanel userId={user.id} /></aside>
      </div>
    </div>
  )
}
