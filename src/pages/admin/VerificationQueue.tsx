import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { UserCheck } from 'lucide-react'
import { fetchIdentityQueue, reviewIdentity } from '../../api/admin'
import { PageHeader } from '../../components/ui/PageHeader'
import { Segmented } from '../../components/ui/Segmented'
import { Button } from '../../components/ui/Button'
import { Alert } from '../../components/ui/Alert'
import { DemoBadge, StatusBadge } from '../../components/ui/Badge'
import { EmptyState } from '../../components/ui/EmptyState'
import { Spinner } from '../../components/ui/Spinner'
import { signedUrl } from '../../api/storage'
import { ReasonDialog } from '../../components/domain/ReasonDialog'
import { useToast } from '../../components/ui/Toast'
import { DOCUMENT_TYPES, REVIEW_STATUS } from '../../lib/status'
import { dateTime } from '../../lib/format'
import { errorMessage } from '../../lib/errors'

/** Shows a private photo through a short-lived signed URL. */
function PrivatePhoto({ path, label }: { path: string; label: string }) {
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let live = true
    signedUrl('identity-documents', path, 120).then((u) => { if (live) setUrl(u) }).catch(() => { if (live) setFailed(true) })
    return () => { live = false }
  }, [path])
  return (
    <figure className="flex flex-col gap-1">
      <div className="grid aspect-[4/3] w-44 place-items-center overflow-hidden rounded-md border border-line bg-canvas">
        {url ? <img src={url} alt={label} className="size-full object-cover" referrerPolicy="no-referrer" /> : <span className="text-xs text-muted">{failed ? 'Unavailable' : '…'}</span>}
      </div>
      <figcaption className="text-xs font-semibold text-muted">{label}</figcaption>
    </figure>
  )
}

const METHOD_LABEL: Record<string, string> = {
  manual_review: 'manual review',
  third_party: 'third party',
  automated_face_match: 'automatic face match',
}

export function VerificationQueue() {
  const [status, setStatus] = useState('pending')
  const [rejecting, setRejecting] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const qc = useQueryClient()
  const toast = useToast()
  const q = useQuery({ queryKey: ['admin', 'identity', status], queryFn: () => fetchIdentityQueue(status) })
  const refresh = () => { qc.invalidateQueries({ queryKey: ['admin'] }) }

  const approve = async (id: string) => {
    setBusy(id)
    try { await reviewIdentity(id, 'approved', ''); refresh(); toast.success('Identity check approved. The photos have been deleted.') }
    catch (e) { toast.error(errorMessage(e)) } finally { setBusy(null) }
  }

  return (
    <div>
      <PageHeader title="Identity checks" description="Providers submit a live photo of their ID and a live selfie at registration. Compare the face on the ID with the selfie, and the name with the legal name given." />
      <Alert tone="info" className="mb-4">
        "Auto-decided" lists checks the demo face matcher approved or rejected that no person has looked at yet. Confirm or overturn them here. Never download or copy the photos: both are deleted automatically after your decision.
      </Alert>
      <Segmented
        label="Status"
        value={status}
        onChange={setStatus}
        options={[
          { value: 'pending', label: REVIEW_STATUS.pending.label },
          { value: 'auto', label: 'Auto-decided' },
          { value: 'approved', label: REVIEW_STATUS.approved.label },
          { value: 'rejected', label: REVIEW_STATUS.rejected.label },
        ]}
      />
      {q.isLoading ? <Spinner /> : q.data?.length ? (
        <ul className="flex flex-col gap-3">
          {q.data.map((v) => (
            <li key={v.id} className="card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{v.user?.full_name} {v.user?.is_demo && <DemoBadge />}</p>
                  <p className="text-sm text-ink-soft">Legal name: <strong>{v.legal_name}</strong></p>
                  <p className="text-sm text-ink-soft">{DOCUMENT_TYPES[v.document_type ?? ''] ?? v.document_type} ending <strong>{v.document_last4}</strong></p>
                  <p className="text-xs text-muted">Submitted {dateTime(v.submitted_at)} · method: {METHOD_LABEL[v.method] ?? v.method}{v.provider === 'demo_face_matcher' ? ' (demo matcher)' : ''}</p>
                  {v.face_match_score != null && <p className="text-xs text-muted">Match score {Number(v.face_match_score).toFixed(3)} · liveness {v.liveness_passed ? 'passed' : 'not passed'}</p>}
                  {v.reviewed_at && <p className="text-xs text-muted">Reviewed {dateTime(v.reviewed_at)}{v.rejection_reason ? ` · ${v.rejection_reason}` : ''}</p>}
                </div>
                <StatusBadge map={REVIEW_STATUS} status={v.status} />
              </div>
              {(v.status === 'pending' || (v.auto_decided && !v.reviewer_id)) && (
                <div className="mt-3 flex flex-wrap items-end gap-3 border-t border-line pt-3">
                  {v.document_path ? <PrivatePhoto path={v.document_path} label="ID photo" /> : <span className="text-sm text-muted">No ID photo</span>}
                  {v.selfie_path ? <PrivatePhoto path={v.selfie_path} label="Live selfie" /> : <span className="text-sm text-muted">No selfie</span>}
                  <div className="ml-auto flex gap-2">
                    <Button size="sm" variant="danger" onClick={() => setRejecting(v.id)}>Reject</Button>
                    <Button size="sm" loading={busy === v.id} onClick={() => approve(v.id)}>{v.status === 'approved' ? 'Confirm approval' : 'Approve'}</Button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : <EmptyState icon={UserCheck} title="Nothing in this queue" />}
      <ReasonDialog
        open={!!rejecting}
        onClose={() => setRejecting(null)}
        title="Reject identity check"
        description="The provider will see this reason and can verify again. Both photos will be deleted."
        confirmLabel="Reject"
        onConfirm={async (reason) => { await reviewIdentity(rejecting!, 'rejected', reason); refresh(); toast.success('Rejected and photos deleted.') }}
      />
    </div>
  )
}
