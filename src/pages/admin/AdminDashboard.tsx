import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight } from 'lucide-react'
import { fetchAudit, fetchOverview } from '../../api/admin'
import { PageHeader, Section } from '../../components/ui/PageHeader'
import { Spinner } from '../../components/ui/Spinner'
import { Alert } from '../../components/ui/Alert'
import { BOOKING_STATUS } from '../../lib/status'
import { relativeTime } from '../../lib/format'
import { errorMessage } from '../../lib/errors'

function Stat({ label, value, to, attention }: { label: string; value: number; to?: string; attention?: boolean }) {
  const body = (
    <div className={`card h-full p-4 ${to ? 'hover:border-line-strong' : ''}`}>
      <p className="text-sm text-muted">{label}</p>
      <p className={`mt-1 text-3xl font-bold ${attention && value > 0 ? 'text-rose-700' : ''}`}>{value}</p>
      {to && <p className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-rose-700">Open <ArrowRight className="size-3.5" /></p>}
    </div>
  )
  return to ? <Link to={to}>{body}</Link> : body
}

export function AdminDashboard() {
  const o = useQuery({ queryKey: ['admin', 'overview'], queryFn: fetchOverview })
  const audit = useQuery({ queryKey: ['admin', 'audit'], queryFn: fetchAudit })
  if (o.isLoading) return <Spinner />
  if (o.isError) return <Alert tone="bad">{errorMessage(o.error)}</Alert>
  const d = o.data!
  return (
    <div>
      <PageHeader title="Admin overview" description="Live counts from the database. Demo accounts and demo content are included and labelled." />
      <Section title="Needs attention">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Identity checks pending" value={d.identity_pending} to="/admin/verifications" attention />
          <Stat label="Credentials pending" value={d.credentials_pending} to="/admin/credentials" attention />
          <Stat label="Open reports" value={d.reports_open} to="/admin/reports" attention />
          <Stat label="Disputed bookings" value={d.bookings.disputed ?? 0} to="/admin/bookings" attention />
        </div>
      </Section>
      <Section title="Platform">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Registered users" value={d.users_total} to="/admin/users" />
          <Stat label="Provider profiles" value={d.providers_total} />
          <Stat label="Customers who posted requests" value={d.customers_with_requests} />
          <Stat label="Suspended accounts" value={d.users_suspended} />
          <Stat label="Open requests" value={d.requests_open} to="/admin/requests" />
        </div>
      </Section>
      <Section title="Bookings by status">
        <div className="card divide-y divide-line">
          {Object.entries(BOOKING_STATUS).map(([k, v]) => (
            <div key={k} className="flex items-center justify-between px-4 py-2.5 text-sm">
              <span>{v.label}</span><span className="font-semibold">{d.bookings[k] ?? 0}</span>
            </div>
          ))}
        </div>
      </Section>
      <Section title="Recent administrative actions" action={<Link to="/admin/audit" className="link text-sm">Audit log</Link>}>
        {audit.data?.length ? (
          <ul className="card divide-y divide-line">
            {audit.data.slice(0, 6).map((e) => (
              <li key={e.id} className="flex justify-between gap-3 px-4 py-2.5 text-sm">
                <span><strong>{e.actor?.full_name ?? 'System'}</strong> · {e.action}</span>
                <span className="shrink-0 text-muted">{relativeTime(e.created_at)}</span>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted">No actions recorded yet.</p>}
      </Section>
    </div>
  )
}
