import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle, CalendarDays, CheckCircle2, Circle, Clock3, Flag, IndianRupee, KeyRound, MapPin, Phone, ShieldAlert,
} from 'lucide-react'
import { useSessionUser } from '../../auth/AuthProvider'
import {
  cancelBooking, confirmBooking, confirmCompletion, disputeBooking, fetchBooking, fetchBookingContact, fetchBookingReviews,
  issueStartCode, requestCompletion, startBooking, submitReview,
} from '../../api/bookings'
import { PageHeader } from '../../components/ui/PageHeader'
import { Button } from '../../components/ui/Button'
import { Alert } from '../../components/ui/Alert'
import { Avatar } from '../../components/ui/Avatar'
import { DemoBadge, StatusBadge } from '../../components/ui/Badge'
import { Field, Input, Textarea } from '../../components/ui/Field'
import { StarRating } from '../../components/ui/StarRating'
import { Spinner } from '../../components/ui/Spinner'
import { EmptyState } from '../../components/ui/EmptyState'
import { useToast } from '../../components/ui/Toast'
import { ReasonDialog } from '../../components/domain/ReasonDialog'
import { ReportDialog } from '../../components/domain/ReportDialog'
import { BOOKING_STATUS } from '../../lib/status'
import { calendarDate, clockTime, dateTime, hours, money } from '../../lib/format'
import { errorMessage } from '../../lib/errors'
import type { BookingWithRelations } from '../../api/bookings'

