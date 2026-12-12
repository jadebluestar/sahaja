import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { ShieldAlert } from 'lucide-react'
import { useAuth } from './AuthProvider'
import { FullPageSpinner } from '../components/ui/Spinner'
import { EmptyState } from '../components/ui/EmptyState'
import { LinkButton } from '../components/ui/Button'
import { useIdentity } from '../hooks/useIdentity'
import type { AccountType } from '../lib/types'

/** Customer/provider consoles. Admins are sent to their own console. */
export function RequireAuth({ children, allowUnonboarded = false }: { children: ReactNode; allowUnonboarded?: boolean }) {
  const { user, profile, isAdmin, accountType, loading } = useAuth()
  const location = useLocation()
  if (loading) return <FullPageSpinner />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  if (!profile) return <FullPageSpinner />
  if (isAdmin && !accountType) return <Navigate to="/admin" replace />
  if ((!profile.onboarded || !accountType) && !allowUnonboarded) return <Navigate to="/app/onboarding" replace />
  return <>{children}</>
}

/** Keeps each account inside its own console. */
export function RequireAccountType({ type, children }: { type: AccountType; children: ReactNode }) {
  const { accountType } = useAuth()
  if (accountType !== type) return <Navigate to={accountType ? `/app/${accountType}` : '/app/onboarding'} replace />
  return <>{children}</>
}

/** Providers must pass identity + face verification before using the provider console. */
export function RequireVerifiedProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const identity = useIdentity(user?.id)
  if (identity.isLoading) return <FullPageSpinner />
  if (!identity.verified) return <Navigate to="/app/provider/verify" replace />
  return <>{children}</>
}

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { user, isAdmin, loading } = useAuth()
  const location = useLocation()
  if (loading) return <FullPageSpinner />
  if (!user) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />
  if (!isAdmin) {
    return (
      <div className="container-page py-16">
        <EmptyState
          icon={ShieldAlert}
          title="You don't have access to this page"
          body="The admin console is only available to Sahaja administrators. Admin access is granted by the platform team and cannot be requested from the app."
          action={<LinkButton to="/app">Go to your dashboard</LinkButton>}
        />
      </div>
    )
  }
  return <>{children}</>
}

export function RedirectIfAuthed({ children }: { children: ReactNode }) {
  const { user, isAdmin, loading } = useAuth()
  const location = useLocation()
  if (loading) return <FullPageSpinner />
  if (user) {
    const from = (location.state as { from?: string } | null)?.from
    if (isAdmin) return <Navigate to="/admin" replace />
    return <Navigate to={from && from.startsWith('/app') ? from : '/app'} replace />
  }
  return <>{children}</>
}
