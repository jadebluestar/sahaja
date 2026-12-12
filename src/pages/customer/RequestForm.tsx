import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, CalendarDays, Clock3, FileBadge, ImagePlus, IndianRupee, MapPin, X } from 'lucide-react'
import { useSessionUser } from '../../auth/AuthProvider'
import { createRequest, fetchRequest, updateRequest } from '../../api/requests'
import { removeFiles, uploadOwnFile } from '../../api/storage'
import { useCategories } from '../../hooks/useReference'
import { requestSchema, validateFile, type RequestFormValues } from '../../lib/validation'
import { calendarDate, clockTime, hours, money, todayISO } from '../../lib/format'
import { errorMessage } from '../../lib/errors'
import { PageHeader } from '../../components/ui/PageHeader'
import { Field, Input, Select, Textarea } from '../../components/ui/Field'
import { AreaSelect, CategorySelect } from '../../components/domain/Pickers'
import { SkillInput } from '../../components/ui/SkillInput'
import { Button } from '../../components/ui/Button'
import { Alert } from '../../components/ui/Alert'
import { Badge } from '../../components/ui/Badge'
import { Spinner } from '../../components/ui/Spinner'
import { RequestPhotos } from '../../components/domain/RequestPhotos'
import { useToast } from '../../components/ui/Toast'

type FormInput = z.input<typeof requestSchema>

