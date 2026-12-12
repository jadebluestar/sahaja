import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarDays, Clock3, Flag, IndianRupee, MapPin, SearchX } from 'lucide-react'
import { useSessionUser } from '../../auth/AuthProvider'
import { fetchRequest } from '../../api/requests'
import { applyToRequest, fetchMyApplicationFor, withdrawApplication } from '../../api/applications'
import { useMyProvider } from '../../hooks/useProvider'
import { useLocalities } from '../../hooks/useReference'
import { applicationSchema, type ApplicationFormValues } from '../../lib/validation'
import { APPLICATION_STATUS, REQUEST_STATUS } from '../../lib/status'
import { calendarDate, clockTime, dateTime, distanceLabel, hours, money } from '../../lib/format'
import { haversineKm } from '../../lib/geo'
import { errorMessage } from '../../lib/errors'
import { PageHeader } from '../../components/ui/PageHeader'
import { Checkbox, Field, Input, Textarea } from '../../components/ui/Field'
import { Button, LinkButton } from '../../components/ui/Button'
import { Alert } from '../../components/ui/Alert'
import { Avatar } from '../../components/ui/Avatar'
import { Badge, DemoBadge, StatusBadge } from '../../components/ui/Badge'
import { Spinner } from '../../components/ui/Spinner'
import { EmptyState } from '../../components/ui/EmptyState'
import { RequestPhotos } from '../../components/domain/RequestPhotos'
import { ReportDialog } from '../../components/domain/ReportDialog'
import { useToast } from '../../components/ui/Toast'

type FormInput = z.input<typeof applicationSchema>

export function ProviderRequestDetail() {
  const { id = '' } = useParams()
  const { user, profile } = useSessionUser()
  const qc = useQueryClient()
  const toast = useToast()
  const { byName } = useLocalities()
  const { profile: pp } = useMyProvider(user.id)
  const [reportOpen, setReportOpen] = useState(false)
  const req = useQuery({ queryKey: ['request', id], queryFn: () => fetchRequest(id) })
  const mine = useQuery({ queryKey: ['my-application', id, user.id], queryFn: () => fetchMyApplicationFor(id, user.id) })
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['my-application', id, user.id] })
    qc.invalidateQueries({ queryKey: ['applications', 'mine', user.id] })
  }
  const withdraw = useMutation({
    mutationFn: () => withdrawApplication(mine.data!.id),
    onSuccess: () => { refresh(); toast.success('Application withdrawn.') },
    onError: (e) => toast.error(errorMessage(e)),
  })

  if (req.isLoading) return <Spinner />
  const r = req.data
  if (!r) return <EmptyState icon={SearchX} title="Request not available" body="It may have been cancelled or a provider was already selected." action={<LinkButton to="/app/provider/requests">Find other work</LinkButton>} />
  const own = r.customer_id === user.id
  const from = profile.area ? byName.get(profile.area) : undefined
  const to = byName.get(r.area)
  const dist = from && to ? distanceLabel(haversineKm(from, to)) : null
  const app = mine.data

  return (
    <div className="max-w-4xl">
      <PageHeader
        back={{ to: '/app/provider/requests', label: 'Find work' }}
        eyebrow={r.category?.name}
        title={r.title}
        actions={<div className="flex items-center gap-2">{r.status !== 'open' && <StatusBadge map={REQUEST_STATUS} status={r.status} />}{r.is_demo && <DemoBadge />}</div>}
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="flex flex-col gap-6">
          <section className="card p-5">
            <p className="whitespace-pre-line text-ink-soft">{r.description}</p>
            {r.required_skills.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{r.required_skills.map((s) => <Badge key={s} tone="blush">{s}</Badge>)}</div>}
            <dl className="mt-4 grid gap-2 border-t border-line pt-4 text-sm sm:grid-cols-2">
              <div className="flex items-center gap-2"><MapPin className="size-4 text-muted" />{r.area}{dist ? <span className="text-muted">· {dist}</span> : null}</div>
              <div className="flex items-center gap-2"><CalendarDays className="size-4 text-muted" />{calendarDate(r.preferred_date)}</div>
              <div className="flex items-center gap-2"><Clock3 className="size-4 text-muted" />{clockTime(r.start_time)} · {hours(Number(r.duration_hours))}</div>
              <div className="flex items-center gap-2"><IndianRupee className="size-4 text-muted" /><strong>{money(r.budget_amount)}</strong>{r.budget_type === 'hourly' ? ' per hour' : ' fixed'}</div>
            </dl>
            {r.instructions && <p className="mt-3 text-sm text-ink-soft"><strong>Instructions:</strong> {r.instructions}</p>}
            {r.photo_paths.length > 0 && <div className="mt-4"><RequestPhotos paths={r.photo_paths} /></div>}
            {r.category?.safety_note && <Alert tone="warn" className="mt-4">{r.category.safety_note}</Alert>}
            <p className="mt-4 text-xs text-muted">Exact address is shared by the customer after you are selected.</p>
          </section>

          {/* Apply / status */}
          {own ? (
            <Alert tone="info">This is your own request. You can't apply to it.</Alert>
          ) : app ? (
            <section className="card p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">Your application</h2>
                <StatusBadge map={APPLICATION_STATUS} status={app.status} />
              </div>
              <p className="mt-2 text-sm text-muted">Sent {dateTime(app.created_at)} · proposed {money(app.proposed_price)}</p>
              <p className="mt-2 whitespace-pre-line text-ink-soft">{app.introduction}</p>
              {app.status === 'pending' && r.status === 'open' && (
                <Button variant="secondary" className="mt-4" loading={withdraw.isPending} onClick={() => { if (confirm('Withdraw your application? You cannot apply to this request again.')) withdraw.mutate() }}>
                  Withdraw application
                </Button>
              )}
              {app.status === 'accepted' && <LinkButton to="/app/provider/bookings" className="mt-4">Go to your jobs</LinkButton>}
            </section>
          ) : r.status !== 'open' ? (
            <Alert tone="info">This request is no longer accepting applications.</Alert>
          ) : !pp.data ? (
            <Alert tone="info" title="Create your provider profile to apply"><LinkButton to="/app/provider/profile" size="sm" className="mt-2">Create profile</LinkButton></Alert>
          ) : (
            <ApplyForm r={r} onApplied={refresh} />
          )}
        </div>
        <aside className="flex flex-col gap-4">
          <div className="card p-5">
            <p className="text-sm text-muted">Posted by</p>
            <div className="mt-2 flex items-center gap-3">
              <Avatar name={r.customer?.full_name} path={r.customer?.avatar_path} size={40} />
              <div><p className="font-semibold">{r.customer?.full_name}</p><p className="text-sm text-muted">{r.customer?.area}</p></div>
            </div>
            {r.customer?.is_demo && <div className="mt-2"><DemoBadge /></div>}
            <p className="mt-3 text-xs text-muted">Posted {dateTime(r.published_at ?? r.created_at)}</p>
          </div>
          {!own && <Button variant="ghost" icon={<Flag className="size-4" />} onClick={() => setReportOpen(true)}>Report this request</Button>}
        </aside>
      </div>
      <ReportDialog open={reportOpen} onClose={() => setReportOpen(false)} reportedUserId={r.customer_id} requestId={r.id} subject="this request" />
    </div>
  )
}

