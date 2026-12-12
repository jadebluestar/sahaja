import { Link } from 'react-router-dom'
import { CalendarDays, Clock3, IndianRupee, MapPin } from 'lucide-react'
import { calendarDate, clockTime, distanceLabel, hours, money } from '../../lib/format'
import { REQUEST_STATUS } from '../../lib/status'
import { Badge, DemoBadge, StatusBadge } from '../ui/Badge'

type CardRequest = {
  id: string
  title: string
  area: string
  preferred_date: string
  start_time: string
  duration_hours: number
  budget_amount: number
  budget_type: string
  status: string
  is_demo: boolean
  required_skills?: string[]
  description?: string
  category?: { name: string; requires_credential?: boolean } | null
}

export function RequestCard({ r, to, distanceKm, showStatus = true, footer }: {
  r: CardRequest; to: string; distanceKm?: number | null; showStatus?: boolean; footer?: React.ReactNode
}) {
  const dist = distanceLabel(distanceKm)
  return (
    <article className="card flex flex-col gap-3 p-4 transition-colors hover:border-line-strong">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-rose-700">{r.category?.name}</p>
          <h3 className="mt-0.5 text-[17px] font-semibold leading-snug">
            <Link to={to} className="hover:underline">{r.title}</Link>
          </h3>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          {showStatus && <StatusBadge map={REQUEST_STATUS} status={r.status} />}
          {r.is_demo && <DemoBadge />}
        </div>
      </div>
      {r.description && <p className="line-clamp-2 text-sm text-ink-soft">{r.description}</p>}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm text-ink-soft">
        <div className="flex items-center gap-1.5"><MapPin className="size-4 text-muted" aria-hidden /><dt className="sr-only">Area</dt><dd>{r.area}</dd></div>
        <div className="flex items-center gap-1.5"><CalendarDays className="size-4 text-muted" aria-hidden /><dt className="sr-only">Date</dt><dd>{calendarDate(r.preferred_date)}</dd></div>
        <div className="flex items-center gap-1.5"><Clock3 className="size-4 text-muted" aria-hidden /><dt className="sr-only">Time</dt><dd>{clockTime(r.start_time)} · {hours(Number(r.duration_hours))}</dd></div>
        <div className="flex items-center gap-1.5"><IndianRupee className="size-4 text-muted" aria-hidden /><dt className="sr-only">Budget</dt><dd className="font-semibold text-ink">{money(r.budget_amount)}{r.budget_type === 'hourly' ? '/hr' : ''}</dd></div>
      </dl>
      {(dist || r.category?.requires_credential || (r.required_skills && r.required_skills.length > 0)) && (
        <div className="flex flex-wrap gap-1.5">
          {dist && <Badge>{dist}</Badge>}
          {r.category?.requires_credential && <Badge tone="warn">Credential required</Badge>}
          {r.required_skills?.slice(0, 3).map((s) => <Badge key={s} tone="blush">{s}</Badge>)}
        </div>
      )}
      {footer}
    </article>
  )
}
