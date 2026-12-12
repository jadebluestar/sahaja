import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, ClipboardList, Plus } from 'lucide-react'
import { useSessionUser } from '../../auth/AuthProvider'
import { fetchMyRequests } from '../../api/requests'
import { PageHeader } from '../../components/ui/PageHeader'
import { LinkButton } from '../../components/ui/Button'
import { Segmented } from '../../components/ui/Segmented'
import { EmptyState } from '../../components/ui/EmptyState'
import { Spinner } from '../../components/ui/Spinner'
import { RequestCard } from '../../components/domain/RequestCard'

type Tab = 'active' | 'draft' | 'done'
const tabStatuses: Record<Tab, string[]> = {
  active: ['open', 'assigned', 'in_progress'],
  draft: ['draft'],
  done: ['completed', 'cancelled'],
}

export function MyRequests() {
  const { user } = useSessionUser()
  const [tab, setTab] = useState<Tab>('active')
  const q = useQuery({ queryKey: ['my-requests', user.id], queryFn: () => fetchMyRequests(user.id) })
  const all = q.data ?? []
  const list = all.filter((r) => tabStatuses[tab].includes(r.status))
  return (
    <div>
      <PageHeader title="My requests" actions={<LinkButton to="/app/customer/requests/new" icon={<Plus className="size-4" />}>Post a request</LinkButton>} />
      <Segmented
        label="Request status"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'active', label: 'Active', count: all.filter((r) => tabStatuses.active.includes(r.status)).length },
          { value: 'draft', label: 'Drafts', count: all.filter((r) => r.status === 'draft').length },
          { value: 'done', label: 'Completed & cancelled', count: all.filter((r) => tabStatuses.done.includes(r.status)).length },
        ]}
      />
      {q.isLoading ? <Spinner /> : list.length ? (
        <div className="grid gap-3 md:grid-cols-2">
          {list.map((r) => {
            const pending = r.applications.filter((a) => a.status === 'pending').length
            return (
              <RequestCard
                key={r.id}
                r={r}
                to={`/app/customer/requests/${r.id}`}
                footer={r.status === 'open' && (
                  <Link to={`/app/customer/requests/${r.id}/applicants`} className="link inline-flex items-center gap-1 text-sm">
                    {pending ? `Compare ${pending} applicant${pending > 1 ? 's' : ''}` : 'No applicants yet'} <ArrowRight className="size-4" />
                  </Link>
                )}
              />
            )
          })}
        </div>
      ) : (
        <EmptyState icon={ClipboardList} title="Nothing here yet" body="Post a request to get help from people nearby." action={<LinkButton to="/app/customer/requests/new" size="sm">Post a request</LinkButton>} />
      )}
    </div>
  )
}
