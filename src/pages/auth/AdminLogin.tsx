import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { ShieldCheck } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import { signInSchema } from '../../lib/validation'
import { errorMessage } from '../../lib/errors'
import { fetchIsAdmin } from '../../api/profiles'
import { useAuth } from '../../auth/AuthProvider'
import { Field, Input } from '../../components/ui/Field'
import { Button } from '../../components/ui/Button'
import { Alert } from '../../components/ui/Alert'
import { FullPageSpinner } from '../../components/ui/Spinner'
import { LanguageSwitcher } from '../../components/LanguageSwitcher'

type Values = z.infer<typeof signInSchema>

/** Separate entry point for administrators. Non-admin accounts are signed straight back out. */
export function AdminLogin() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { user, isAdmin, loading } = useAuth()
  const [error, setError] = useState<string | null>(null)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(signInSchema) })

  if (loading) return <FullPageSpinner />
  if (user && isAdmin) return <Navigate to="/admin" replace />

  const onSubmit = handleSubmit(async ({ email, password }) => {
    setError(null)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      setError(error.code === 'invalid_credentials' ? t('auth.incorrect') : errorMessage(error))
      return
    }
    // Admin status always comes from the database, never from the browser.
    if (!(await fetchIsAdmin())) {
      await supabase.auth.signOut()
      qc.clear()
      setError(t('auth.notAdmin'))
      return
    }
    await qc.invalidateQueries()
    navigate('/admin', { replace: true })
  })

  return (
    <div className="flex min-h-screen flex-col bg-slate-900">
      <div className="container-page flex h-14 items-center justify-end">
        <LanguageSwitcher dark />
      </div>
      <div className="container-page flex flex-1 items-center justify-center pb-16">
        <div className="w-full max-w-sm">
          <div className="mb-6 flex flex-col items-center text-center text-white">
            <span className="grid size-12 place-items-center rounded-xl bg-white/10"><ShieldCheck className="size-6 text-teal-300" /></span>
            <h1 className="mt-4 text-2xl font-bold text-white">{t('auth.adminTitle')}</h1>
            <p className="mt-1 text-sm text-white/70">{t('auth.adminSubtitle')}</p>
          </div>
          <form onSubmit={onSubmit} className="card flex flex-col gap-4 p-6" noValidate>
            {error && <Alert tone="bad">{error}</Alert>}
            {user && !isAdmin && !error && <Alert tone="warn">{t('auth.notAdmin')}</Alert>}
            <Field label={t('auth.email')} htmlFor="admin-email" error={errors.email?.message}>
              <Input id="admin-email" type="email" autoComplete="username" {...register('email')} invalid={!!errors.email} />
            </Field>
            <Field label={t('auth.password')} htmlFor="admin-password" error={errors.password?.message}>
              <Input id="admin-password" type="password" autoComplete="current-password" {...register('password')} invalid={!!errors.password} />
            </Field>
            <Button type="submit" size="lg" loading={isSubmitting}>{t('auth.signIn')}</Button>
          </form>
          <p className="mt-4 text-center text-sm text-white/60">
            <Link to="/login" className="underline hover:text-white">{t('auth.regularLogin')}</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
