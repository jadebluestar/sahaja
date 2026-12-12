import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { fetchIsAdmin, fetchProfile } from '../api/profiles'
import type { AccountType, Mode, Profile } from '../lib/types'

type AuthState = {
  session: Session | null
  user: User | null
  profile: Profile | null
  isAdmin: boolean
  loading: boolean
  /** Fixed at sign-up. null for admins and for users who have not chosen yet. */
  accountType: AccountType | null
  /** Console the user belongs to (same as accountType, defaulting to customer). */
  mode: Mode
  refreshProfile: () => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [sessionLoading, setSessionLoading] = useState(true)
  const qc = useQueryClient()

  useEffect(() => {
    let active = true
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      setSession(data.session)
      setSessionLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s)
      setSessionLoading(false)
      if (event === 'SIGNED_OUT') qc.clear()
    })
    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
  }, [qc])

  const userId = session?.user.id
  const profileQ = useQuery({
    queryKey: ['profile', userId],
    queryFn: () => fetchProfile(userId!),
    enabled: !!userId,
    staleTime: 60_000,
  })
  // Admin status is always read from the database (user_roles via RLS), never from the client.
  const adminQ = useQuery({
    queryKey: ['is-admin', userId],
    queryFn: fetchIsAdmin,
    enabled: !!userId,
    staleTime: 5 * 60_000,
  })

  const refreshProfile = useCallback(async () => {
    await qc.invalidateQueries({ queryKey: ['profile', userId] })
  }, [qc, userId])

  const signOut = useCallback(async () => {
    await supabase.auth.signOut()
    qc.clear()
  }, [qc])

  const value = useMemo<AuthState>(
    () => ({
      session,
      user: session?.user ?? null,
      profile: profileQ.data ?? null,
      isAdmin: adminQ.data === true,
      loading: sessionLoading || (!!userId && (profileQ.isLoading || adminQ.isLoading)),
      accountType: (profileQ.data?.account_type as AccountType | null | undefined) ?? null,
      mode: (profileQ.data?.account_type as Mode | null | undefined) ?? 'customer',
      refreshProfile,
      signOut,
    }),
    [session, sessionLoading, userId, profileQ.data, profileQ.isLoading, adminQ.data, adminQ.isLoading, refreshProfile, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}

/** For pages inside RequireAuth: user and profile are guaranteed. */
export function useSessionUser() {
  const a = useAuth()
  if (!a.user || !a.profile) throw new Error('useSessionUser used outside a protected route')
  return { ...a, user: a.user, profile: a.profile }
}
