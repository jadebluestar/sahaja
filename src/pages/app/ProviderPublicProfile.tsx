import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { CalendarDays, Flag, MapPin, Navigation, Ruler, UserX } from 'lucide-react'
import { fetchProfile, fetchReviewsFor } from '../../api/profiles'
import { fetchCredentialSummaries, fetchProviderDistance, fetchProviderProfile, fetchProviderServices } from '../../api/providers'
import { approxDistanceLabel, distanceBasisNote, useApproxLocation } from '../../lib/location'
import { PageHeader, Section } from '../../components/ui/PageHeader'
import { Avatar } from '../../components/ui/Avatar'
import { Badge, DemoBadge, StatusBadge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Spinner } from '../../components/ui/Spinner'
import { EmptyState } from '../../components/ui/EmptyState'
import { StarRating } from '../../components/ui/StarRating'
import { TrustPanel } from '../../components/domain/TrustBadges'
import { ReportDialog } from '../../components/domain/ReportDialog'
import { CREDENTIAL_TYPES, REVIEW_STATUS } from '../../lib/status'
import { clockTime, DAYS, dateTime, money } from '../../lib/format'
import { useSessionUser } from '../../auth/AuthProvider'

export function ProviderPublicProfile() {
  const { id = '' } = useParams()
  const { user, profile: me } = useSessionUser()
  const geo = useApproxLocation()
  const origin = geo.status === 'ready' && geo.location ? { lat: geo.location.lat, lng: geo.location.lng, area: null } : { lat: null, lng: null, area: me.area ?? null }
  const [reportOpen, setReportOpen] = useState(false)
  const profile = useQuery({ queryKey: ['profile', id], queryFn: () => fetchProfile(id) })
  const pp = useQuery({ queryKey: ['provider-profile', id], queryFn: () => fetchProviderProfile(id) })
  const services = useQuery({ queryKey: ['provider-services', id], queryFn: () => fetchProviderServices(id) })
  const creds = useQuery({ queryKey: ['credential-summaries', id], queryFn: () => fetchCredentialSummaries(id) })
  const reviews = useQuery({ queryKey: ['reviews-for', id], queryFn: () => fetchReviewsFor(id) })
  const distance = useQuery({
    queryKey: ['provider-distance', id, origin],
    queryFn: () => fetchProviderDistance(id, origin),
    enabled: id !== user.id && (origin.lat != null || !!origin.area),
  })

  if (profile.isLoading || pp.isLoading) return <Spinner />
  if (!profile.data || !pp.data) {
    return <EmptyState icon={UserX} title="Provider not found" body="This person doesn't have a provider profile." />
  }
  const p = profile.data
  const prov = pp.data
  const providerReviews = (reviews.data ?? []).filter((r) => r.reviewer_role === 'customer')

  return (
    <div>
      <PageHeader back={{ to: '/app/customer/providers', label: 'Find providers' }} title="Provider profile" />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div>
          <section className="card mb-6 p-5">
            <div className="flex items-start gap-4">
              <Avatar name={p.full_name} path={p.avatar_path} size={72} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-bold">{p.full_name}</h2>
                  {p.is_demo && <DemoBadge />}
                  {p.account_status === 'suspended' && <Badge tone="bad">Unavailable</Badge>}
                </div>
                <p className="text-ink-soft">{prov.headline}</p>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                  {p.area && <span className="inline-flex items-center gap-1"><MapPin className="size-4" />{p.area}</span>}
                  {id !== user.id && (
                    <span className="inline-flex items-center gap-1" title="Straight-line distance, not road distance">
                      <Navigation className="size-4" />
                      {approxDistanceLabel(distance.data?.km ?? null) ?? (origin.lat == null && !origin.area ? 'Set your area to see distance' : distance.isLoading ? 'Working out distance…' : 'Distance unavailable')}
                      {distance.data?.basis && <span className="text-muted/80">· {distanceBasisNote(distance.data.basis)}</span>}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1"><Ruler className="size-4" />Works within {prov.service_radius_km} km</span>
                  <span>{prov.experience_years} year{prov.experience_years === 1 ? '' : 's'} experience</span>
                </div>
              </div>
            </div>
            {prov.about && <p className="mt-4 whitespace-pre-line text-ink-soft">{prov.about}</p>}
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4 text-sm">
              <CalendarDays className="size-4 text-muted" />
              {prov.is_accepting_work ? (
                <>
                  <span>Available</span>
                  {DAYS.filter((d) => prov.available_days.includes(d.key)).map((d) => <Badge key={d.key}>{d.label}</Badge>)}
                  {prov.available_from && prov.available_until && <span className="text-muted">{clockTime(prov.available_from)} – {clockTime(prov.available_until)}</span>}
                </>
              ) : (
                <span className="text-muted">Not accepting new work right now</span>
              )}
            </div>
          </section>

          <Section title="Services offered">
            {services.data?.length ? (
              <ul className="grid gap-3 sm:grid-cols-2">
                {services.data.map((s) => (
                  <li key={s.id} className="card p-4">
                    <p className="font-semibold">{s.category?.name}</p>
                    {s.description && <p className="mt-1 text-sm text-ink-soft">{s.description}</p>}
                    {s.skills.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{s.skills.map((k) => <Badge key={k} tone="blush">{k}</Badge>)}</div>}
                    {s.rate_hint != null && <p className="mt-2 text-sm text-muted">Usually around {money(s.rate_hint)}</p>}
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted">No services listed yet.</p>}
          </Section>

          <Section title="Credentials" description="Documents are private. You see only the title and Sahaja's review status.">
            {creds.data?.length ? (
              <ul className="card divide-y divide-line">
                {creds.data.map((c) => (
                  <li key={c.id} className="flex items-start justify-between gap-3 px-4 py-3">
                    <div>
                      <p className="font-semibold">{c.title}</p>
                      <p className="text-sm text-muted">
                        {CREDENTIAL_TYPES[c.credential_type ?? ''] ?? c.credential_type}{c.issuer ? ` · ${c.issuer}` : ''}{c.category?.name ? ` · for ${c.category.name}` : ''}
                      </p>
                    </div>
                    <StatusBadge map={REVIEW_STATUS} status={c.status ?? 'pending'} />
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted">No credentials submitted.</p>}
          </Section>

          <Section title={`Reviews from customers${providerReviews.length ? ` (${providerReviews.length})` : ''}`}>
            {providerReviews.length ? (
              <ul className="flex flex-col gap-3">
                {providerReviews.map((r) => (
                  <li key={r.id} className="card p-4">
                    <StarRating value={r.rating} size={16} />
                    {r.comment && <p className="mt-1 text-ink-soft">{r.comment}</p>}
                    <p className="mt-1 text-xs text-muted">{r.reviewer?.full_name} · {dateTime(r.created_at)}</p>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted">No reviews yet.</p>}
          </Section>
        </div>
        <aside className="flex flex-col gap-4">
          <TrustPanel userId={id} />
          {id !== user.id && (
            <Button variant="ghost" icon={<Flag className="size-4" />} onClick={() => setReportOpen(true)}>Report this provider</Button>
          )}
        </aside>
      </div>
      <ReportDialog open={reportOpen} onClose={() => setReportOpen(false)} reportedUserId={id} subject={p.full_name} />
    </div>
  )
}
