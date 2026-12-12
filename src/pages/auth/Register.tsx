import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { BriefcaseBusiness, ScanFace, Search } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { env } from '../../lib/env'
import { signUpSchema } from '../../lib/validation'
import { errorMessage } from '../../lib/errors'
import { Checkbox, Field, Input } from '../../components/ui/Field'
import { Button } from '../../components/ui/Button'
import { Alert } from '../../components/ui/Alert'
import type { AccountType } from '../../lib/types'
import { AuthCard, Divider, GoogleButton } from './AuthCard'
import { signInWithGoogle } from './oauth'

type Values = z.input<typeof signUpSchema>

/** Remembers the choice across the Google redirect, where no sign-up metadata can be sent. */
export const INITIAL_MODE_KEY = 'sahaja-initial-mode'

export function AccountTypePicker({ value, onChange, name = 'account-type' }: { value: AccountType | null; onChange: (t: AccountType) => void; name?: string }) {
  const { t } = useTranslation()
  const options = [
    { value: 'customer' as const, icon: Search, title: t('auth.typeCustomerTitle'), body: t('auth.typeCustomerBody'), active: 'border-rose-600 bg-blush-50' },
    { value: 'provider' as const, icon: BriefcaseBusiness, title: t('auth.typeProviderTitle'), body: t('auth.typeProviderBody'), active: 'border-teal-600 bg-teal-50' },
  ]
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {options.map((o) => (
        <label key={o.value} className={`card flex cursor-pointer flex-col gap-1.5 p-4 ${value === o.value ? o.active : 'hover:border-line-strong'}`}>
          <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="sr-only" />
          <o.icon className={`size-5 ${o.value === 'provider' ? 'text-teal-700' : 'text-rose-700'}`} aria-hidden />
          <span className="font-semibold">{o.title}</span>
          <span className="text-sm text-muted">{o.body}</span>
        </label>
      ))}
    </div>
  )
}

export function Register() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const initial = params.get('mode') === 'provider' ? 'provider' : params.get('mode') === 'customer' ? 'customer' : null
  const [accountType, setAccountType] = useState<AccountType | null>(initial)
  const [typeError, setTypeError] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [googleBusy, setGoogleBusy] = useState(false)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(signUpSchema) })

  const requireType = () => {
    if (!accountType) { setTypeError(true); return false }
    localStorage.setItem(INITIAL_MODE_KEY, accountType)
    return true
  }

  const onSubmit = handleSubmit(async (v) => {
    setError(null)
    if (!requireType()) return
    const { data, error } = await supabase.auth.signUp({
      email: v.email,
      password: v.password,
      // Display name and customer/provider choice only. Admin rights are never accepted from the browser.
      options: { data: { full_name: v.fullName.trim(), account_type: accountType }, emailRedirectTo: `${env.siteUrl}/auth/callback` },
    })
    if (error) {
      setError(error.code === 'user_already_exists' ? t('auth.exists') : errorMessage(error))
      return
    }
    if (data.session) navigate('/app/onboarding', { replace: true })
    else navigate(`/verify-email?email=${encodeURIComponent(v.email)}`, { replace: true })
  })

  return (
    <AuthCard
      title={t('auth.registerTitle')}
      subtitle={t('auth.registerSubtitle')}
      footer={<>{t('auth.already')} <Link to="/login" className="link">{t('auth.signIn')}</Link></>}
    >
      <fieldset className="mb-6">
        <legend className="label">{t('auth.typeLegend')}</legend>
        <AccountTypePicker value={accountType} onChange={(v) => { setAccountType(v); setTypeError(false) }} />
        {typeError && <p className="mt-1.5 text-sm font-medium text-bad-700">{t('auth.typeRequired')}</p>}
        <p className="mt-2 text-sm text-muted">{t('auth.typeLocked')}</p>
        {accountType === 'provider' && (
          <Alert tone="info" className="mt-3"><span className="inline-flex gap-2"><ScanFace className="mt-0.5 size-4 shrink-0" aria-hidden />{t('auth.providerNote')}</span></Alert>
        )}
      </fieldset>

      {env.googleAuthEnabled && (
        <>
          <GoogleButton
            label="Sign up with Google"
            loading={googleBusy}
            onClick={async () => {
              if (!requireType()) return
              setGoogleBusy(true)
              try { await signInWithGoogle() } catch (e) { setError(errorMessage(e)); setGoogleBusy(false) }
            }}
          />
          <Divider />
        </>
      )}
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        {error && <Alert tone="bad">{error}</Alert>}
        <Field label={t('auth.fullName')} htmlFor="fullName" error={errors.fullName?.message}>
          <Input id="fullName" autoComplete="name" {...register('fullName')} invalid={!!errors.fullName} />
        </Field>
        <Field label={t('auth.email')} htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" {...register('email')} invalid={!!errors.email} />
        </Field>
        <Field label={t('auth.password')} htmlFor="password" error={errors.password?.message} hint={t('auth.passwordHint')}>
          <Input id="password" type="password" autoComplete="new-password" {...register('password')} invalid={!!errors.password} />
        </Field>
        <Field label={t('auth.confirmPassword')} htmlFor="confirmPassword" error={errors.confirmPassword?.message}>
          <Input id="confirmPassword" type="password" autoComplete="new-password" {...register('confirmPassword')} invalid={!!errors.confirmPassword} />
        </Field>
        <div>
          <Checkbox
            id="acceptTerms"
            {...register('acceptTerms')}
            label={<>{t('auth.termsPrefix')} <Link to="/terms" target="_blank" className="link">{t('auth.termsLink')}</Link> {t('auth.and')} <Link to="/privacy" target="_blank" className="link">{t('auth.privacyLink')}</Link>.</>}
          />
          {errors.acceptTerms && <p className="mt-1.5 text-sm font-medium text-bad-700">{errors.acceptTerms.message}</p>}
        </div>
        <Button type="submit" size="lg" loading={isSubmitting}>{t('auth.create')}</Button>
      </form>
    </AuthCard>
  )
}
