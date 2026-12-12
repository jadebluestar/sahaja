import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarCheck, CheckCircle2, FileBadge, Star, Users } from 'lucide-react'
import { useSessionUser } from '../../auth/AuthProvider'
import { fetchRequest } from '../../api/requests'
import { fetchApplicationsForRequest, selectApplication } from '../../api/applications'
import { fetchTrust } from '../../api/profiles'
import { fetchCredentialSummaries } from '../../api/providers'
import { PageHeader } from '../../components/ui/PageHeader'
import { Button } from '../../components/ui/Button'
import { Avatar } from '../../components/ui/Avatar'
import { Badge, DemoBadge, StatusBadge } from '../../components/ui/Badge'
import { Select } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { Alert } from '../../components/ui/Alert'
import { Spinner } from '../../components/ui/Spinner'
import { EmptyState } from '../../components/ui/EmptyState'
import { TrustChips } from '../../components/domain/TrustBadges'
import { useToast } from '../../components/ui/Toast'
import { APPLICATION_STATUS, REVIEW_STATUS } from '../../lib/status'
import { DAYS, dateTime, money, relativeTime } from '../../lib/format'
import { errorMessage } from '../../lib/errors'

type SortKey = 'applied' | 'price' | 'completed'

export function ApplicantComparison() {
  const { id = '' } = useParams()
  const { user } = useSessionUser()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const toast = useToast()
  const [sort, setSort] = useState<SortKey>('applied')
  const [showAll, setShowAll] = useState(false)
  const [confirmId, setConfirmId] = useState<string | null>(null)

  const req = useQuery({ queryKey: ['request', id], queryFn: () => fetchRequest(id) })
  const apps = useQuery({ queryKey: ['applications', 'request', id], queryFn: () => fetchApplicationsForRequest(id) })
  const providerIds = [...new Set((apps.data ?? []).map((a) => a.provider_id))]
  const trusts = useQueries({ queries: providerIds.map((pid) => ({ queryKey: ['trust', pid], queryFn: () => fetchTrust(pid) })) })
  const creds = useQueries({ queries: providerIds.map((pid) => ({ queryKey: ['credential-summaries', pid], queryFn: () => fetchCredentialSummaries(pid) })) })
  const trustOf = (pid: string) => trusts[providerIds.indexOf(pid)]?.data
  const credsOf = (pid: string) => creds[providerIds.indexOf(pid)]?.data ?? []

  const select = useMutation({
    mutationFn: selectApplication,
    onSuccess: (bookingId) => {
      qc.invalidateQueries({ queryKey: ['my-requests', user.id] })
      qc.invalidateQueries({ queryKey: ['request', id] })
      toast.success('Provider selected. They have been asked to confirm the booking.')
      navigate(`/app/bookings/${bookingId}`)
    },
    onError: (e) => { toast.error(errorMessage(e)); setConfirmId(null); apps.refetch() },
  })

  if (req.isLoading || apps.isLoading) return <Spinner />
  const r = req.data
  if (!r || r.customer_id !== user.id) return <EmptyState icon={Users} title="Request not found" />

  const list = (apps.data ?? [])
    .filter((a) => showAll || a.status === 'pending')
    .sort((a, b) => {
      if (sort === 'price') return a.proposed_price - b.proposed_price
      if (sort === 'completed') return (trustOf(b.provider_id)?.completed_as_provider ?? 0) - (trustOf(a.provider_id)?.completed_as_provider ?? 0)
      return a.created_at.localeCompare(b.created_at)
    })
  const chosen = apps.data?.find((a) => a.id === confirmId)

  return (
    <div>
      <PageHeader
        back={{ to: `/app/customer/requests/${id}`, label: 'Back to request' }}
        eyebrow="Compare applicants"
        title={r.title}
        description={`Your budget: ${money(r.budget_amount)}${r.budget_type === 'hourly' ? ' per hour' : ''}. You decide — Sahaja does not rank applicants.`}
      />
      {r.status !== 'open' && (
        <Alert tone="info" className="mb-4">This request is no longer open, so no one else can be selected.</Alert>
      )}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label htmlFor="sort" className="text-sm font-semibold">Order by</label>
        <Select id="sort" value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="w-auto">
          <option value="applied">Order they applied</option>
          <option value="price">Lowest proposed price</option>
          <option value="completed">Most completed bookings</option>
        </Select>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-4 accent-rose-600" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />
          Show withdrawn and not-selected
        </label>
      </div>

      {!list.length ? (
        <EmptyState icon={Users} title="No applicants yet" body="Providers near your area will see your request and can apply. You'll be notified when they do." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {list.map((a) => {
            const p = a.provider
            const pp = p?.provider_profile
            const t = trustOf(a.provider_id)
            const relevant = credsOf(a.provider_id).filter((c) => c.category_id === r.category_id || !c.category_id)
            const diff = a.proposed_price - r.budget_amount
            return (
              <article key={a.id} className="card flex flex-col p-5">
                <div className="flex items-start gap-3">
                  <Avatar name={p?.full_name} path={p?.avatar_path} size={48} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link to={`/app/providers/${a.provider_id}`} className="font-semibold hover:underline">{p?.full_name}</Link>
                      {p?.is_demo && <DemoBadge />}
                    </div>
                    <p className="text-sm text-ink-soft">{pp?.headline}</p>
                    <p className="text-xs text-muted">{p?.area} · applied {relativeTime(a.created_at)}</p>
                  </div>
                  {a.status !== 'pending' && <StatusBadge map={APPLICATION_STATUS} status={a.status} />}
                </div>

                <div className="mt-4 flex items-baseline gap-2 rounded-md bg-canvas px-3 py-2">
                  <span className="text-2xl font-bold">{money(a.proposed_price)}</span>
                  <span className="text-sm text-muted">
                    {diff === 0 ? 'matches your budget' : diff > 0 ? `${money(diff)} above your budget` : `${money(-diff)} below your budget`}
                  </span>
                </div>

                <dl className="mt-4 flex flex-col gap-3 text-sm">
                  <div>
                    <dt className="font-semibold">Message</dt>
                    <dd className="whitespace-pre-line text-ink-soft">{a.introduction}</dd>
                  </div>
                  {a.experience && (
                    <div>
                      <dt className="font-semibold">Relevant experience</dt>
                      <dd className="whitespace-pre-line text-ink-soft">{a.experience}</dd>
                    </div>
                  )}
                  <div>
                    <dt className="font-semibold">Availability</dt>
                    <dd className="flex items-center gap-1 text-ink-soft">
                      <CheckCircle2 className="size-4 text-ok-700" /> Confirmed available at your requested time
                    </dd>
                    {pp?.available_days && pp.available_days.length > 0 && (
                      <dd className="mt-1 text-xs text-muted">Usually works {DAYS.filter((d) => pp.available_days.includes(d.key)).map((d) => d.label).join(', ')}</dd>
                    )}
                  </div>
                  <div>
                    <dt className="font-semibold">Work history</dt>
                    <dd className="flex flex-wrap gap-x-4 text-ink-soft">
                      <span className="inline-flex items-center gap-1"><CalendarCheck className="size-4 text-muted" />{t?.completed_as_provider ?? '…'} completed on Sahaja</span>
                      <span className="inline-flex items-center gap-1"><Star className="size-4 text-muted" />
                        {t?.rating_as_provider?.count ? `${t.rating_as_provider.average} from ${t.rating_as_provider.count} review${t.rating_as_provider.count > 1 ? 's' : ''}` : 'No reviews yet'}
                      </span>
                      {pp && <span>{pp.experience_years} yrs experience (self-reported)</span>}
                    </dd>
                  </div>
                  <div>
                    <dt className="mb-1 font-semibold">Verification</dt>
                    <dd>{t ? <TrustChips t={t} /> : <span className="text-muted">Loading…</span>}</dd>
                  </div>
                  <div>
                    <dt className="mb-1 font-semibold">Credentials for this service</dt>
                    <dd>
                      {relevant.length ? (
                        <ul className="flex flex-col gap-1">
                          {relevant.map((c) => (
                            <li key={c.id} className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1 text-ink-soft"><FileBadge className="size-4 text-muted" />{c.title}</span>
                              <StatusBadge map={REVIEW_STATUS} status={c.status ?? 'pending'} />
                            </li>
                          ))}
                        </ul>
                      ) : <span className="text-muted">None submitted</span>}
                    </dd>
                  </div>
                </dl>

                {a.status === 'pending' && r.status === 'open' && (
                  <div className="mt-auto pt-5">
                    <Button className="w-full" onClick={() => setConfirmId(a.id)}>Select {p?.full_name.split(' ')[0]}</Button>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}

      <Modal
        open={!!chosen}
        onClose={() => setConfirmId(null)}
        title="Confirm your choice"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmId(null)}>Go back</Button>
            <Button loading={select.isPending} onClick={() => chosen && select.mutate(chosen.id)}>Select and create booking</Button>
          </>
        }
      >
        {chosen && (
          <div className="flex flex-col gap-3 text-sm text-ink-soft">
            <p>You are selecting <strong className="text-ink">{chosen.provider?.full_name}</strong> at <strong className="text-ink">{money(chosen.proposed_price)}</strong>.</p>
            <ul className="list-disc pl-5">
              <li>A booking is created and the provider is asked to confirm.</li>
              <li>Other applicants are told they were not selected.</li>
              <li>Payment is arranged directly between you and the provider.</li>
            </ul>
            <Badge tone="info">Applied {dateTime(chosen.created_at)}</Badge>
          </div>
        )}
      </Modal>
    </div>
  )
}
