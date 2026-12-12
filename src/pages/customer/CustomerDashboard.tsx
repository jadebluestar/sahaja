import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, CalendarCheck, ClipboardList, MapPin, Plus, Search, Users } from 'lucide-react'
import { useSessionUser } from '../../auth/AuthProvider'
import { fetchMyRequests } from '../../api/requests'
import { fetchMyBookings } from '../../api/bookings'
import { searchProviders } from '../../api/providers'
import { useCategories } from '../../hooks/useReference'
import { Section } from '../../components/ui/PageHeader'
import { LinkButton } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { RequestCard } from '../../components/domain/RequestCard'
import { CategoryIcon } from '../../components/domain/CategoryIcon'
import { ProviderRow } from './FindProviders'
import { BookingRow } from './CustomerBookings'
import { TrustPanel } from '../../components/domain/TrustBadges'
import { Spinner } from '../../components/ui/Spinner'

export function CustomerDashboard() {
  const { user, profile } = useSessionUser()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const { groups } = useCategories()
  const requests = useQuery({ queryKey: ['my-requests', user.id], queryFn: () => fetchMyRequests(user.id) })
  const bookings = useQuery({ queryKey: ['bookings', 'customer', user.id], queryFn: () => fetchMyBookings(user.id, 'customer') })
  const nearby = useQuery({
    queryKey: ['providers', 'nearby', profile.area],
    queryFn: () => searchProviders({ area: profile.area, availableOnly: true, maxKm: 5 }),
  })

  const active = (bookings.data ?? []).filter((b) => ['confirmed', 'in_progress', 'completion_pending', 'disputed'].includes(b.status))
  const completed = (bookings.data ?? []).filter((b) => b.status === 'completed')
  const recent = (requests.data ?? []).filter((r) => !['completed', 'cancelled'].includes(r.status)).slice(0, 4)
  const firstName = profile.full_name.split(' ')[0] || 'there'

  return (
    <div>
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="flex items-center gap-1.5 text-sm font-semibold text-rose-700"><MapPin className="size-4" /> {profile.area ?? 'Set your area'}, Belagavi</p>
          <h1 className="mt-1 text-3xl font-bold">Namaste, {firstName}</h1>
          <p className="text-muted">What do you need help with today?</p>
        </div>
        <LinkButton to="/app/customer/requests/new" icon={<Plus className="size-4" />}>Post a request</LinkButton>
      </div>

      <form
        role="search"
        className="mb-8 flex gap-2"
        onSubmit={(e) => { e.preventDefault(); navigate(`/app/customer/providers?q=${encodeURIComponent(q.trim())}`) }}
      >
        <label htmlFor="dash-search" className="sr-only">Search for a service or skill</label>
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden />
          <input id="dash-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search providers by skill, e.g. plumbing, English, cleaning" className="input h-12 pl-10" />
        </div>
        <button type="submit" className="h-12 rounded-md bg-ink px-5 font-semibold text-white hover:bg-ink-soft">Search</button>
      </form>

      <Section title="Browse by category">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {groups.map(({ group }) => (
            <Link key={group.id} to={`/app/customer/providers?category=${group.id}`} className="card flex flex-col items-start gap-2 p-4 hover:border-rose-600">
              <span className="grid size-9 place-items-center rounded-md bg-blush-50 text-rose-700"><CategoryIcon name={group.icon} /></span>
              <span className="text-sm font-semibold leading-tight">{group.name}</span>
            </Link>
          ))}
        </div>
      </Section>

      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <div>
          <Section title="Active bookings" action={<Link to="/app/customer/bookings" className="link text-sm">All bookings</Link>}>
            {bookings.isLoading ? <Spinner /> : active.length ? (
              <ul className="card divide-y divide-line">{active.map((b) => <BookingRow key={b.id} b={b} as="customer" />)}</ul>
            ) : (
              <EmptyState icon={CalendarCheck} title="No active bookings" body="When you select an applicant for a request, the booking appears here." />
            )}
          </Section>

          <Section title="Your recent requests" action={<Link to="/app/customer/requests" className="link text-sm">All requests</Link>}>
            {requests.isLoading ? <Spinner /> : recent.length ? (
              <div className="grid gap-3 md:grid-cols-2">
                {recent.map((r) => (
                  <RequestCard
                    key={r.id}
                    r={r}
                    to={`/app/customer/requests/${r.id}`}
                    footer={r.status === 'open' && (
                      <Link to={`/app/customer/requests/${r.id}/applicants`} className="link inline-flex items-center gap-1 text-sm">
                        {r.applications.filter((a) => a.status === 'pending').length} applicant(s) — compare <ArrowRight className="size-4" />
                      </Link>
                    )}
                  />
                ))}
              </div>
            ) : (
              <EmptyState icon={ClipboardList} title="No open requests" body="Describe what you need, and nearby providers can apply." action={<LinkButton to="/app/customer/requests/new" size="sm">Post a request</LinkButton>} />
            )}
          </Section>

          <Section title="Available providers near you" description="Providers within about 5 km of your area who are accepting work. Sorted by approximate distance." action={<Link to="/app/customer/providers" className="link text-sm">Search all</Link>}>
            {nearby.isLoading ? <Spinner /> : nearby.data?.length ? (
              <ul className="card divide-y divide-line">{nearby.data.slice(0, 5).map((p) => <ProviderRow key={p.user_id} p={p} />)}</ul>
            ) : (
              <EmptyState icon={Users} title="No providers nearby yet" body="Try searching all of Belagavi, or post a request so providers can find you." />
            )}
          </Section>

          {completed.length > 0 && (
            <Section title="Completed bookings">
              <ul className="card divide-y divide-line">{completed.slice(0, 5).map((b) => <BookingRow key={b.id} b={b} as="customer" />)}</ul>
            </Section>
          )}
        </div>
        <aside>
          <TrustPanel userId={user.id} forProvider={false} title="Your verification status" />
          <Link to="/app/settings" className="link mt-3 inline-block text-sm">Manage profile and contact verification</Link>
        </aside>
      </div>
    </div>
  )
}
