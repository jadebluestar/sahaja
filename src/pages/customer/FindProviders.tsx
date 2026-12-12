import { Link, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { BriefcaseBusiness, FileBadge, LocateFixed, MapPin, Navigation, Star, UserCheck, Users, X } from 'lucide-react'
import { useSessionUser } from '../../auth/AuthProvider'
import { searchProviders } from '../../api/providers'
import { PageHeader } from '../../components/ui/PageHeader'
import { Input, Select } from '../../components/ui/Field'
import { AreaSelect, CategorySelect } from '../../components/domain/Pickers'
import { Avatar } from '../../components/ui/Avatar'
import { Badge, DemoBadge } from '../../components/ui/Badge'
import { EmptyState } from '../../components/ui/EmptyState'
import { Spinner } from '../../components/ui/Spinner'
import { Alert } from '../../components/ui/Alert'
import { DAYS } from '../../lib/format'
import { approxDistanceLabel, distanceBasisNote, LOCATION_MESSAGES, useApproxLocation } from '../../lib/location'
import { Button } from '../../components/ui/Button'
import { errorMessage } from '../../lib/errors'
import type { ProviderSearchResult } from '../../lib/types'

export function ProviderRow({ p }: { p: ProviderSearchResult }) {
  const dist = approxDistanceLabel(p.distance_km)
  const note = distanceBasisNote(p.distance_basis as 'location' | 'area' | null)
  return (
    <li>
      <Link to={`/app/providers/${p.user_id}`} className="flex gap-3 px-4 py-4 hover:bg-canvas">
        <Avatar name={p.full_name} path={p.avatar_path} size={48} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold">{p.full_name}</p>
            {p.is_demo && <DemoBadge />}
            {!p.is_accepting_work && <Badge>Not taking work</Badge>}
          </div>
          <p className="truncate text-sm text-ink-soft">{p.headline}</p>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
            {p.area && <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" />{p.area}</span>}
            <span className="inline-flex items-center gap-1" title={note ?? undefined}>
              <Navigation className="size-3.5" />{dist ? <>{dist}{note && <span className="text-muted/80"> · {note}</span>}</> : 'Distance unavailable'}
            </span>
            <span className="inline-flex items-center gap-1"><BriefcaseBusiness className="size-3.5" />{p.completed_count} completed</span>
            {p.avg_rating != null && <span className="inline-flex items-center gap-1"><Star className="size-3.5" />{p.avg_rating} ({p.review_count})</span>}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {p.identity_approved && <Badge tone="ok" icon={<UserCheck className="size-3" />} title="A government ID was checked. Not a background check.">Identity check approved</Badge>}
            {p.approved_credentials > 0 && <Badge tone="ok" icon={<FileBadge className="size-3" />} title="Credentials reviewed by Sahaja for specific services.">{p.approved_credentials} credential{p.approved_credentials > 1 ? 's' : ''} reviewed</Badge>}
            {p.categories.slice(0, 3).map((c) => <Badge key={c} tone="blush">{c}</Badge>)}
          </div>
        </div>
      </Link>
    </li>
  )
}

export function FindProviders() {
  const { profile } = useSessionUser()
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const category = params.get('category') ?? ''
  const area = params.has('area') ? params.get('area') ?? '' : profile.area ?? ''
  const maxKm = params.get('km') ?? ''
  const day = params.get('day') ?? ''
  const availableOnly = params.get('available') !== '0'
  const sort = params.get('sort') === 'name' ? 'name' : 'distance'
  const geo = useApproxLocation()
  const usingDevice = geo.status === 'ready' && !!geo.location
  const hasOrigin = usingDevice || !!area

  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params)
    next.set(k, v)
    setParams(next, { replace: true })
  }

  const q = useQuery({
    queryKey: ['providers', 'search', query, category, area, maxKm, day, availableOnly, sort, usingDevice ? geo.location : null],
    queryFn: () => searchProviders({
      query, category: category || null, area: area || null, maxKm: maxKm ? Number(maxKm) : null, day: day || null, availableOnly, sort,
      lat: usingDevice ? geo.location!.lat : null, lng: usingDevice ? geo.location!.lng : null,
    }),
  })

  return (
    <div>
      <PageHeader title="Find providers" description="Filter by what matters to you. Sort by nearest or by name — no hidden ranking." />
      <div className="card mb-6 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="sm:col-span-2 lg:col-span-3">
          <label htmlFor="pq" className="label">Name or skill</label>
          <Input id="pq" defaultValue={query} placeholder="e.g. wiring, English, gardening" onChange={(e) => set('q', e.target.value)} />
        </div>
        <div>
          <label htmlFor="pcat" className="label">Category</label>
          <CategorySelect id="pcat" allowGroups placeholder="All categories" value={category} onChange={(e) => set('category', e.target.value)} />
        </div>
        <div>
          <label htmlFor="parea" className="label">Near</label>
          {usingDevice ? (
            <div className="flex h-[42px] items-center justify-between gap-2 rounded-md border border-line-strong bg-canvas px-3 text-[15px]">
              <span className="inline-flex items-center gap-2"><LocateFixed className="size-4 text-rose-700" aria-hidden />Your current location (approx.)</span>
              <button type="button" onClick={geo.clear} className="rounded p-1 text-muted hover:text-ink" aria-label="Stop using my location"><X className="size-4" /></button>
            </div>
          ) : (
            <AreaSelect id="parea" placeholder="Anywhere in Belagavi" value={area} onChange={(e) => set('area', e.target.value)} />
          )}
        </div>
        <div>
          <label htmlFor="pkm" className="label">Approximate distance</label>
          <Select id="pkm" value={maxKm} onChange={(e) => set('km', e.target.value)} disabled={!hasOrigin}>
            <option value="">Any distance</option>
            <option value="2">Within 2 km</option>
            <option value="5">Within 5 km</option>
            <option value="10">Within 10 km</option>
          </Select>
        </div>
        <div>
          <label htmlFor="pday" className="label">Available on</label>
          <Select id="pday" value={day} onChange={(e) => set('day', e.target.value)}>
            <option value="">Any day</option>
            {DAYS.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}
          </Select>
        </div>
        <div>
          <label htmlFor="psort" className="label">Sort by</label>
          <Select id="psort" value={sort} onChange={(e) => set('sort', e.target.value)}>
            <option value="distance" disabled={!hasOrigin}>Nearest first{hasOrigin ? '' : ' (choose a location)'}</option>
            <option value="name">Name (A–Z)</option>
          </Select>
        </div>
        <div className="flex flex-col justify-end gap-1 sm:col-span-2 lg:col-span-3">
          {!usingDevice && (
            <div>
              <Button type="button" variant="secondary" size="sm" icon={<LocateFixed className="size-4" />} loading={geo.status === 'locating'} onClick={() => void geo.request()}>
                Use my current location
              </Button>
            </div>
          )}
          {(geo.status === 'denied' || geo.status === 'unavailable' || geo.status === 'unsupported') && (
            <p className="text-sm text-warn-700" role="status">{LOCATION_MESSAGES[geo.status]}</p>
          )}
          <p className="text-xs text-muted">
            Distances are approximate straight-line distances, not road or travel distance. Your location is only used for this search and is never saved or shown to providers.
          </p>
        </div>
        <label className="flex items-center gap-2 self-end pb-2.5 text-[15px]">
          <input type="checkbox" className="size-4 accent-rose-600" checked={availableOnly} onChange={(e) => set('available', e.target.checked ? '1' : '0')} />
          Only providers accepting work
        </label>
      </div>
      {q.isError && <Alert tone="bad">{errorMessage(q.error)}</Alert>}
      {q.isLoading ? <Spinner /> : q.data?.length ? (
        <>
          <p className="mb-2 text-sm text-muted">{q.data.length} provider{q.data.length > 1 ? 's' : ''}</p>
          <ul className="card divide-y divide-line">{q.data.map((p) => <ProviderRow key={p.user_id} p={p} />)}</ul>
        </>
      ) : (
        <EmptyState icon={Users} title="No providers match these filters" body="Try a wider distance or a different category. You can also post a request and let providers come to you." />
      )}
    </div>
  )
}