function Timeline({ b }: { b: BookingWithRelations }) {
  const steps = [
    { label: 'Provider selected', at: b.created_at },
    { label: 'Provider confirmed', at: b.provider_confirmed_at },
    { label: 'Work started with start code', at: b.started_at },
    { label: 'Provider marked work as done', at: b.completion_requested_at },
    { label: 'Customer confirmed completion', at: b.completed_at },
  ]
  return (
    <ol className="flex flex-col gap-3">
      {steps.map((s) => (
        <li key={s.label} className="flex items-start gap-3">
          {s.at ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-ok-700" aria-hidden /> : <Circle className="mt-0.5 size-4 shrink-0 text-line-strong" aria-hidden />}
          <div>
            <p className={`text-sm font-semibold ${s.at ? '' : 'text-muted'}`}>{s.label}</p>
            {s.at && <p className="text-xs text-muted">{dateTime(s.at)}</p>}
          </div>
        </li>
      ))}
      {b.status === 'cancelled' && (
        <li className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-bad-700" aria-hidden />
          <div>
            <p className="text-sm font-semibold">Cancelled {dateTime(b.cancelled_at)}</p>
            {b.cancellation_reason && <p className="text-sm text-muted">Reason: {b.cancellation_reason}</p>}
          </div>
        </li>
      )}
    </ol>
  )
}

function StartCodeIssuer({ bookingId }: { bookingId: string }) {
  const toast = useToast()
  const [issued, setIssued] = useState<{ code: string; expires_at: string } | null>(null)
  const m = useMutation({ mutationFn: () => issueStartCode(bookingId), onSuccess: setIssued, onError: (e) => toast.error(errorMessage(e)) })
  return (
    <div className="rounded-lg border border-blush-200 bg-blush-50 p-4">
      <p className="flex items-center gap-2 font-semibold"><KeyRound className="size-4 text-rose-700" /> Start code</p>
      <p className="mt-1 text-sm text-ink-soft">
        When the provider arrives, generate a code and read it out to them. They enter it to start the job. The code
        confirms the handover; it does not guarantee the quality or safety of the work.
      </p>
      {issued ? (
        <div className="mt-3">
          <p className="font-mono text-3xl font-bold tracking-[0.3em]" aria-live="polite">{issued.code}</p>
          <p className="mt-1 text-xs text-muted">Valid until {dateTime(issued.expires_at)} · single use · shown only now. Generating a new code cancels this one.</p>
        </div>
      ) : null}
      <Button className="mt-3" variant={issued ? 'secondary' : 'primary'} loading={m.isPending} onClick={() => m.mutate()}>
        {issued ? 'Generate a new code' : 'Generate start code'}
      </Button>
    </div>
  )
}

function StartCodeEntry({ bookingId, onStarted }: { bookingId: string; onStarted: () => void }) {
  const toast = useToast()
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const m = useMutation({
    mutationFn: () => startBooking(bookingId, code),
    onSuccess: (res) => {
      if (res.ok) { toast.success('Work started. The customer has been notified.'); onStarted() }
      else setMsg(res.error + (res.attempts_left != null && res.attempts_left > 0 ? ` (${res.attempts_left} attempts left)` : ''))
    },
    onError: (e) => setMsg(errorMessage(e)),
  })
  return (
    <form
      className="rounded-lg border border-blush-200 bg-blush-50 p-4"
      onSubmit={(e) => { e.preventDefault(); setMsg(null); if (/^\d{6}$/.test(code)) m.mutate(); else setMsg('Enter the 6-digit code.') }}
    >
      <p className="flex items-center gap-2 font-semibold"><KeyRound className="size-4 text-rose-700" /> Start the job</p>
      <p className="mt-1 text-sm text-ink-soft">When you arrive, ask the customer for their 6-digit start code.</p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
        <Field label="Start code" htmlFor="start-code" error={msg ?? undefined}>
          <Input id="start-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} className="font-mono tracking-[0.3em] sm:w-44" />
        </Field>
        <Button type="submit" loading={m.isPending} className={msg ? 'sm:mb-7' : ''}>Start work</Button>
      </div>
    </form>
  )
}

function ReviewForm({ bookingId, otherName, onDone }: { bookingId: string; otherName: string; onDone: () => void }) {
  const toast = useToast()
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const m = useMutation({
    mutationFn: () => submitReview(bookingId, rating, comment),
    onSuccess: () => { toast.success('Thank you. Your review has been published.'); onDone() },
    onError: (e) => setErr(errorMessage(e)),
  })
  return (
    <form id="review" className="card flex scroll-mt-20 flex-col gap-4 p-5" onSubmit={(e) => { e.preventDefault(); if (!rating) setErr('Choose a rating.'); else m.mutate() }}>
      <h2 className="text-lg font-semibold">Review {otherName}</h2>
      <p className="-mt-2 text-sm text-muted">Reviews are public to signed-in users and cannot be edited after submission.</p>
      <StarRating value={rating} onChange={setRating} />
      <Field label="Comment" htmlFor="review-comment" optional error={err ?? undefined}>
        <Textarea id="review-comment" rows={3} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="What went well? What could be better?" />
      </Field>
      <div><Button type="submit" loading={m.isPending}>Submit review</Button></div>
    </form>
  )
}

export function BookingDetail() {
  const { id = '' } = useParams()
  const { user } = useSessionUser()
  const qc = useQueryClient()
  const toast = useToast()
  const [cancelOpen, setCancelOpen] = useState(false)
  const [disputeOpen, setDisputeOpen] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)

  const q = useQuery({ queryKey: ['booking', id], queryFn: () => fetchBooking(id) })
  const b = q.data
  const live = !!b && ['confirmed', 'in_progress', 'completion_pending'].includes(b.status)
  const contact = useQuery({ queryKey: ['booking-contact', id], queryFn: () => fetchBookingContact(id), enabled: live })
  const reviews = useQuery({ queryKey: ['booking-reviews', id], queryFn: () => fetchBookingReviews(id), enabled: b?.status === 'completed' })

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['booking', id] })
    qc.invalidateQueries({ queryKey: ['bookings'] })
    qc.invalidateQueries({ queryKey: ['booking-reviews', id] })
  }
  const action = useMutation({
    mutationFn: (fn: () => Promise<void>) => fn(),
    onSuccess: refresh,
    onError: (e) => toast.error(errorMessage(e)),
  })

  if (q.isLoading) return <Spinner />
  if (!b) return <EmptyState icon={ShieldAlert} title="Booking not found" body="This booking doesn't exist or you are not part of it." />

  const isCustomer = b.customer_id === user.id
  const other = isCustomer ? b.provider : b.customer
  const req = b.request
  const myReview = reviews.data?.find((r) => r.reviewer_id === user.id)
  const theirReview = reviews.data?.find((r) => r.reviewer_id !== user.id)

  return (
    <div>
      <PageHeader
        back={{ to: isCustomer ? '/app/customer/bookings' : '/app/provider/bookings', label: 'Bookings' }}
        eyebrow={req?.category?.name}
        title={req?.title}
        actions={<div className="flex items-center gap-2"><StatusBadge map={BOOKING_STATUS} status={b.status} />{b.is_demo && <DemoBadge />}</div>}
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-6">
          {/* Next step */}
          {b.status === 'confirmed' && !isCustomer && !b.provider_confirmed_at && (
            <Alert tone="blush" title="You were selected for this job">
              <p>Please confirm you will do this job at the agreed price. If you can no longer do it, cancel so the customer can choose someone else.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button loading={action.isPending} onClick={() => action.mutate(() => confirmBooking(b.id))}>Confirm booking</Button>
                <Button variant="secondary" onClick={() => setCancelOpen(true)}>I can't do this job</Button>
              </div>
            </Alert>
          )}
          {b.status === 'confirmed' && isCustomer && !b.provider_confirmed_at && (
            <Alert tone="info" title="Waiting for the provider to confirm">You'll be notified when they confirm.</Alert>
          )}
          {b.status === 'confirmed' && b.provider_confirmed_at && (isCustomer ? <StartCodeIssuer bookingId={b.id} /> : <StartCodeEntry bookingId={b.id} onStarted={refresh} />)}
          {b.status === 'in_progress' && (
            isCustomer ? (
              <Alert tone="warn" title="Work is in progress">Started {dateTime(b.started_at)}. The provider will mark the job as done when finished.</Alert>
            ) : (
              <Alert tone="warn" title="Work is in progress">
                <p>When you have finished, mark the job as done. The customer will be asked to confirm.</p>
                <Button className="mt-3" loading={action.isPending} onClick={() => action.mutate(() => requestCompletion(b.id))}>Mark work as done</Button>
              </Alert>
            )
          )}
          {b.status === 'completion_pending' && (
            isCustomer ? (
              <Alert tone="blush" title="Is the work complete?">
                <p>The provider marked this job as done. Confirm if you're satisfied, or raise an issue if something is wrong.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button loading={action.isPending} onClick={() => action.mutate(() => confirmCompletion(b.id))}>Confirm completion</Button>
                  <Button variant="secondary" onClick={() => setDisputeOpen(true)}>Raise an issue</Button>
                </div>
              </Alert>
            ) : (
              <Alert tone="info" title="Waiting for the customer to confirm completion" />
            )
          )}
          {b.status === 'disputed' && (
            <Alert tone="bad" title="An issue was raised">The Sahaja team is reviewing this booking and will contact both parties.</Alert>
          )}

          {/* Details */}
          <section className="card p-5">
            <h2 className="text-lg font-semibold">Booking details</h2>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div className="flex gap-2"><MapPin className="size-4 text-muted" /><div><dt className="text-muted">Area</dt><dd className="font-semibold">{req?.area}</dd></div></div>
              <div className="flex gap-2"><CalendarDays className="size-4 text-muted" /><div><dt className="text-muted">Date</dt><dd className="font-semibold">{calendarDate(req?.preferred_date)}</dd></div></div>
              <div className="flex gap-2"><Clock3 className="size-4 text-muted" /><div><dt className="text-muted">Time</dt><dd className="font-semibold">{clockTime(req?.start_time)} · {req ? hours(Number(req.duration_hours)) : ''}</dd></div></div>
              <div className="flex gap-2"><IndianRupee className="size-4 text-muted" /><div><dt className="text-muted">Agreed price</dt><dd className="font-semibold">{money(b.agreed_price)}</dd></div></div>
            </dl>
            <p className="mt-4 rounded-md bg-canvas px-3 py-2 text-sm text-ink-soft">
              Payment is arranged directly between you during the Sahaja pilot. Sahaja does not collect or hold payments.
            </p>
            {req?.description && <p className="mt-4 whitespace-pre-line text-ink-soft">{req.description}</p>}
            {req?.instructions && (
              <div className="mt-4"><p className="text-sm font-semibold">Additional instructions</p><p className="whitespace-pre-line text-sm text-ink-soft">{req.instructions}</p></div>
            )}
            {req?.category?.safety_note && <Alert tone="warn" className="mt-4">{req.category.safety_note}</Alert>}
          </section>

          {/* Reviews */}
          {b.status === 'completed' && (
            <>
              {!myReview && reviews.isSuccess && <ReviewForm bookingId={b.id} otherName={other?.full_name ?? 'the other party'} onDone={refresh} />}
              {(myReview || theirReview) && (
                <section className="card p-5">
                  <h2 className="text-lg font-semibold">Reviews</h2>
                  {myReview && (
                    <div className="mt-3"><p className="text-sm font-semibold">Your review</p><StarRating value={myReview.rating} size={16} />{myReview.comment && <p className="text-sm text-ink-soft">{myReview.comment}</p>}</div>
                  )}
                  {theirReview && (
                    <div className="mt-3"><p className="text-sm font-semibold">{other?.full_name}'s review of you</p><StarRating value={theirReview.rating} size={16} />{theirReview.comment && <p className="text-sm text-ink-soft">{theirReview.comment}</p>}</div>
                  )}
                </section>
              )}
            </>
          )}
        </div>

        <aside className="flex flex-col gap-4">
          <section className="card p-5">
            <p className="text-sm text-muted">{isCustomer ? 'Your provider' : 'Customer'}</p>
            <div className="mt-2 flex items-center gap-3">
              <Avatar name={other?.full_name} path={other?.avatar_path} size={44} />
              <div className="min-w-0">
                <p className="font-semibold">{other?.full_name}</p>
                <p className="text-sm text-muted">{other?.area}</p>
              </div>
            </div>
            {other?.is_demo && <div className="mt-2"><DemoBadge /></div>}
            {isCustomer && other && <Link to={`/app/providers/${other.id}`} className="link mt-3 inline-block text-sm">View provider profile</Link>}
            {live && (
              <div className="mt-4 border-t border-line pt-4 text-sm">
                <p className="flex items-center gap-2 font-semibold"><Phone className="size-4" /> Contact</p>
                {contact.data?.phone ? (
                  <a href={`tel:${contact.data.phone}`} className="link">+{contact.data.phone.replace(/^\+/, '')}</a>
                ) : (
                  <p className="text-muted">No verified phone number shared. Coordinate using the details in this booking.</p>
                )}
              </div>
            )}
          </section>
          <section className="card p-5">
            <h2 className="mb-3 font-semibold">Progress</h2>
            <Timeline b={b} />
          </section>
          <section className="card flex flex-col gap-2 p-5">
            {b.status === 'confirmed' && (isCustomer || b.provider_confirmed_at) && (
              <Button variant="danger" onClick={() => setCancelOpen(true)}>Cancel booking</Button>
            )}
            {['in_progress', 'completion_pending'].includes(b.status) && (
              <Button variant="secondary" icon={<AlertTriangle className="size-4" />} onClick={() => setDisputeOpen(true)}>Raise an issue</Button>
            )}
            <Button variant="ghost" icon={<Flag className="size-4" />} onClick={() => setReportOpen(true)}>Report {isCustomer ? 'provider' : 'customer'}</Button>
          </section>
        </aside>
      </div>

      <ReasonDialog
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title="Cancel this booking?"
        description={isCustomer
          ? 'Your request will be closed and the provider will be notified.'
          : 'The customer will be notified and the request will reopen so they can choose someone else.'}
        confirmLabel="Cancel booking"
        onConfirm={async (r) => { await cancelBooking(b.id, r); refresh(); toast.success('Booking cancelled.') }}
      />
      <ReasonDialog
        open={disputeOpen}
        onClose={() => setDisputeOpen(false)}
        title="Raise an issue"
        description="The booking will be paused and the Sahaja team will review it. Describe what went wrong."
        label="What happened?"
        minLength={10}
        confirmLabel="Raise issue"
        onConfirm={async (r) => { await disputeBooking(b.id, r); refresh(); toast.success('Issue raised. The Sahaja team will review it.') }}
      />
      <ReportDialog open={reportOpen} onClose={() => setReportOpen(false)} reportedUserId={other?.id} bookingId={b.id} subject={other?.full_name ?? 'user'} />
    </div>
  )
}
