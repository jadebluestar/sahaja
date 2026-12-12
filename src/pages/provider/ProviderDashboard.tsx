import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, BriefcaseBusiness, CalendarCheck, CheckCircle2, Circle, ClipboardList, Search, UserRound } from 'lucide-react'
import { useSessionUser } from '../../auth/AuthProvider'
import { useMyProvider, useOpenRequests } from '../../hooks/useProvider'
import { fetchMyApplications } from '../../api/applications'
import { fetchMyBookings } from '../../api/bookings'
import { fetchMyCredentials } from '../../api/credentials'
import { Section } from '../../components/ui/PageHeader'
import { LinkButton } from '../../components/ui/Button'
import { Badge, StatusBadge } from '../../components/ui/Badge'
import { EmptyState } from '../../components/ui/EmptyState'
import { Spinner } from '../../components/ui/Spinner'
import { RequestCard } from '../../components/domain/RequestCard'
import { TrustPanel } from '../../components/domain/TrustBadges'
import { BookingRow } from '../customer/CustomerBookings'
import { APPLICATION_STATUS, REVIEW_STATUS } from '../../lib/status'
import { clockTime, DAYS, money } from '../../lib/format'

export function ProviderDashboard() {
  const { user, profile } = useSessionUser()
  const { profile: pp, services, categoryIds } = useMyProvider(user.id)
  const creds = useQuery({ queryKey: ['my-credentials', user.id], queryFn: () => fetchMyCredentials(user.id) })
  const apps = useQuery({ queryKey: ['applications', 'mine', user.id], queryFn: () => fetchMyApplications(user.id) })
  const bookings = useQuery({ queryKey: ['bookings', 'provider', user.id], queryFn: () => fetchMyBookings(user.id, 'provider') })
  const nearby = useOpenRequests(user.id, { categoryIds }, profile.area, pp.data?.service_radius_km ?? null)

  if (pp.isLoading || services.isLoading) return <Spinner />

  if (!pp.data) {
    return (
      <div className="max-w-2xl">
        <h1 className="text-3xl font-bold">Offer your skills on Sahaja</h1>
        <p className="mt-2 text-muted">Set up a provider profile to discover nearby requests and apply. It takes a few minutes.</p>
        <ol className="mt-6 flex flex-col gap-3">
          {['Create your provider profile and availability', 'Add the services and skills you offer', 'Upload credentials for services that need them'].map((s, i) => (
            <li key={s} className="card flex items-center gap-3 p-4"><span className="grid size-7 place-items-center rounded-full bg-blush-100 text-sm font-bold text-rose-800">{i + 1}</span>{s}</li>
          ))}
        </ol>
        <LinkButton to="/app/provider/profile" size="lg" className="mt-6">Create provider profile</LinkButton>
      </div>
    )
  }

  const needsCredential = (services.data ?? []).filter((s) => s.category?.requires_credential)
  const approvedCats = new Set((creds.data ?? []).filter((c) => c.status === 'approved').map((c) => c.category_id))
  const checklist = [
    { done: true, label: 'Provider profile created', to: '/app/provider/profile' },
    { done: !!profile.area, label: 'Area set', to: '/app/settings' },
    { done: (services.data ?? []).length > 0, label: 'At least one service added', to: '/app/provider/services' },
    { done: !!profile.avatar_path, label: 'Profile photo added', to: '/app/settings' },
    { done: needsCredential.every((s) => approvedCats.has(s.category_id)), label: needsCredential.length ? 'Credentials approved for regulated services' : 'No regulated services need credentials', to: '/app/provider/credentials' },
    { done: (pp.data.available_days ?? []).length > 0, label: 'Availability set', to: '/app/provider/profile' },
  ]
  const doneCount = checklist.filter((c) => c.done).length
  const pendingApps = (apps.data ?? []).filter((a) => a.status === 'pending')
  const active = (bookings.data ?? []).filter((b) => ['confirmed', 'in_progress', 'completion_pending', 'disputed'].includes(b.status))
  const completed = (bookings.data ?? []).filter((b) => b.status === 'completed')
  const credCounts = (creds.data ?? []).reduce<Record<string, number>>((acc, c) => ({ ...acc, [c.status]: (acc[c.status] ?? 0) + 1 }), {})

  return (
    <div>
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-teal-700">Provider console</p>
          <h1 className="mt-1 text-3xl font-bold">Your work on Sahaja</h1>
          <p className="text-muted">{pp.data.headline}</p>
        </div>
        <LinkButton to="/app/provider/requests" icon={<Search className="size-4" />}>Find work</LinkButton>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <div>
          <Section title="Active bookings" action={<Link to="/app/provider/bookings" className="link text-sm">All jobs</Link>}>
            {active.length ? (
              <ul className="card divide-y divide-line">{active.map((b) => <BookingRow key={b.id} b={b} as="provider" />)}</ul>
            ) : (
              <EmptyState icon={CalendarCheck} title="No active jobs" body="When a customer selects your application, the job appears here." />
            )}
          </Section>

          <Section
            title="Nearby requests for your services"
            description={profile.area ? `Open requests in your categories within about ${pp.data.service_radius_km} km of ${profile.area}.` : 'Set your area to see distances.'}
            action={<Link to="/app/provider/requests" className="link text-sm">Browse all</Link>}
          >
            {!categoryIds.length ? (
              <EmptyState icon={BriefcaseBusiness} title="Add a service first" body="Requests are matched to the services you offer." action={<LinkButton to="/app/provider/services" size="sm">Add services</LinkButton>} />
            ) : nearby.isLoading ? <Spinner /> : nearby.list.length ? (
              <div className="grid gap-3 md:grid-cols-2">
                {nearby.list.slice(0, 4).map((r) => <RequestCard key={r.id} r={r} to={`/app/provider/requests/${r.id}`} distanceKm={r.distanceKm} showStatus={false} />)}
              </div>
            ) : (
              <EmptyState icon={Search} title="No matching requests right now" body="Try widening your service radius, or browse all open requests." />
            )}
          </Section>

          <Section title="Applications submitted" action={<Link to="/app/provider/applications" className="link text-sm">All applications</Link>}>
            {pendingApps.length ? (
              <ul className="card divide-y divide-line">
                {pendingApps.slice(0, 5).map((a) => (
                  <li key={a.id}>
                    <Link to={`/app/provider/requests/${a.request_id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-canvas">
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{a.request?.title}</p>
                        <p className="text-sm text-muted">You proposed {money(a.proposed_price)}</p>
                      </div>
                      <StatusBadge map={APPLICATION_STATUS} status={a.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={ClipboardList} title="No pending applications" />
            )}
          </Section>

          <Section title="Completed work" action={<Link to="/app/provider/history" className="link text-sm">Work history</Link>}>
            <div className="card flex items-center justify-between p-4">
              <p><strong className="text-2xl">{completed.length}</strong> <span className="text-muted">completed booking{completed.length === 1 ? '' : 's'}</span></p>
              <Link to="/app/reviews" className="link text-sm">See reviews</Link>
            </div>
          </Section>
        </div>

        <aside className="flex flex-col gap-4">
          <div className="card p-5">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">Profile completion</h3>
              <span className="text-sm text-muted">{doneCount}/{checklist.length}</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-canvas"><div className="h-full bg-rose-600" style={{ width: `${(doneCount / checklist.length) * 100}%` }} /></div>
            <ul className="mt-4 flex flex-col gap-2 text-sm">
              {checklist.map((c) => (
                <li key={c.label}>
                  <Link to={c.to} className="flex items-start gap-2 hover:underline">
                    {c.done ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-ok-700" /> : <Circle className="mt-0.5 size-4 shrink-0 text-line-strong" />}
                    <span className={c.done ? 'text-ink-soft' : 'font-semibold'}>{c.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <TrustPanel userId={user.id} title="Your verification status" />

          <div className="card p-5">
            <div className="flex items-center justify-between"><h3 className="font-semibold">Skills offered</h3><Link to="/app/provider/services" className="link text-sm">Edit</Link></div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {(services.data ?? []).map((s) => <Badge key={s.id} tone="blush">{s.category?.name}</Badge>)}
              {!services.data?.length && <p className="text-sm text-muted">No services yet.</p>}
            </div>
          </div>

          <div className="card p-5">
            <div className="flex items-center justify-between"><h3 className="font-semibold">Certificates</h3><Link to="/app/provider/credentials" className="link text-sm">Manage</Link></div>
            <div className="mt-3 flex flex-wrap gap-2">
              {Object.entries(credCounts).map(([s, n]) => <span key={s} className="inline-flex items-center gap-1 text-sm"><StatusBadge map={REVIEW_STATUS} status={s} /> {n}</span>)}
              {!creds.data?.length && <p className="text-sm text-muted">No credentials uploaded.</p>}
            </div>
          </div>

          <div className="card p-5">
            <div className="flex items-center justify-between"><h3 className="font-semibold">Availability</h3><Link to="/app/provider/profile" className="link text-sm">Edit</Link></div>
            {pp.data.is_accepting_work ? (
              <>
                <div className="mt-3 flex flex-wrap gap-1">{DAYS.map((d) => <Badge key={d.key} tone={pp.data!.available_days.includes(d.key) ? 'ok' : 'neutral'}>{d.label}</Badge>)}</div>
                {pp.data.available_from && pp.data.available_until && <p className="mt-2 text-sm text-muted">{clockTime(pp.data.available_from)} – {clockTime(pp.data.available_until)}</p>}
                <p className="mt-1 text-sm text-muted">Radius: {pp.data.service_radius_km} km</p>
              </>
            ) : <p className="mt-2 text-sm text-warn-700">You are not accepting new work.</p>}
          </div>
          <Link to={`/app/providers/${user.id}`} className="link inline-flex items-center gap-1 text-sm"><UserRound className="size-4" /> See your public profile <ArrowRight className="size-4" /></Link>
        </aside>
      </div>
    </div>
  )
}
