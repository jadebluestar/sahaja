import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarDays, Clock3, IndianRupee, MapPin, Pencil, SearchX, Trash2, Users } from 'lucide-react'
import { useSessionUser } from '../../auth/AuthProvider'
import { cancelRequest, deleteDraft, fetchRequest, publishDraft } from '../../api/requests'
import { fetchApplicationsForRequest } from '../../api/applications'
import { supabase } from '../../lib/supabase'
import { PageHeader } from '../../components/ui/PageHeader'
import { Button, LinkButton } from '../../components/ui/Button'
import { Alert } from '../../components/ui/Alert'
import { Badge, DemoBadge, StatusBadge } from '../../components/ui/Badge'
import { Spinner } from '../../components/ui/Spinner'
import { EmptyState } from '../../components/ui/EmptyState'
import { RequestPhotos } from '../../components/domain/RequestPhotos'
import { ReasonDialog } from '../../components/domain/ReasonDialog'
import { useToast } from '../../components/ui/Toast'
import { REQUEST_STATUS } from '../../lib/status'
import { calendarDate, clockTime, dateTime, hours, money } from '../../lib/format'
import { errorMessage } from '../../lib/errors'

export function CustomerRequestDetail() {
  const { id = '' } = useParams()
  const { user } = useSessionUser()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const toast = useToast()
  const [cancelOpen, setCancelOpen] = useState(false)
  const q = useQuery({ queryKey: ['request', id], queryFn: () => fetchRequest(id) })
  const apps = useQuery({ queryKey: ['applications', 'request', id], queryFn: () => fetchApplicationsForRequest(id), enabled: q.data?.customer_id === user.id })
  const booking = useQuery({
    queryKey: ['booking-for-request', id],
    queryFn: async () => {
      const { data } = await supabase.from('bookings').select('id, status').eq('request_id', id).neq('status', 'cancelled').maybeSingle()
      return data
    },
    enabled: !!q.data && ['assigned', 'in_progress', 'completed'].includes(q.data.status),
  })
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['request', id] })
    qc.invalidateQueries({ queryKey: ['my-requests', user.id] })
  }
  const publish = useMutation({ mutationFn: () => publishDraft(id), onSuccess: () => { refresh(); toast.success('Published. Providers can now apply.') }, onError: (e) => toast.error(errorMessage(e)) })
  const del = useMutation({
    mutationFn: () => deleteDraft(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['my-requests', user.id] }); toast.success('Draft deleted.'); navigate('/app/customer/requests') },
    onError: (e) => toast.error(errorMessage(e)),
  })

  if (q.isLoading) return <Spinner />
  const r = q.data
  if (!r || r.customer_id !== user.id) return <EmptyState icon={SearchX} title="Request not found" />
  const pending = (apps.data ?? []).filter((a) => a.status === 'pending')

  return (
    <div className="max-w-4xl">
      <PageHeader
        back={{ to: '/app/customer/requests', label: 'My requests' }}
        eyebrow={r.category?.name}
        title={r.title}
        actions={<div className="flex items-center gap-2"><StatusBadge map={REQUEST_STATUS} status={r.status} />{r.is_demo && <DemoBadge />}</div>}
      />
      {r.status === 'draft' && <Alert tone="info" className="mb-4" title="This is a draft">Only you can see it. Publish when you're ready for providers to apply.</Alert>}
      {r.status === 'cancelled' && <Alert tone="info" className="mb-4" title="Cancelled">{r.cancellation_reason ?? 'This request was cancelled.'}</Alert>}
      {booking.data && (
        <Alert tone="ok" className="mb-4" title="A provider has been selected">
          <LinkButton to={`/app/bookings/${booking.data.id}`} size="sm" className="mt-2">Open booking</LinkButton>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <section className="card p-5">
          <p className="whitespace-pre-line text-ink-soft">{r.description}</p>
          {r.required_skills.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{r.required_skills.map((s) => <Badge key={s} tone="blush">{s}</Badge>)}</div>}
          <dl className="mt-4 grid gap-2 border-t border-line pt-4 text-sm sm:grid-cols-2">
            <div className="flex items-center gap-2"><MapPin className="size-4 text-muted" />{r.area}</div>
            <div className="flex items-center gap-2"><CalendarDays className="size-4 text-muted" />{calendarDate(r.preferred_date)}</div>
            <div className="flex items-center gap-2"><Clock3 className="size-4 text-muted" />{clockTime(r.start_time)} · {hours(Number(r.duration_hours))}</div>
            <div className="flex items-center gap-2"><IndianRupee className="size-4 text-muted" /><strong>{money(r.budget_amount)}</strong>{r.budget_type === 'hourly' ? ' per hour' : ' fixed'}</div>
          </dl>
          {r.instructions && <p className="mt-3 text-sm text-ink-soft"><strong>Instructions:</strong> {r.instructions}</p>}
          {r.photo_paths.length > 0 && <div className="mt-4"><RequestPhotos paths={r.photo_paths} /></div>}
          <p className="mt-4 text-xs text-muted">Created {dateTime(r.created_at)}{r.published_at ? ` · published ${dateTime(r.published_at)}` : ''}</p>
        </section>

        <aside className="flex flex-col gap-3">
          {r.status === 'open' && (
            <div className="card p-5">
              <p className="flex items-center gap-2 font-semibold"><Users className="size-4" /> {pending.length} pending applicant{pending.length === 1 ? '' : 's'}</p>
              <p className="mt-1 text-sm text-muted">Compare applicants side by side and choose one.</p>
              <LinkButton to={`/app/customer/requests/${r.id}/applicants`} className="mt-3 w-full">Compare applicants</LinkButton>
            </div>
          )}
          {r.status === 'draft' && <Button loading={publish.isPending} onClick={() => publish.mutate()}>Publish request</Button>}
          {['draft', 'open'].includes(r.status) && (
            <LinkButton to={`/app/customer/requests/${r.id}/edit`} variant="secondary" icon={<Pencil className="size-4" />}>Edit request</LinkButton>
          )}
          {r.status === 'open' && <Button variant="danger" onClick={() => setCancelOpen(true)}>Cancel request</Button>}
          {r.status === 'draft' && (
            <Button variant="danger" icon={<Trash2 className="size-4" />} loading={del.isPending} onClick={() => { if (confirm('Delete this draft?')) del.mutate() }}>Delete draft</Button>
          )}
          {r.status === 'assigned' && <p className="text-sm text-muted">To cancel, open the booking and cancel it there.</p>}
        </aside>
      </div>

      <ReasonDialog
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title="Cancel this request?"
        description="Providers who applied will be notified. This cannot be undone."
        confirmLabel="Cancel request"
        onConfirm={async (reason) => { await cancelRequest(r.id, reason); refresh(); toast.success('Request cancelled.') }}
      />
    </div>
  )
}
