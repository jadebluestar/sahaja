import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { MessageSquareText, Star } from 'lucide-react'
import { useSessionUser } from '../../auth/AuthProvider'
import { fetchReviewsBy, fetchReviewsFor } from '../../api/profiles'
import { supabase } from '../../lib/supabase'
import { PageHeader, Section } from '../../components/ui/PageHeader'
import { EmptyState } from '../../components/ui/EmptyState'
import { StarRating } from '../../components/ui/StarRating'
import { Badge, DemoBadge } from '../../components/ui/Badge'
import { dateTime } from '../../lib/format'

async function fetchAwaitingReview(userId: string) {
  const { data: bookings, error } = await supabase
    .from('bookings')
    .select('id, customer_id, provider_id, completed_at, request:service_requests(title), reviews(reviewer_id)')
    .eq('status', 'completed')
    .or(`customer_id.eq.${userId},provider_id.eq.${userId}`)
    .order('completed_at', { ascending: false })
  if (error) throw error
  return bookings.filter((b) => !b.reviews.some((r) => r.reviewer_id === userId))
}

export function Reviews() {
  const { user } = useSessionUser()
  const received = useQuery({ queryKey: ['reviews-for', user.id], queryFn: () => fetchReviewsFor(user.id) })
  const given = useQuery({ queryKey: ['reviews-by', user.id], queryFn: () => fetchReviewsBy(user.id) })
  const awaiting = useQuery({ queryKey: ['awaiting-review', user.id], queryFn: () => fetchAwaitingReview(user.id) })

  return (
    <div>
      <PageHeader title="Reviews" description="Reviews can only be written by the other person in a completed booking, once, and cannot be edited." />
      {!!awaiting.data?.length && (
        <Section title="Waiting for your review">
          <ul className="card divide-y divide-line">
            {awaiting.data.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div>
                  <p className="font-semibold">{b.request?.title}</p>
                  <p className="text-sm text-muted">Completed {dateTime(b.completed_at)} · you were the {b.customer_id === user.id ? 'customer' : 'provider'}</p>
                </div>
                <Link to={`/app/bookings/${b.id}#review`} className="link shrink-0 text-sm">Write review</Link>
              </li>
            ))}
          </ul>
        </Section>
      )}
      <Section title="Reviews you received">
        {received.data && !received.data.length ? (
          <EmptyState icon={Star} title="No reviews yet" body="After a completed booking, the other person can leave a review here." />
        ) : (
          <ul className="flex flex-col gap-3">
            {received.data?.map((r) => (
              <li key={r.id} className="card p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <StarRating value={r.rating} size={16} />
                  <Badge>{r.reviewer_role === 'customer' ? 'As a provider' : 'As a customer'}</Badge>
                  {r.reviewer?.is_demo && <DemoBadge />}
                </div>
                {r.comment && <p className="mt-2 text-ink-soft">{r.comment}</p>}
                <p className="mt-2 text-xs text-muted">{r.reviewer?.full_name} · {dateTime(r.created_at)}</p>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section title="Reviews you wrote">
        {given.data && !given.data.length ? (
          <EmptyState icon={MessageSquareText} title="You haven't written any reviews" />
        ) : (
          <ul className="flex flex-col gap-3">
            {given.data?.map((r) => (
              <li key={r.id} className="card p-4">
                <StarRating value={r.rating} size={16} />
                {r.comment && <p className="mt-2 text-ink-soft">{r.comment}</p>}
                <p className="mt-2 text-xs text-muted">For {r.reviewee?.full_name} · {dateTime(r.created_at)}</p>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  )
}
