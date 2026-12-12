import { useQuery } from '@tanstack/react-query'
import { ScrollText } from 'lucide-react'
import { fetchAudit } from '../../api/admin'
import { PageHeader } from '../../components/ui/PageHeader'
import { EmptyState } from '../../components/ui/EmptyState'
import { Spinner } from '../../components/ui/Spinner'
import { dateTime } from '../../lib/format'

export function AuditLog() {
  const q = useQuery({ queryKey: ['admin', 'audit'], queryFn: fetchAudit })
  return (
    <div>
      <PageHeader title="Audit log" description="Administrative actions: verification decisions, suspensions, report outcomes, dispute resolutions and category changes. Read-only." />
      {q.isLoading ? <Spinner /> : q.data?.length ? (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="border-b border-line bg-canvas text-left text-xs uppercase tracking-wider text-muted">
              <tr><th className="px-4 py-2.5">When</th><th className="px-4 py-2.5">Admin</th><th className="px-4 py-2.5">Action</th><th className="px-4 py-2.5">Details</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {q.data.map((e) => (
                <tr key={e.id}>
                  <td className="whitespace-nowrap px-4 py-2.5 text-muted">{dateTime(e.created_at)}</td>
                  <td className="px-4 py-2.5">{e.actor?.full_name ?? 'System'}</td>
                  <td className="px-4 py-2.5 font-mono text-xs">{e.action}</td>
                  <td className="px-4 py-2.5 text-ink-soft">
                    {Object.entries(e.details as Record<string, unknown>).filter(([, v]) => v != null).map(([k, v]) => `${k}: ${String(v)}`).join(' · ') || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <EmptyState icon={ScrollText} title="No actions recorded yet" />}
    </div>
  )
}
