import { useQuery } from '@tanstack/react-query'
import { BadgeCheck, BriefcaseBusiness, FileBadge, Mail, Phone, Star, UserCheck, type LucideIcon } from 'lucide-react'
import { fetchTrust } from '../../api/profiles'
import type { TrustSummary } from '../../lib/types'

type Indicator = { key: string; icon: LucideIcon; label: string; meaning: string; achieved: boolean; pending?: string }

/**
 * Each badge states exactly what was checked. No badge implies a background check,
 * and no combination is described as "fully verified".
 */
export function trustIndicators(t: TrustSummary, forProvider: boolean): Indicator[] {
  const id = t.identity
  const list: Indicator[] = [
    {
      key: 'email', icon: Mail, label: 'Email verified', achieved: !!t.email_verified,
      meaning: 'Confirmed they control this email address by clicking a verification link.',
    },
    {
      key: 'phone', icon: Phone, label: 'Phone verified', achieved: !!t.phone_verified,
      meaning: 'Confirmed they control this phone number with an SMS one-time code.',
    },
    {
      key: 'identity', icon: UserCheck,
      label: id?.method === 'automated_face_match' ? 'ID + live face check passed'
        : id?.method === 'third_party' ? 'Identity check approved' : 'Identity check approved (manual review)',
      achieved: id?.status === 'approved',
      pending: id?.status === 'pending' ? 'Identity check awaiting review' : undefined,
      meaning: id?.method === 'automated_face_match'
        ? 'A live selfie, taken with a liveness check, was matched against a live photo of a government ID. In this demo build the face match is simulated. This is not a criminal background check.'
        : id?.method === 'third_party'
        ? 'An identity-verification provider confirmed a government ID. This is not a criminal background check.'
        : 'A Sahaja reviewer manually checked a government ID document against the name given. This is not a criminal background check.',
    },
  ]
  if (forProvider) {
    list.push(
      {
        key: 'credentials', icon: FileBadge,
        label: t.credentials_approved === 1 ? '1 skill credential reviewed' : `${t.credentials_approved} skill credentials reviewed`,
        achieved: t.credentials_approved > 0,
        pending: t.credentials_pending > 0 ? `${t.credentials_pending} credential${t.credentials_pending > 1 ? 's' : ''} awaiting review` : undefined,
        meaning: 'Sahaja reviewed and approved an uploaded certificate, licence or work sample. Each approval applies only to the service it was submitted for.',
      },
      {
        key: 'history', icon: BriefcaseBusiness,
        label: `${t.completed_as_provider} completed booking${t.completed_as_provider === 1 ? '' : 's'}`,
        achieved: t.completed_as_provider > 0,
        meaning: 'Bookings on Sahaja where the customer confirmed the work was completed.',
      },
    )
  }
  return list
}

export function TrustPanel({ userId, forProvider = true, title = 'Trust and verification' }: { userId: string; forProvider?: boolean; title?: string }) {
  const q = useQuery({ queryKey: ['trust', userId], queryFn: () => fetchTrust(userId) })
  if (!q.data) return <div className="card h-40 animate-pulse bg-canvas" aria-busy />
  const t = q.data
  const rating = forProvider ? t.rating_as_provider : t.rating_as_customer
  return (
    <div className="card p-5">
      <h3 className="mb-3 text-base font-semibold">{title}</h3>
      <ul className="flex flex-col gap-3">
        {trustIndicators(t, forProvider).map((i) => (
          <li key={i.key} className="flex gap-3">
            <i.icon className={`mt-0.5 size-[18px] shrink-0 ${i.achieved ? 'text-ok-700' : 'text-line-strong'}`} aria-hidden />
            <div>
              <p className={`text-sm font-semibold ${i.achieved ? 'text-ink' : 'text-muted'}`}>
                {i.achieved ? i.label : i.pending ?? `Not yet: ${i.label.replace(/^\d+ /, '').toLowerCase()}`}
              </p>
              <p className="text-xs text-muted">{i.meaning}</p>
            </div>
          </li>
        ))}
        <li className="flex gap-3">
          <Star className={`mt-0.5 size-[18px] shrink-0 ${rating?.count ? 'text-ok-700' : 'text-line-strong'}`} aria-hidden />
          <div>
            <p className={`text-sm font-semibold ${rating?.count ? 'text-ink' : 'text-muted'}`}>
              {rating?.count ? `${rating.average} average from ${rating.count} review${rating.count > 1 ? 's' : ''}` : 'No reviews yet'}
            </p>
            <p className="text-xs text-muted">Reviews can only be left by the other party after a completed booking.</p>
          </div>
        </li>
        {forProvider && t.repeat_customers > 0 && (
          <li className="flex gap-3">
            <BadgeCheck className="mt-0.5 size-[18px] shrink-0 text-ok-700" aria-hidden />
            <div>
              <p className="text-sm font-semibold">{t.repeat_customers} repeat customer{t.repeat_customers > 1 ? 's' : ''}</p>
              <p className="text-xs text-muted">Customers who completed more than one booking with this provider.</p>
            </div>
          </li>
        )}
      </ul>
    </div>
  )
}

/** Compact, achieved-only badges for cards and comparison rows. */
export function TrustChips({ t, forProvider = true }: { t: TrustSummary; forProvider?: boolean }) {
  const achieved = trustIndicators(t, forProvider).filter((i) => i.achieved)
  if (!achieved.length) return <p className="text-xs text-muted">No verification checks completed yet.</p>
  return (
    <ul className="flex flex-wrap gap-1.5">
      {achieved.map((i) => (
        <li key={i.key} title={i.meaning} className="inline-flex items-center gap-1 rounded border border-ok-700/20 bg-ok-50 px-2 py-0.5 text-xs font-semibold text-ok-700">
          <i.icon className="size-3.5" aria-hidden /> {i.label}
        </li>
      ))}
    </ul>
  )
}
