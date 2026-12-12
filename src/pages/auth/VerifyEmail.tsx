import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { MailCheck } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { env } from '../../lib/env'
import { errorMessage } from '../../lib/errors'
import { Button } from '../../components/ui/Button'
import { Alert } from '../../components/ui/Alert'
import { AuthCard } from './AuthCard'

export function VerifyEmail() {
  const [params] = useSearchParams()
  const email = params.get('email') ?? ''
  const [status, setStatus] = useState<{ tone: 'ok' | 'bad'; msg: string } | null>(null)
  const [busy, setBusy] = useState(false)
  return (
    <AuthCard title="Check your email" footer={<Link to="/login" className="link">Back to sign in</Link>}>
      <div className="flex flex-col gap-4">
        <MailCheck className="size-10 text-rose-700" aria-hidden />
        <p className="text-ink-soft">
          We sent a confirmation link{email ? <> to <strong className="text-ink">{email}</strong></> : ''}. Open it on this device to finish creating your account.
        </p>
        <p className="text-sm text-muted">Can't find it? Check your spam folder. Links expire after 24 hours.</p>
        {status && <Alert tone={status.tone}>{status.msg}</Alert>}
        {email && (
          <Button
            variant="secondary"
            loading={busy}
            onClick={async () => {
              setBusy(true)
              const { error } = await supabase.auth.resend({ type: 'signup', email, options: { emailRedirectTo: `${env.siteUrl}/auth/callback` } })
              setBusy(false)
              setStatus(error ? { tone: 'bad', msg: errorMessage(error) } : { tone: 'ok', msg: 'A new confirmation link has been sent.' })
            }}
          >
            Resend confirmation email
          </Button>
        )}
      </div>
    </AuthCard>
  )
}
