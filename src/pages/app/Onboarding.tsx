import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ScanFace } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQueryClient } from '@tanstack/react-query'
import { useSessionUser } from '../../auth/AuthProvider'
import { setAccountType, updateProfile } from '../../api/profiles'
import { Field, Input } from '../../components/ui/Field'
import { AreaSelect } from '../../components/domain/Pickers'
import { Button } from '../../components/ui/Button'
import { Alert } from '../../components/ui/Alert'
import { Logo } from '../../components/Logo'
import { LanguageSwitcher } from '../../components/LanguageSwitcher'
import { ConsoleBadge } from '../../components/layout/AppLayout'
import { errorMessage } from '../../lib/errors'
import { AccountTypePicker, INITIAL_MODE_KEY } from '../auth/Register'
import type { AccountType } from '../../lib/types'

const schema = z.object({
  full_name: z.string().trim().min(2, 'Enter your name').max(120),
  area: z.string().min(1, 'Choose your area'),
})

export function Onboarding() {
  const { t } = useTranslation()
  const { user, profile, accountType } = useSessionUser()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const stored = localStorage.getItem(INITIAL_MODE_KEY)
  const [choice, setChoice] = useState<AccountType | null>(accountType ?? (stored === 'provider' || stored === 'customer' ? stored : null))
  const [typeError, setTypeError] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { full_name: profile.full_name, area: profile.area ?? '' },
  })

  const onSubmit = handleSubmit(async (v) => {
    setError(null)
    if (!choice) { setTypeError(true); return }
    try {
      if (!accountType) await setAccountType(choice)
      await updateProfile(user.id, { full_name: v.full_name, area: v.area, onboarded: true })
      localStorage.removeItem(INITIAL_MODE_KEY)
      await qc.invalidateQueries({ queryKey: ['profile', user.id] })
      navigate(choice === 'provider' ? '/app/provider/verify' : '/app/customer', { replace: true })
    } catch (e) {
      setError(errorMessage(e))
    }
  })

  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-surface">
        <div className="container-page flex h-16 items-center justify-between"><Logo to="/" /><LanguageSwitcher /></div>
      </header>
      <div className="container-page max-w-xl py-10">
        <h1 className="text-3xl font-bold">{t('onboarding.title')}</h1>
        <p className="mt-1 text-muted">{t('onboarding.subtitle')}</p>
        <form onSubmit={onSubmit} className="mt-8 flex flex-col gap-6" noValidate>
          {error && <Alert tone="bad">{error}</Alert>}
          {accountType ? (
            <p className="flex items-center gap-2 text-sm text-ink-soft">{t('onboarding.accountIs', { type: '' })}<ConsoleBadge mode={accountType} /></p>
          ) : (
            <fieldset>
              <legend className="label">{t('onboarding.typeLegend')}</legend>
              <AccountTypePicker value={choice} onChange={(c) => { setChoice(c); setTypeError(false) }} />
              {typeError && <p className="mt-1.5 text-sm font-medium text-bad-700">{t('auth.typeRequired')}</p>}
              <p className="mt-2 text-sm text-muted">{t('onboarding.typeLocked')}</p>
            </fieldset>
          )}
          <Field label={t('onboarding.name')} htmlFor="full_name" error={errors.full_name?.message} hint={t('onboarding.nameHint')}>
            <Input id="full_name" autoComplete="name" {...register('full_name')} invalid={!!errors.full_name} />
          </Field>
          <Field label={t('onboarding.area')} htmlFor="area" error={errors.area?.message} hint={t('onboarding.areaHint')}>
            <AreaSelect id="area" {...register('area')} invalid={!!errors.area} />
          </Field>
          {choice === 'provider' && (
            <Alert tone="info"><span className="inline-flex gap-2"><ScanFace className="mt-0.5 size-4 shrink-0" aria-hidden />{t('onboarding.nextVerify')}</span></Alert>
          )}
          <Button type="submit" size="lg" loading={isSubmitting}>{t('common.continue')}</Button>
        </form>
      </div>
    </div>
  )
}
