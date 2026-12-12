import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { FileBadge } from 'lucide-react'
import { fetchCredentialQueue, reviewCredential } from '../../api/admin'
import { PageHeader } from '../../components/ui/PageHeader'
import { Segmented } from '../../components/ui/Segmented'
import { Button } from '../../components/ui/Button'
import { Badge, DemoBadge, StatusBadge } from '../../components/ui/Badge'
import { EmptyState } from '../../components/ui/EmptyState'
import { Spinner } from '../../components/ui/Spinner'
import { PrivateFileLink } from '../../components/domain/PrivateFileLink'
import { ReasonDialog } from '../../components/domain/ReasonDialog'
import { useToast } from '../../components/ui/Toast'
import { CREDENTIAL_TYPES, REVIEW_STATUS } from '../../lib/status'
import { calendarDate, dateTime } from '../../lib/format'
import { errorMessage } from '../../lib/errors'

export function CredentialReview() {
  const [status, setStatus] = useState('pending')
  const [rejecting, setRejecting] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const qc = useQueryClient()
  const toast = useToast()
  const q = useQuery({ queryKey: ['admin', 'credentials', status], queryFn: () => fetchCredentialQueue(status) })
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin'] })
  const decide = async (id: string, decision: 'approved' | 'expired') => {
    setBusy(id + decision)
    try { await reviewCredential(id, decision, ''); refresh(); toast.success(decision === 'approved' ? 'Credential approved for this service only.' : 'Marked as expired.') }
    catch (e) { toast.error(errorMessage(e)) } finally { setBusy(null) }
  }
  return (
    <div>
      <PageHeader title="Credential review" description="Each approval applies only to the credential and service it was submitted for." />
      <Segmented label="Status" value={status} onChange={setStatus} options={['pending', 'approved', 'rejected', 'expired'].map((s) => ({ value: s, label: REVIEW_STATUS[s].label }))} />
      {q.isLoading ? <Spinner /> : q.data?.length ? (
        <ul className="flex flex-col gap-3">
          {q.data.map((c) => (
            <li key={c.id} className="card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{c.title}</p>
                  <p className="text-sm text-ink-soft">{c.provider?.full_name} {c.provider?.is_demo && <DemoBadge />}</p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    <Badge>{CREDENTIAL_TYPES[c.credential_type]}</Badge>
                    <Badge tone={c.category?.requires_credential ? 'warn' : 'neutral'}>{c.category?.name ?? 'General'}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {c.issuer ? `Issued by ${c.issuer} · ` : ''}{c.issued_on ? `issued ${calendarDate(c.issued_on)} · ` : ''}{c.expires_on ? `expires ${calendarDate(c.expires_on)} · ` : ''}submitted {dateTime(c.created_at)}
                  </p>
                  {c.rejection_reason && <p className="mt-1 text-sm text-bad-700">Reason: {c.rejection_reason}</p>}
                </div>
                <StatusBadge map={REVIEW_STATUS} status={c.status} />
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-line pt-3">
                <PrivateFileLink bucket="credentials" path={c.file_path} label="View document (60 s link)" />
                <div className="ml-auto flex flex-wrap gap-2">
                  {c.status === 'pending' && (
                    <>
                      <Button size="sm" variant="danger" onClick={() => setRejecting(c.id)}>Reject</Button>
                      <Button size="sm" loading={busy === c.id + 'approved'} onClick={() => decide(c.id, 'approved')}>Approve</Button>
                    </>
                  )}
                  {c.status === 'approved' && <Button size="sm" variant="secondary" loading={busy === c.id + 'expired'} onClick={() => decide(c.id, 'expired')}>Mark expired</Button>}
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : <EmptyState icon={FileBadge} title="Nothing in this queue" />}
      <ReasonDialog
        open={!!rejecting}
        onClose={() => setRejecting(null)}
        title="Reject credential"
        description="The provider sees this reason and can upload a new document."
        confirmLabel="Reject"
        onConfirm={async (reason) => { await reviewCredential(rejecting!, 'rejected', reason); refresh(); toast.success('Credential rejected.') }}
      />
    </div>
  )
}