type Req = NonNullable<Awaited<ReturnType<typeof fetchRequest>>>

function ApplyForm({ r, onApplied }: { r: Req; onApplied: () => void }) {
  const toast = useToast()
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormInput, unknown, ApplicationFormValues>({
    resolver: zodResolver(applicationSchema),
    defaultValues: { introduction: '', experience: '', proposed_price: r.budget_amount },
  })
  const onSubmit = handleSubmit(async (v) => {
    try {
      await applyToRequest(r.id, v)
      onApplied()
      toast.success('Application sent. The customer will be notified.')
    } catch (e) { toast.error(errorMessage(e)) }
  })
  return (
    <form onSubmit={onSubmit} className="card flex flex-col gap-4 p-5" noValidate>
      <h2 className="text-lg font-semibold">Apply for this request</h2>
      {r.category?.requires_credential && (
        <Alert tone="info">{r.category.credential_hint} <Link to="/app/provider/credentials" className="font-semibold underline">Your credentials</Link></Alert>
      )}
      <Field label="Short introduction" htmlFor="introduction" error={errors.introduction?.message} hint="Why you're a good fit for this task.">
        <Textarea id="introduction" rows={3} maxLength={600} {...register('introduction')} invalid={!!errors.introduction} />
      </Field>
      <Field label="Relevant experience" htmlFor="experience" optional>
        <Textarea id="experience" rows={3} maxLength={600} {...register('experience')} />
      </Field>
      <Field label="Your proposed price (₹)" htmlFor="proposed_price" error={errors.proposed_price?.message} hint={`Customer's budget: ${money(r.budget_amount)}${r.budget_type === 'hourly' ? ' per hour' : ''}. Payment is arranged directly with the customer.`}>
        <Input id="proposed_price" type="number" inputMode="numeric" min={50} className="sm:w-48" {...register('proposed_price')} invalid={!!errors.proposed_price} />
      </Field>
      <div>
        <Checkbox id="availability_confirmed" {...register('availability_confirmed')} label={`I'm available on ${calendarDate(r.preferred_date)} at ${clockTime(r.start_time)} for about ${hours(Number(r.duration_hours))}.`} />
        {errors.availability_confirmed && <p className="mt-1.5 text-sm font-medium text-bad-700">{errors.availability_confirmed.message}</p>}
      </div>
      <div><Button type="submit" size="lg" loading={isSubmitting}>Send application</Button></div>
    </form>
  )
}
