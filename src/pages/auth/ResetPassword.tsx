import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { supabase } from '../../lib/supabase'
import { resetPasswordSchema } from '../../lib/validation'
import { errorMessage } from '../../lib/errors'
import { Field, Input } from '../../components/ui/Field'
import { Button } from '../../components/ui/Button'
import { Alert } from '../../components/ui/Alert'
import { Spinner } from '../../components/ui/Spinner'
import { AuthCard } from './AuthCard'
import { useToast } from '../../components/ui/Toast'

type Values = z.infer<typeof resetPasswordSchema>

export function ResetPassword() {
  const navigate = useNavigate()
  const toast = useToast()
  const [ready, setReady] = useState<'checking' | 'ok' | 'invalid'>('checking')
  const [error, setError] = useState<string | null>(null)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(resetPasswordSchema) })

  useEffect(() => {
    // The recovery link signs the user in (PKCE code exchange happens automatically).
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' || session) setReady('ok')
    })
    const urlError = new URLSearchParams(window.location.search).get('error_description')
    const t = setTimeout(async () => {
      const { data } = await supabase.auth.getSession()
      setReady(data.session ? 'ok' : 'invalid')
    }, urlError ? 0 : 1500)
    return () => { sub.subscription.unsubscribe(); clearTimeout(t) }
  }, [])

  const onSubmit = handleSubmit(async ({ password }) => {
    setError(null)
    const { error } = await supabase.auth.updateUser({ password })
    if (error) { setError(errorMessage(error)); return }
    toast.success('Your password has been updated.')
    navigate('/app', { replace: true })
  })

  return (
    <AuthCard title="Choose a new password">
      {ready === 'checking' && <Spinner label="Checking your link" />}
      {ready === 'invalid' && (
        <Alert tone="bad" title="This link is invalid or has expired">
          Reset links can be used once, on the device where you requested them. <Link to="/forgot-password" className="font-semibold underline">Request a new link</Link>.
        </Alert>
      )}
      {ready === 'ok' && (
        <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
          {error && <Alert tone="bad">{error}</Alert>}
          <Field label="New password" htmlFor="password" error={errors.password?.message} hint="At least 8 characters, with a letter and a number.">
            <Input id="password" type="password" autoComplete="new-password" {...register('password')} invalid={!!errors.password} />
          </Field>
          <Field label="Confirm new password" htmlFor="confirmPassword" error={errors.confirmPassword?.message}>
            <Input id="confirmPassword" type="password" autoComplete="new-password" {...register('confirmPassword')} invalid={!!errors.confirmPassword} />
          </Field>
          <Button type="submit" size="lg" loading={isSubmitting}>Update password</Button>
        </form>
      )}
    </AuthCard>
  )
}
