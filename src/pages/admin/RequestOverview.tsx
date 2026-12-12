import { useQuery } from '@tanstack/react-query'
import { ClipboardList } from 'lucide-react'
import { fetchActiveRequests } from '../../api/admin'
import { PageHeader } from '../../components/ui/PageHeader'
import { DemoBadge, StatusBadge } from '../../components/ui/Badge'
import { EmptyState } from '../../components/ui/EmptyState'
import { Spinner } from '../../components/ui/Spinner'
import { REQUEST_STATUS } from '../../lib/status'
import { calendarDate, dateTime } from '../../lib/format'

export function RequestOverview() {
  const q = useQuery({ queryKey: ['admin', 'requests'], queryFn: fetchActiveRequests })
  return (
    <div>
      <PageHeader title="Active service requests" description="Open, assigned and in-progress requests (most recent 50)." />
      {q.isLoading ? <Spinner /> : q.data?.length ? (
        <ul className="card divide-y divide-line">
          {q.data.map((r) => (
            <li key={r.id} className="flex items-start justify-between gap-3 px-4 py-3">
              <div>
                <p className="font-semibold">{r.title} {r.is_demo && <DemoBadge />}</p>
                <p className="text-sm text-muted">{r.category?.name} · {r.area} · for {calendarDate(r.preferred_date)} · posted {dateTime(r.created_at)}</p>
              </div>
              <StatusBadge map={REQUEST_STATUS} status={r.status} />
            </li>
          ))}
        </ul>
      ) : <EmptyState icon={ClipboardList} title="No active requests" />}
    </div>
  )
}
