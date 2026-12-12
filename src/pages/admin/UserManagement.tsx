import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Search, Users } from 'lucide-react'
import { fetchUsers, setAccountStatus } from '../../api/admin'
import { PageHeader } from '../../components/ui/PageHeader'
import { Input } from '../../components/ui/Field'
import { Button } from '../../components/ui/Button'
import { Badge, DemoBadge } from '../../components/ui/Badge'
import { EmptyState } from '../../components/ui/EmptyState'
import { Spinner } from '../../components/ui/Spinner'
import { ReasonDialog } from '../../components/domain/ReasonDialog'
import { useToast } from '../../components/ui/Toast'
import { useAuth } from '../../auth/AuthProvider'
import { dateTime } from '../../lib/format'

export function UserManagement() {
  const [search, setSearch] = useState('')
  const [target, setTarget] = useState<{ id: string; name: string; to: 'active' | 'suspended' } | null>(null)
  const qc = useQueryClient()
  const toast = useToast()
  const { user } = useAuth()
  const q = useQuery({ queryKey: ['admin', 'users', search], queryFn: () => fetchUsers(search) })
  return (
    <div>
      <PageHeader title="Users" description="Suspend or reactivate accounts. Every change is recorded in the audit log with a reason." />
      <div className="relative mb-4 max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
        <Input aria-label="Search users" placeholder="Search by name or email" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      {q.isLoading ? <Spinner /> : q.data?.length ? (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b border-line bg-canvas text-left text-xs uppercase tracking-wider text-muted">
              <tr><th className="px-4 py-2.5">User</th><th className="px-4 py-2.5">Area</th><th className="px-4 py-2.5">Roles</th><th className="px-4 py-2.5">Joined</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5"><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {q.data.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{u.full_name || '—'} {u.is_demo && <DemoBadge />}</p>
                    <p className="text-muted">{u.email}{!u.email_confirmed && <span className="text-warn-700"> · unconfirmed</span>}</p>
                  </td>
                  <td className="px-4 py-3">{u.area ?? '—'}</td>
                  <td className="px-4 py-3"><div className="flex flex-wrap gap-1">{u.is_admin && <Badge tone="info">Admin</Badge>}{u.is_provider && <Badge tone="blush">Provider</Badge>}<Badge>Customer</Badge></div></td>
                  <td className="px-4 py-3 text-muted">{dateTime(u.created_at)}</td>
                  <td className="px-4 py-3">{u.account_status === 'active' ? <Badge tone="ok">Active</Badge> : <Badge tone="bad">Suspended</Badge>}</td>
                  <td className="px-4 py-3 text-right">
                    {u.id !== user?.id && (u.account_status === 'active'
                      ? <Button size="sm" variant="danger" onClick={() => setTarget({ id: u.id, name: u.full_name, to: 'suspended' })}>Suspend</Button>
                      : <Button size="sm" variant="secondary" onClick={() => setTarget({ id: u.id, name: u.full_name, to: 'active' })}>Reactivate</Button>)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <EmptyState icon={Users} title="No users found" />}
      <ReasonDialog
        open={!!target}
        onClose={() => setTarget(null)}
        title={target?.to === 'suspended' ? `Suspend ${target?.name}?` : `Reactivate ${target?.name}?`}
        description={target?.to === 'suspended' ? 'They will not be able to post, apply or book until reactivated.' : 'They will regain full access.'}
        confirmLabel={target?.to === 'suspended' ? 'Suspend account' : 'Reactivate account'}
        danger={target?.to === 'suspended'}
        onConfirm={async (reason) => {
          await setAccountStatus(target!.id, target!.to, reason)
          qc.invalidateQueries({ queryKey: ['admin'] })
          toast.success(target!.to === 'suspended' ? 'Account suspended.' : 'Account reactivated.')
        }}
      />
    </div>
  )
}
