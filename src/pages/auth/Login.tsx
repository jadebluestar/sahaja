import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { supabase } from '../../lib/supabase'
import { env } from '../../lib/env'
import { signInSchema } from '../../lib/validation'
import { errorMessage } from '../../lib/errors'
import { Field, Input } from '../../components/ui/Field'
import { Button } from '../../components/ui/Button'
import { Alert } from '../../components/ui/Alert'
import { AuthCard, Divider, GoogleButton } from './AuthCard'
import { signInWithGoogle } from './oauth'

type Values = z.infer<typeof signInSchema>

export function Login() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from
  const [error, setError] = useState<string | null>(null)
  const [unconfirmed, setUnconfirmed] = useState<string | null>(null)
  const [googleBusy, setGoogleBusy] = useState(false)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(signInSchema) })

  const onSubmit = handleSubmit(async ({ email, password }) => {
    setError(null)
    setUnconfirmed(null)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      if (error.code === 'email_not_confirmed' || /not confirmed/i.test(error.message)) {
        setUnconfirmed(email)
        return
      }
      setError(error.code === 'invalid_credentials' ? t('auth.incorrect') : errorMessage(error))
      return
    }
    navigate(from && from.startsWith('/app') ? from : '/app', { replace: true })
  })

  return (
    <AuthCard
      title={t('auth.loginTitle')}
      subtitle={t('auth.loginSubtitle')}
      footer={<>{t('auth.newHere')} <Link to="/register" className="link">{t('auth.createAccount')}</Link></>}
    >
      {env.googleAuthEnabled && (
        <>
          <GoogleButton
            loading={googleBusy}
            onClick={async () => {
              setGoogleBusy(true)
              try { await signInWithGoogle() } catch (e) { setError(errorMessage(e)); setGoogleBusy(false) }
            }}
          />
          <Divider />
        </>
      )}
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        {error && <Alert tone="bad">{error}</Alert>}
        {unconfirmed && (
          <Alert tone="warn" title={t('auth.confirmFirst')}>
            {t('auth.confirmSent', { email: unconfirmed })}{' '}
            <Link to={`/verify-email?email=${encodeURIComponent(unconfirmed)}`} className="font-semibold underline">{t('auth.resend')}</Link>
          </Alert>
        )}
        <Field label={t('auth.email')} htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" {...register('email')} invalid={!!errors.email} />
        </Field>
        <Field label={t('auth.password')} htmlFor="password" error={errors.password?.message}>
          <Input id="password" type="password" autoComplete="current-password" {...register('password')} invalid={!!errors.password} />
        </Field>
        <div className="-mt-1 text-right">
          <Link to="/forgot-password" className="text-sm font-semibold text-rose-700 hover:underline">{t('auth.forgot')}</Link>
        </div>
        <Button type="submit" size="lg" loading={isSubmitting}>{t('auth.signIn')}</Button>
      </form>
    </AuthCard>
  )
}