export function RequestForm() {
  const { id } = useParams()
  const editing = !!id
  const { user, profile } = useSessionUser()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const toast = useToast()
  const { byId } = useCategories()
  const [step, setStep] = useState<'edit' | 'review'>('edit')
  const [photos, setPhotos] = useState<string[]>([])
  const [uploading, setUploading] = useState(false)
  const [submitting, setSubmitting] = useState<'draft' | 'open' | null>(null)
  const [serverError, setServerError] = useState<string | null>(null)

  const existing = useQuery({ queryKey: ['request', id], queryFn: () => fetchRequest(id!), enabled: editing })

  const form = useForm<FormInput, unknown, RequestFormValues>({
    resolver: zodResolver(requestSchema),
    defaultValues: {
      title: '', category_id: '', description: '', required_skills: [], area: profile.area ?? '',
      preferred_date: todayISO(), start_time: '10:00', duration_hours: 2, budget_amount: 500, budget_type: 'fixed', instructions: '',
    },
  })
  const { register, handleSubmit, control, watch, reset, formState: { errors } } = form

  useEffect(() => {
    const r = existing.data
    if (!r) return
    reset({
      title: r.title, category_id: r.category_id, description: r.description, required_skills: r.required_skills, area: r.area,
      preferred_date: r.preferred_date, start_time: r.start_time.slice(0, 5), duration_hours: Number(r.duration_hours),
      budget_amount: r.budget_amount, budget_type: r.budget_type as 'fixed' | 'hourly', instructions: r.instructions ?? '',
    })
    setPhotos(r.photo_paths)
  }, [existing.data, reset])

  const category = byId.get(watch('category_id') ?? '')
  const values = watch()

  const addPhotos = async (files: FileList | null) => {
    if (!files) return
    const list = Array.from(files).slice(0, 4 - photos.length)
    setUploading(true)
    try {
      for (const f of list) {
        const err = validateFile(f, 'image')
        if (err) { toast.error(`${f.name}: ${err}`); continue }
        const path = await uploadOwnFile('request-photos', user.id, f)
        setPhotos((p) => [...p, path])
      }
    } catch (e) { toast.error(errorMessage(e)) } finally { setUploading(false) }
  }

  const removePhoto = async (path: string) => {
    setPhotos((p) => p.filter((x) => x !== path))
    // Only delete files that were never saved on the request.
    if (!existing.data?.photo_paths.includes(path)) await removeFiles('request-photos', [path]).catch(() => undefined)
  }

  const save = async (status: 'draft' | 'open') => {
    const parsed = requestSchema.safeParse(form.getValues())
    if (!parsed.success) { setStep('edit'); await form.trigger(); return }
    setSubmitting(status)
    setServerError(null)
    try {
      const input = { ...parsed.data, photo_paths: photos, status }
      let reqId = id
      if (editing) await updateRequest(id!, input)
      else reqId = await createRequest(user.id, input)
      // Remove photos that were deleted from an existing request.
      const dropped = (existing.data?.photo_paths ?? []).filter((p) => !photos.includes(p))
      if (dropped.length) await removeFiles('request-photos', dropped).catch(() => undefined)
      await qc.invalidateQueries({ queryKey: ['my-requests', user.id] })
      await qc.invalidateQueries({ queryKey: ['request', reqId] })
      toast.success(status === 'open' ? 'Your request is published. Nearby providers can now apply.' : 'Draft saved. Only you can see it.')
      navigate(`/app/customer/requests/${reqId}`)
    } catch (e) {
      setServerError(errorMessage(e))
    } finally {
      setSubmitting(null)
    }
  }

  if (editing && existing.isLoading) return <Spinner />
  if (editing && existing.data && !['draft', 'open'].includes(existing.data.status)) {
    return <Alert tone="warn" title="This request can no longer be edited">A provider has been selected or the request is closed.</Alert>
  }
  if (editing && existing.isSuccess && (!existing.data || existing.data.customer_id !== user.id)) {
    return <Alert tone="bad">Request not found.</Alert>
  }

  return (
    <div className="max-w-3xl">
      <PageHeader
        back={editing ? { to: `/app/customer/requests/${id}`, label: 'Back to request' } : { to: '/app/customer', label: 'Dashboard' }}
        title={editing ? 'Edit request' : 'Post a service request'}
        description="Describe the task clearly. Providers see your area, never your exact address."
      />
      <ol className="mb-6 flex gap-2 text-sm font-semibold" aria-label="Steps">
        <li className={step === 'edit' ? 'text-rose-700' : 'text-muted'}>1. Details</li>
        <li className="text-muted" aria-hidden>→</li>
        <li className={step === 'review' ? 'text-rose-700' : 'text-muted'}>2. Review and publish</li>
      </ol>

      {step === 'edit' ? (
        <form onSubmit={handleSubmit(() => setStep('review'))} className="flex flex-col gap-5" noValidate>
          <div className="card flex flex-col gap-5 p-5">
            <Field label="Service" htmlFor="category_id" error={errors.category_id?.message}>
              <CategorySelect id="category_id" {...register('category_id')} invalid={!!errors.category_id} />
            </Field>
            {category?.requires_credential && (
              <Alert tone="info" title="Only credentialed providers can apply">{category.credential_hint}</Alert>
            )}
            {category?.safety_note && <Alert tone="warn">{category.safety_note}</Alert>}
            <Field label="Title" htmlFor="title" error={errors.title?.message} hint="A short summary, e.g. “Fix two sockets in the kitchen”.">
              <Input id="title" maxLength={120} {...register('title')} invalid={!!errors.title} />
            </Field>
            <Field label="Description" htmlFor="description" error={errors.description?.message} hint="What needs doing, what's already there, and anything the provider should bring.">
              <Textarea id="description" rows={5} maxLength={2000} {...register('description')} invalid={!!errors.description} />
            </Field>
            <Field label="Skills needed" htmlFor="skills" optional error={errors.required_skills?.message} hint="Press Enter after each skill.">
              <Controller control={control} name="required_skills" render={({ field }) => <SkillInput id="skills" value={field.value ?? []} onChange={field.onChange} />} />
            </Field>
          </div>

          <div className="card grid gap-5 p-5 sm:grid-cols-2">
            <Field label="Area" htmlFor="area" error={errors.area?.message} hint="Your locality only.">
              <AreaSelect id="area" {...register('area')} invalid={!!errors.area} />
            </Field>
            <Field label="Preferred date" htmlFor="preferred_date" error={errors.preferred_date?.message}>
              <Input id="preferred_date" type="date" min={todayISO()} {...register('preferred_date')} invalid={!!errors.preferred_date} />
            </Field>
            <Field label="Start time" htmlFor="start_time" error={errors.start_time?.message}>
              <Input id="start_time" type="time" {...register('start_time')} invalid={!!errors.start_time} />
            </Field>
            <Field label="Estimated duration (hours)" htmlFor="duration_hours" error={errors.duration_hours?.message}>
              <Input id="duration_hours" type="number" step="0.5" min="0.5" max="12" {...register('duration_hours')} invalid={!!errors.duration_hours} />
            </Field>
            <Field label="Budget (₹)" htmlFor="budget_amount" error={errors.budget_amount?.message} hint="Providers can propose a different price.">
              <Input id="budget_amount" type="number" inputMode="numeric" min="50" step="10" {...register('budget_amount')} invalid={!!errors.budget_amount} />
            </Field>
            <Field label="Budget type" htmlFor="budget_type">
              <Select id="budget_type" {...register('budget_type')}>
                <option value="fixed">Fixed price for the task</option>
                <option value="hourly">Per hour</option>
              </Select>
            </Field>
          </div>

          <div className="card flex flex-col gap-5 p-5">
            <Field label="Additional instructions" htmlFor="instructions" optional hint="E.g. parking, pets, which entrance to use. Don't include your full address.">
              <Textarea id="instructions" rows={3} maxLength={1000} {...register('instructions')} />
            </Field>
            <div>
              <p className="label">Photos <span className="font-normal text-muted">(optional, up to 4)</span></p>
              <p className="mb-2 text-sm text-muted">Photos help providers understand the job. They're visible to signed-in users while the request is open.</p>
              <div className="flex flex-wrap gap-2">
                {photos.map((p) => (
                  <div key={p} className="relative">
                    <div className="size-24"><RequestPhotos paths={[p]} /></div>
                    <button type="button" onClick={() => removePhoto(p)} aria-label="Remove photo" className="absolute -right-2 -top-2 rounded-full border border-line bg-surface p-1 hover:bg-canvas">
                      <X className="size-3.5" />
                    </button>
                  </div>
                ))}
                {photos.length < 4 && (
                  <label className="grid size-24 cursor-pointer place-items-center rounded-md border border-dashed border-line-strong text-muted hover:border-rose-600 hover:text-rose-700">
                    <span className="flex flex-col items-center gap-1 text-xs font-semibold">
                      <ImagePlus className="size-5" aria-hidden />{uploading ? 'Uploading…' : 'Add photo'}
                    </span>
                    <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" disabled={uploading} onChange={(e) => { addPhotos(e.target.files); e.target.value = '' }} />
                  </label>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="lg" disabled={uploading}>Review request</Button>
            {(!editing || existing.data?.status === 'draft') && (
              <Button variant="secondary" size="lg" loading={submitting === 'draft'} disabled={uploading} onClick={() => save('draft')}>Save as draft</Button>
            )}
          </div>
        </form>
      ) : (
        <div className="flex flex-col gap-5">
          {serverError && <Alert tone="bad">{serverError}</Alert>}
          <div className="card p-5">
            <p className="text-xs font-semibold text-rose-700">{category?.name}</p>
            <h2 className="text-xl font-bold">{values.title}</h2>
            <p className="mt-2 whitespace-pre-line text-ink-soft">{values.description}</p>
            {(values.required_skills ?? []).length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">{values.required_skills!.map((s) => <Badge key={s} tone="blush">{s}</Badge>)}</div>
            )}
            <dl className="mt-4 grid gap-2 border-t border-line pt-4 text-sm sm:grid-cols-2">
              <div className="flex items-center gap-2"><MapPin className="size-4 text-muted" />{values.area}</div>
              <div className="flex items-center gap-2"><CalendarDays className="size-4 text-muted" />{calendarDate(values.preferred_date)}</div>
              <div className="flex items-center gap-2"><Clock3 className="size-4 text-muted" />{clockTime(values.start_time)} · {hours(Number(values.duration_hours))}</div>
              <div className="flex items-center gap-2"><IndianRupee className="size-4 text-muted" /><strong>{money(Number(values.budget_amount))}</strong>{values.budget_type === 'hourly' ? ' per hour' : ' fixed'}</div>
            </dl>
            {values.instructions && <p className="mt-3 text-sm text-ink-soft"><strong>Instructions:</strong> {values.instructions}</p>}
            {photos.length > 0 && <div className="mt-4"><RequestPhotos paths={photos} /></div>}
          </div>
          {category?.requires_credential && (
            <Alert tone="info" title="Credential required"><span className="inline-flex items-center gap-1"><FileBadge className="size-4" />Only providers with an approved credential for {category.name} can apply.</span></Alert>
          )}
          <Alert tone="warn" title="Before you publish">
            <span className="inline-flex items-start gap-1"><AlertTriangle className="mt-0.5 size-4 shrink-0" />Payment is arranged directly with the provider you choose. Never share bank PINs, OTPs or passwords.</span>
          </Alert>
          <div className="flex flex-wrap gap-2">
            <Button size="lg" loading={submitting === 'open'} onClick={() => save('open')}>Publish request</Button>
            <Button size="lg" variant="secondary" onClick={() => setStep('edit')}>Edit details</Button>
            {(!editing || existing.data?.status === 'draft') && (
              <Button size="lg" variant="ghost" loading={submitting === 'draft'} onClick={() => save('draft')}>Save as draft</Button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
