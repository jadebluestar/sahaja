import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { useSessionUser } from '../../auth/AuthProvider'
import { useMyProvider, useOpenRequests } from '../../hooks/useProvider'
import { useCategories } from '../../hooks/useReference'
import { PageHeader } from '../../components/ui/PageHeader'
import { Input, Select } from '../../components/ui/Field'
import { AreaSelect, CategorySelect } from '../../components/domain/Pickers'
import { RequestCard } from '../../components/domain/RequestCard'
import { EmptyState } from '../../components/ui/EmptyState'
import { Spinner } from '../../components/ui/Spinner'
import { Alert } from '../../components/ui/Alert'
import { LinkButton } from '../../components/ui/Button'
import { todayISO } from '../../lib/format'
import { errorMessage } from '../../lib/errors'

export function NearbyRequests() {
  const { user, profile } = useSessionUser()
  const { profile: pp, categoryIds, services } = useMyProvider(user.id)
  const { all } = useCategories()
  const [mine, setMine] = useState(true)
  const [category, setCategory] = useState('')
  const [area, setArea] = useState('')
  const [withinRadius, setWithinRadius] = useState(true)
  const [dateFrom, setDateFrom] = useState(todayISO())
  const [dateTo, setDateTo] = useState('')
  const [maxDuration, setMaxDuration] = useState('')
  const [minBudget, setMinBudget] = useState('')
  const [skill, setSkill] = useState('')

  const categoryFilter = useMemo(() => {
    if (category) {
      const children = all.filter((c) => c.parent_id === category).map((c) => c.id)
      return children.length ? children : [category]
    }
    return mine && categoryIds.length ? categoryIds : null
  }, [category, all, mine, categoryIds])

  const radius = withinRadius && !area ? pp.data?.service_radius_km ?? null : null
  const q = useOpenRequests(
    user.id,
    {
      categoryIds: categoryFilter, area: area || null, dateFrom: dateFrom || null, dateTo: dateTo || null,
      maxDuration: maxDuration ? Number(maxDuration) : null, minBudget: minBudget ? Number(minBudget) : null, skill: skill.trim() || null,
    },
    profile.area,
    radius,
  )
  const list = [...q.list].sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999) || a.preferred_date.localeCompare(b.preferred_date))

  return (
    <div>
      <PageHeader title="Find work" description="Open requests, filtered by the rules you choose. Sorted by approximate distance, then date." />
      {!pp.isLoading && !pp.data && (
        <Alert tone="info" className="mb-4" title="Create a provider profile to apply">
          You can browse requests now. <LinkButton to="/app/provider/profile" size="sm" className="ml-2">Create profile</LinkButton>
        </Alert>
      )}
      <div className="card mb-6 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap gap-x-6 gap-y-2">
          <label className="flex items-center gap-2 text-[15px]">
            <input type="checkbox" className="size-4 accent-rose-600" checked={mine} disabled={!!category || !services.data?.length} onChange={(e) => setMine(e.target.checked)} />
            Only services I offer {services.data && !services.data.length && <span className="text-sm text-muted">(add services first)</span>}
          </label>
          <label className="flex items-center gap-2 text-[15px]">
            <input type="checkbox" className="size-4 accent-rose-600" checked={withinRadius} disabled={!!area || !pp.data || !profile.area} onChange={(e) => setWithinRadius(e.target.checked)} />
            Within my {pp.data?.service_radius_km ?? ''} km radius of {profile.area ?? 'my area'}
          </label>
        </div>
        <div><label htmlFor="f-cat" className="label">Category</label><CategorySelect id="f-cat" allowGroups placeholder="Any category" value={category} onChange={(e) => setCategory(e.target.value)} /></div>
        <div><label htmlFor="f-area" className="label">Area</label><AreaSelect id="f-area" placeholder="Any area" value={area} onChange={(e) => setArea(e.target.value)} /></div>
        <div><label htmlFor="f-skill" className="label">Skill</label><Input id="f-skill" placeholder="Exact skill, e.g. Wiring" value={skill} onChange={(e) => setSkill(e.target.value)} /></div>
        <div><label htmlFor="f-budget" className="label">Minimum budget (₹)</label><Input id="f-budget" type="number" min={0} value={minBudget} onChange={(e) => setMinBudget(e.target.value)} /></div>
        <div><label htmlFor="f-from" className="label">From date</label><Input id="f-from" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} /></div>
        <div><label htmlFor="f-to" className="label">To date</label><Input id="f-to" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} /></div>
        <div>
          <label htmlFor="f-dur" className="label">Maximum duration</label>
          <Select id="f-dur" value={maxDuration} onChange={(e) => setMaxDuration(e.target.value)}>
            <option value="">Any</option><option value="1">Up to 1 hour</option><option value="2">Up to 2 hours</option><option value="4">Up to 4 hours</option><option value="8">Up to 8 hours</option>
          </Select>
        </div>
      </div>
      {q.isError && <Alert tone="bad">{errorMessage(q.error)}</Alert>}
      {q.isLoading ? <Spinner /> : list.length ? (
        <>
          <p className="mb-2 text-sm text-muted">{list.length} open request{list.length > 1 ? 's' : ''}</p>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {list.map((r) => <RequestCard key={r.id} r={r} to={`/app/provider/requests/${r.id}`} distanceKm={r.distanceKm} showStatus={false} />)}
          </div>
        </>
      ) : (
        <EmptyState icon={Search} title="No requests match these filters" body="Try turning off 'Only services I offer', widening the date range, or choosing a different area." />
      )}
    </div>
  )
}
