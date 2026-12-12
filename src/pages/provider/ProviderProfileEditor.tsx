import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { LocateFixed, MapPin, Trash2 } from 'lucide-react'
import { useSessionUser } from '../../auth/AuthProvider'
import { useMyProvider } from '../../hooks/useProvider'
import { clearMyProviderLocation, fetchMyProviderLocation, saveProviderProfile, setMyProviderLocation } from '../../api/providers'
import { useLocalities } from '../../hooks/useReference'
import { getApproxPosition, LOCATION_MESSAGES } from '../../lib/location'
import { providerProfileSchema, type ProviderProfileValues } from '../../lib/validation'
import { DAYS } from '../../lib/format'
import { errorMessage } from '../../lib/errors'
import { PageHeader } from '../../components/ui/PageHeader'
import { Checkbox, Field, Input, Textarea } from '../../components/ui/Field'
import { Button } from '../../components/ui/Button'
import { Alert } from '../../components/ui/Alert'
import { Spinner } from '../../components/ui/Spinner'
import { useToast } from '../../components/ui/Toast'

type FormInput = z.input<typeof providerProfileSchema>

export function ProviderProfileEditor() {
  const { user, profile } = useSessionUser()
  const { profile: pp } = useMyProvider(user.id)
  const qc = useQueryClient()
  const toast = useToast()
  const navigate = useNavigate()
  const exists = !!pp.data
  const { register, handleSubmit, control, reset, formState: { errors, isSubmitting } } = useForm<FormInput, unknown, ProviderProfileValues>({
    resolver: zodResolver(providerProfileSchema),
    defaultValues: {
      headline: '', about: '', experience_years: 0, service_radius_km: 5,
      available_days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'], available_from: '09:00', available_until: '18:00', is_accepting_work: true,
    },
  })

  useEffect(() => {
    if (!pp.data) return
    reset({
      headline: pp.data.headline, about: pp.data.about ?? '', experience_years: pp.data.experience_years,
      service_radius_km: pp.data.service_radius_km, available_days: pp.data.available_days as ProviderProfileValues['available_days'],
      available_from: pp.data.available_from?.slice(0, 5) ?? '', available_until: pp.data.available_until?.slice(0, 5) ?? '',
      is_accepting_work: pp.data.is_accepting_work,
    })
  }, [pp.data, reset])

  const onSubmit = handleSubmit(async (v) => {
    try {
      await saveProviderProfile(user.id, {
        headline: v.headline, about: v.about || null, experience_years: v.experience_years, service_radius_km: v.service_radius_km,
        available_days: v.available_days, available_from: v.available_from || null, available_until: v.available_until || null,
        is_accepting_work: v.is_accepting_work,
      }, exists)
      await qc.invalidateQueries({ queryKey: ['provider-profile', user.id] })
      toast.success(exists ? 'Provider profile saved.' : 'Provider profile created. Now add the services you offer.')
      if (!exists) navigate('/app/provider/services')
    } catch (e) { toast.error(errorMessage(e)) }
  })

  if (pp.isLoading) return <Spinner />
  return (
    <div className="max-w-3xl">
      <PageHeader title={exists ? 'Provider profile' : 'Create your provider profile'} description="This is what customers see when you apply. Be clear and honest." />
      {!profile.area && <Alert tone="warn" className="mb-4">Set your area in account settings so customers can see approximate distance.</Alert>}
      <form onSubmit={onSubmit} className="flex flex-col gap-5" noValidate>
        <div className="card flex flex-col gap-5 p-5">
          <Field label="Headline" htmlFor="headline" error={errors.headline?.message} hint="E.g. “Electrician · 6 years experience” or “Engineering student · English tutor”.">
            <Input id="headline" maxLength={120} {...register('headline')} invalid={!!errors.headline} />
          </Field>
          <Field label="About you" htmlFor="about" optional error={errors.about?.message} hint="Your experience, how you work, languages you speak.">
            <Textarea id="about" rows={5} maxLength={1500} {...register('about')} />
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Years of experience" htmlFor="experience_years" error={errors.experience_years?.message}>
              <Input id="experience_years" type="number" min={0} max={60} {...register('experience_years')} />
            </Field>
            <Field label="Service radius (km)" htmlFor="service_radius_km" error={errors.service_radius_km?.message} hint="How far from your area you're willing to travel.">
              <Input id="service_radius_km" type="number" min={1} max={30} {...register('service_radius_km')} />
            </Field>
          </div>
        </div>
        <div className="card flex flex-col gap-5 p-5">
          <h2 className="font-semibold">Availability</h2>
          <Controller
            control={control}
            name="available_days"
            render={({ field }) => (
              <fieldset>
                <legend className="label">Days you usually work</legend>
                <div className="flex flex-wrap gap-2">
                  {DAYS.map((d) => {
                    const on = field.value?.includes(d.key)
                    return (
                      <button
                        key={d.key}
                        type="button"
                        aria-pressed={on}
                        onClick={() => field.onChange(on ? field.value!.filter((x) => x !== d.key) : [...(field.value ?? []), d.key])}
                        className={`h-10 w-14 rounded-md border text-sm font-semibold ${on ? 'border-rose-600 bg-blush-50 text-rose-800' : 'border-line-strong text-ink-soft'}`}
                      >{d.label}</button>
                    )
                  })}
                </div>
              </fieldset>
            )}
          />
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="From" htmlFor="available_from" optional><Input id="available_from" type="time" {...register('available_from')} /></Field>
            <Field label="Until" htmlFor="available_until" optional error={errors.available_until?.message}><Input id="available_until" type="time" {...register('available_until')} /></Field>
          </div>
          <Controller
            control={control}
            name="is_accepting_work"
            render={({ field }) => (
              <Checkbox id="is_accepting_work" checked={field.value} onChange={(e) => field.onChange(e.target.checked)}
                label="I'm accepting new work" description="Turn this off when you're busy. You'll be hidden from 'accepting work' searches." />
            )}
          />
        </div>
        {exists && <WorkLocationCard userId={user.id} area={profile.area ?? null} />}
        <div><Button type="submit" size="lg" loading={isSubmitting}>{exists ? 'Save profile' : 'Create profile'}</Button></div>
      </form>
    </div>
  )
}

