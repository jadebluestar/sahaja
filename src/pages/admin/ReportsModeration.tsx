import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Flag } from 'lucide-react'
import { fetchReports, setAccountStatus, updateReport } from '../../api/admin'
import { PageHeader } from '../../components/ui/PageHeader'
import { Segmented } from '../../components/ui/Segmented'
import { Button } from '../../components/ui/Button'
import { Textarea } from '../../components/ui/Field'
import { Badge, StatusBadge } from '../../components/ui/Badge'
import { EmptyState } from '../../components/ui/EmptyState'
import { Spinner } from '../../components/ui/Spinner'
import { ReasonDialog } from '../../components/domain/ReasonDialog'
import { useToast } from '../../components/ui/Toast'
import { REPORT_REASONS, REPORT_STATUS } from '../../lib/status'
import { dateTime } from '../../lib/format'
import { errorMessage } from '../../lib/errors'

type Rep = NonNullable<Awaited<ReturnType<typeof fetchReports>>>[number]

function ReportItem({ r, onChanged }: { r: Rep; onChanged: () => void }) {
  const toast = useToast()
  const [notes, setNotes] = useState(r.admin_notes ?? '')
  const [busy, setBusy] = useState<string | null>(null)
  const [suspend, setSuspend] = useState(false)
  const set = async (status: string) => {
    setBusy(status)
    try { await updateReport(r.id, status, notes); onChanged(); toast.success('Report updated.') }
    catch (e) { toast.error(errorMessage(e)) } finally { setBusy(null) }
  }
  return (
    <li className="card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2"><Badge tone={r.reason === 'safety' ? 'bad' : 'neutral'}>{REPORT_REASONS[r.reason]}</Badge><span className="text-xs text-muted">{dateTime(r.created_at)}</span></div>
          <p className="mt-2 text-sm">
            <strong>{r.reporter?.full_name}</strong> reported <strong>{r.reported?.full_name ?? 'a request'}</strong>
            {r.reported?.account_status === 'suspended' && <Badge tone="bad">Suspended</Badge>}
          </p>
          <p className="mt-1 whitespace-pre-line text-ink-soft">{r.details}</p>
          {r.booking_id && <Link to={`/admin/bookings?focus=${r.booking_id}`} className="link text-sm">Related booking</Link>}
        </div>
        <StatusBadge map={REPORT_STATUS} status={r.status} />
      </div>
      <div className="mt-3 border-t border-line pt-3">
        <label htmlFor={`notes-${r.id}`} className="label">Admin notes (visible to admins only)</label>
        <Textarea id={`notes-${r.id}`} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} />
        <div className="mt-2 flex flex-wrap gap-2">
          {r.status === 'open' && <Button size="sm" variant="secondary" loading={busy === 'reviewing'} onClick={() => set('reviewing')}>Mark under review</Button>}
          {!['resolved', 'dismissed'].includes(r.status) && (
            <>
              <Button size="sm" loading={busy === 'resolved'} onClick={() => set('resolved')}>Resolve</Button>
              <Button size="sm" variant="ghost" loading={busy === 'dismissed'} onClick={() => set('dismissed')}>Dismiss</Button>
            </>
          )}
          {r.reported && r.reported.account_status === 'active' && <Button size="sm" variant="danger" onClick={() => setSuspend(true)}>Suspend reported user</Button>}
        </div>
      </div>
      <ReasonDialog open={suspend} onClose={() => setSuspend(false)} title={`Suspend ${r.reported?.full_name}?`} confirmLabel="Suspend account"
        onConfirm={async (reason) => { await setAccountStatus(r.reported!.id, 'suspended', reason); onChanged(); toast.success('Account suspended.') }} />
    </li>
  )
}

export function ReportsModeration() {
  const [status, setStatus] = useState('open')
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['admin', 'reports', status], queryFn: () => fetchReports(status) })
  return (
    <div>
      <PageHeader title="Reports and moderation" description="Reports are visible only to the reporter and administrators." />
      <Segmented label="Status" value={status} onChange={setStatus} options={[
        { value: 'open', label: 'Open' }, { value: 'reviewing', label: 'Under review' }, { value: 'resolved', label: 'Resolved' }, { value: 'dismissed', label: 'Dismissed' }, { value: 'all', label: 'All' },
      ]} />
      {q.isLoading ? <Spinner /> : q.data?.length ? (
        <ul className="flex flex-col gap-3">{q.data.map((r) => <ReportItem key={r.id} r={r} onChanged={() => qc.invalidateQueries({ queryKey: ['admin'] })} />)}</ul>
      ) : <EmptyState icon={Flag} title="No reports here" />}
    </div>
  )
}
