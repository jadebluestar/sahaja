import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { Spinner } from '../../components/ui/Spinner'
import { Alert } from '../../components/ui/Alert'
import { AuthCard } from './AuthCard'

/** Landing point for email confirmation links and Google OAuth redirects. */
export function AuthCallback() {
  const navigate = useNavigate()
  const [failed, setFailed] = useState<string | null>(null)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const hash = new URLSearchParams(window.location.hash.slice(1))
    const err = params.get('error_description') ?? hash.get('error_description')
    if (err) { setFailed(err); return }

    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      if (session) navigate('/app', { replace: true })
    })
    const t = setTimeout(async () => {
      const { data } = await supabase.auth.getSession()
      if (data.session) navigate('/app', { replace: true })
      else setFailed('We could not finish signing you in on this device.')
    }, 2500)
    return () => { sub.subscription.unsubscribe(); clearTimeout(t) }
  }, [navigate])

  return (
    <AuthCard title={failed ? 'Almost there' : 'Signing you in'}>
      {failed ? (
        <Alert tone="warn" title={failed}>
          If you clicked an email confirmation link, your email is probably confirmed already. <Link to="/login" className="font-semibold underline">Sign in</Link> to continue.
        </Alert>
      ) : (
        <Spinner label="Finishing sign-in" />
      )}
    </AuthCard>
  )
}