/**
 * Approximate work location, used only to estimate straight-line distance for customers.
 * Saved rounded to ~100 m; customers never see the coordinates, only "Approximately X km away".
 */
function WorkLocationCard({ userId, area }: { userId: string; area: string | null }) {
  const qc = useQueryClient()
  const toast = useToast()
  const { byName } = useLocalities()
  const [busy, setBusy] = useState<'device' | 'area' | 'clear' | null>(null)
  const [geoError, setGeoError] = useState<string | null>(null)
  const loc = useQuery({ queryKey: ['my-provider-location', userId], queryFn: () => fetchMyProviderLocation(userId) })
  const locality = area ? byName.get(area) : undefined

  async function run(kind: 'device' | 'area' | 'clear') {
    setBusy(kind); setGeoError(null)
    try {
      if (kind === 'clear') await clearMyProviderLocation()
      else if (kind === 'area' && locality) await setMyProviderLocation(locality.lat, locality.lng, 'area')
      else if (kind === 'device') {
        let pos
        try { pos = await getApproxPosition() } catch (e) {
          const code = (e as { code?: number }).code
          setGeoError(LOCATION_MESSAGES[code === 1 ? 'denied' : code === -1 ? 'unsupported' : 'unavailable'])
          return
        }
        await setMyProviderLocation(pos.lat, pos.lng, 'device')
      }
      await qc.invalidateQueries({ queryKey: ['my-provider-location', userId] })
      toast.success(kind === 'clear' ? 'Work location removed.' : 'Approximate work location saved.')
    } catch (e) { toast.error(errorMessage(e)) } finally { setBusy(null) }
  }

  const saved = loc.data
  const sourceLabel = saved?.source === 'device' ? 'from your device' : saved?.source === 'area' ? `centre of ${area ?? 'your area'}` : 'demo location'
  return (
    <div className="card flex flex-col gap-3 p-5">
      <h2 className="font-semibold">Approximate work location</h2>
      <p className="text-sm text-ink-soft">
        Helps customers see roughly how far away you are. It's stored rounded to about 100 m and is never shown on a map or to
        customers — they only see an estimate such as “Approximately 2 km away”.
      </p>
      <p className="inline-flex items-center gap-2 text-sm">
        <MapPin className="size-4 text-muted" aria-hidden />
        {loc.isLoading ? 'Checking…' : saved ? <>Set ({sourceLabel})</> : <span className="text-muted">Not set — customers see distance to the centre of your area{area ? '' : ' once you set one'}.</span>}
      </p>
      {geoError && <p className="text-sm text-warn-700" role="status">{geoError}</p>}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" icon={<LocateFixed className="size-4" />} loading={busy === 'device'} disabled={!!busy} onClick={() => void run('device')}>Use my current location</Button>
        {locality && <Button variant="secondary" size="sm" icon={<MapPin className="size-4" />} loading={busy === 'area'} disabled={!!busy} onClick={() => void run('area')}>Use the centre of {locality.name}</Button>}
        {saved && <Button variant="ghost" size="sm" icon={<Trash2 className="size-4" />} loading={busy === 'clear'} disabled={!!busy} onClick={() => void run('clear')}>Remove</Button>}
      </div>
    </div>
  )
}
