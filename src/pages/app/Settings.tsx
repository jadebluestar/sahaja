import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Mail, Phone, Upload } from 'lucide-react'
import { useSessionUser } from '../../auth/AuthProvider'
import { updateProfile } from '../../api/profiles'
import { removeFiles, uploadOwnFile } from '../../api/storage'
import { fetchMyReports } from '../../api/reports'
import { supabase } from '../../lib/supabase'
import { env } from '../../lib/env'
import { profileSchema, resetPasswordSchema, validateFile } from '../../lib/validation'
import { errorMessage } from '../../lib/errors'
import { dateTime } from '../../lib/format'
import { REPORT_REASONS, REPORT_STATUS } from '../../lib/status'
import { PageHeader, Section } from '../../components/ui/PageHeader'
import { Field, Input, Textarea } from '../../components/ui/Field'
import { AreaSelect } from '../../components/domain/Pickers'
import { Button } from '../../components/ui/Button'
import { Avatar } from '../../components/ui/Avatar'
import { Alert } from '../../components/ui/Alert'
import { StatusBadge } from '../../components/ui/Badge'
import { useToast } from '../../components/ui/Toast'
import { ConsoleBadge } from '../../components/layout/AppLayout'
import { TrustPanel } from '../../components/domain/TrustBadges'

type ProfileValues = z.infer<typeof profileSchema>

function ProfileForm() {
  const { user, profile } = useSessionUser()
  const qc = useQueryClient()
  const toast = useToast()
  const [avatarBusy, setAvatarBusy] = useState(false)
  const { register, handleSubmit, formState: { errors, isSubmitting, isDirty }, reset } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { full_name: profile.full_name, area: profile.area ?? '', bio: profile.bio ?? '' },
  })
  const onSubmit = handleSubmit(async (v) => {
    try {
      await updateProfile(user.id, { full_name: v.full_name, area: v.area, bio: v.bio || null })
      await qc.invalidateQueries({ queryKey: ['profile', user.id] })
      reset(v)
      toast.success('Profile saved.')
    } catch (e) { toast.error(errorMessage(e)) }
  })
  const onAvatar = async (file: File | undefined) => {
    if (!file) return
    const err = validateFile(file, 'avatar')
    if (err) { toast.error(err); return }
    setAvatarBusy(true)
    try {
      const path = await uploadOwnFile('avatars', user.id, file)
      const old = profile.avatar_path
      await updateProfile(user.id, { avatar_path: path })
      if (old) await removeFiles('avatars', [old]).catch(() => undefined)
      await qc.invalidateQueries({ queryKey: ['profile', user.id] })
      toast.success('Profile photo updated.')
    } catch (e) { toast.error(errorMessage(e)) } finally { setAvatarBusy(false) }
  }
  return (
    <form onSubmit={onSubmit} className="card flex flex-col gap-4 p-5" noValidate>
      <div className="flex items-center gap-4">
        <Avatar name={profile.full_name} path={profile.avatar_path} size={64} />
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-line-strong px-3 py-2 text-sm font-semibold hover:bg-canvas">
          <Upload className="size-4" aria-hidden /> {avatarBusy ? 'Uploading…' : 'Change photo'}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={avatarBusy} onChange={(e) => onAvatar(e.target.files?.[0])} />
        </label>
        <p className="hidden text-xs text-muted sm:block">JPG, PNG or WebP, up to 2 MB. Visible to other users.</p>
      </div>
      <Field label="Full name" htmlFor="full_name" error={errors.full_name?.message}>
        <Input id="full_name" {...register('full_name')} invalid={!!errors.full_name} />
      </Field>
      <Field label="Area" htmlFor="area" error={errors.area?.message} hint="Used for approximate distances only.">
        <AreaSelect id="area" {...register('area')} invalid={!!errors.area} />
      </Field>
      <Field label="About you" htmlFor="bio" optional error={errors.bio?.message}>
        <Textarea id="bio" rows={3} maxLength={1000} {...register('bio')} />
      </Field>
      <div><Button type="submit" loading={isSubmitting} disabled={!isDirty}>Save profile</Button></div>
    </form>
  )
}

