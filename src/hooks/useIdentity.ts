import { useQuery } from '@tanstack/react-query'
import { fetchMyIdentityChecks } from '../api/credentials'

export type IdentityState = 'none' | 'pending' | 'approved' | 'rejected' | 'expired'

/** Latest identity check for a user and what it means for access. */
export function useIdentity(userId: string | undefined) {
  const q = useQuery({
    queryKey: ['identity-checks', userId],
    queryFn: () => fetchMyIdentityChecks(userId!),
    enabled: !!userId,
    staleTime: 30_000,
  })
  const latest = q.data?.[0] ?? null
  let state: IdentityState = 'none'
  if (latest) {
    const expired = latest.status === 'approved' && !!latest.expires_at && new Date(latest.expires_at) <= new Date()
    state = expired ? 'expired' : (latest.status as IdentityState)
  }
  return { ...q, latest, state, verified: state === 'approved' }
}