function PhoneVerification() {
  const { user } = useSessionUser()
  const toast = useToast()
  const [phone, setPhone] = useState('')
  const [otp, setOtp] = useState('')
  const [stage, setStage] = useState<'enter' | 'otp'>('enter')
  const [busy, setBusy] = useState(false)
  const verified = !!user.phone_confirmed_at

  if (verified) {
    return <p className="flex items-center gap-2 text-sm"><CheckCircle2 className="size-4 text-ok-700" /> +{user.phone} verified by SMS code</p>
  }
  if (!env.phoneAuthEnabled) {
    return (
      <Alert tone="info">
        Phone verification is not enabled in this environment because no SMS provider is configured. Your phone badge will show as not verified.
      </Alert>
    )
  }
  const normalized = phone.replace(/\s|-/g, '')
  return stage === 'enter' ? (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
      <Field label="Mobile number" htmlFor="phone" hint="Indian mobile number. We'll text you a 6-digit code.">
        <Input id="phone" inputMode="tel" placeholder="+91 98xxxxxxxx" value={phone} onChange={(e) => setPhone(e.target.value)} />
      </Field>
      <Button
        loading={busy}
        className="sm:mb-7"
        onClick={async () => {
          const full = normalized.startsWith('+') ? normalized : `+91${normalized}`
          if (!/^\+91[6-9]\d{9}$/.test(full)) { toast.error('Enter a valid Indian mobile number.'); return }
          setBusy(true)
          const { error } = await supabase.auth.updateUser({ phone: full })
          setBusy(false)
          if (error) toast.error(errorMessage(error))
          else { setPhone(full); setStage('otp') }
        }}
      >Send code</Button>
    </div>
  ) : (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
      <Field label={`Code sent to ${phone}`} htmlFor="otp">
        <Input id="otp" inputMode="numeric" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} />
      </Field>
      <Button
        loading={busy}
        className="sm:mb-0"
        onClick={async () => {
          setBusy(true)
          const { error } = await supabase.auth.verifyOtp({ phone, token: otp, type: 'phone_change' })
          setBusy(false)
          if (error) toast.error(errorMessage(error))
          else { toast.success('Phone number verified.'); window.location.reload() }
        }}
      >Verify</Button>
    </div>
  )
}

function PasswordForm() {
  const toast = useToast()
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<z.infer<typeof resetPasswordSchema>>({ resolver: zodResolver(resetPasswordSchema) })
  const onSubmit = handleSubmit(async ({ password }) => {
    const { error } = await supabase.auth.updateUser({ password })
    if (error) toast.error(errorMessage(error))
    else { toast.success('Password updated.'); reset({ password: '', confirmPassword: '' }) }
  })
  return (
    <form onSubmit={onSubmit} className="card grid gap-4 p-5 sm:grid-cols-2" noValidate>
      <Field label="New password" htmlFor="new-password" error={errors.password?.message}>
        <Input id="new-password" type="password" autoComplete="new-password" {...register('password')} invalid={!!errors.password} />
      </Field>
      <Field label="Confirm new password" htmlFor="confirm-new-password" error={errors.confirmPassword?.message}>
        <Input id="confirm-new-password" type="password" autoComplete="new-password" {...register('confirmPassword')} invalid={!!errors.confirmPassword} />
      </Field>
      <div><Button type="submit" variant="secondary" loading={isSubmitting}>Change password</Button></div>
    </form>
  )
}

export function Settings() {
  const { user, mode } = useSessionUser()
  const reports = useQuery({ queryKey: ['my-reports', user.id], queryFn: () => fetchMyReports(user.id) })
  const provider = user.app_metadata?.provider
  return (
    <div className="max-w-3xl">
      <PageHeader title="Account settings" />
      <Section title="Account type" description="Chosen when you signed up and fixed for this account. To use Sahaja in the other role, create a separate account with a different email.">
        <div><ConsoleBadge mode={mode} /></div>
      </Section>
      <Section title="Profile"><ProfileForm /></Section>
      <Section title="Contact verification" description="Each contact method is verified separately.">
        <div className="card flex flex-col gap-4 p-5">
          <div>
            <p className="mb-1 flex items-center gap-2 text-sm font-semibold"><Mail className="size-4" /> Email</p>
            {user.email_confirmed_at
              ? <p className="flex items-center gap-2 text-sm"><CheckCircle2 className="size-4 text-ok-700" /> {user.email} verified</p>
              : <p className="text-sm text-warn-700">{user.email} is not verified yet.</p>}
          </div>
          <div>
            <p className="mb-1 flex items-center gap-2 text-sm font-semibold"><Phone className="size-4" /> Phone</p>
            <PhoneVerification />
          </div>
        </div>
      </Section>
      <Section title="Your verification summary"><TrustPanel userId={user.id} forProvider={false} title="What others see about you as a customer" /></Section>
      {provider === 'email' && <Section title="Password"><PasswordForm /></Section>}
      <Section title="Reports you filed">
        {reports.data?.length ? (
          <ul className="card divide-y divide-line">
            {reports.data.map((r) => (
              <li key={r.id} className="flex items-start justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="font-semibold">{REPORT_REASONS[r.reason]}</p>
                  <p className="line-clamp-1 text-sm text-muted">{r.details}</p>
                  <p className="text-xs text-muted">{dateTime(r.created_at)}</p>
                </div>
                <StatusBadge map={REPORT_STATUS} status={r.status} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">You haven't filed any reports. You can report a user from a booking or profile page.</p>
        )}
      </Section>
    </div>
  )
}
