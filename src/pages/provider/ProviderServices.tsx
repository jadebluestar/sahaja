import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FileBadge, Pencil, Plus, Trash2, Wrench } from 'lucide-react'
import { useSessionUser } from '../../auth/AuthProvider'
import { useMyProvider } from '../../hooks/useProvider'
import { addProviderService, deleteProviderService, updateProviderService } from '../../api/providers'
import { fetchMyCredentials } from '../../api/credentials'
import { serviceSchema } from '../../lib/validation'
import { errorMessage } from '../../lib/errors'
import { money } from '../../lib/format'
import { PageHeader } from '../../components/ui/PageHeader'
import { Field, Input, Textarea } from '../../components/ui/Field'
import { CategorySelect } from '../../components/domain/Pickers'
import { SkillInput } from '../../components/ui/SkillInput'
import { Button, LinkButton } from '../../components/ui/Button'
import { Badge } from '../../components/ui/Badge'
import { Modal } from '../../components/ui/Modal'
import { EmptyState } from '../../components/ui/EmptyState'
import { Spinner } from '../../components/ui/Spinner'
import { useToast } from '../../components/ui/Toast'
import { useCategories } from '../../hooks/useReference'

type Input_ = z.input<typeof serviceSchema>
type Output = z.output<typeof serviceSchema>
type Editing = { id: string | null; values: Input_ }

function ServiceForm({ editing, onDone }: { editing: Editing; onDone: () => void }) {
  const { user } = useSessionUser()
  const qc = useQueryClient()
  const toast = useToast()
  const { byId } = useCategories()
  const { register, handleSubmit, control, watch, formState: { errors, isSubmitting } } = useForm<Input_, unknown, Output>({
    resolver: zodResolver(serviceSchema),
    defaultValues: editing.values,
  })
  const cat = byId.get(watch('category_id') ?? '')
  const onSubmit = handleSubmit(async (v) => {
    const payload = { description: v.description || null, skills: v.skills, rate_hint: v.rate_hint === '' || v.rate_hint == null ? null : Number(v.rate_hint) }
    try {
      if (editing.id) await updateProviderService(editing.id, payload)
      else await addProviderService(user.id, { category_id: v.category_id, ...payload })
      await qc.invalidateQueries({ queryKey: ['provider-services', user.id] })
      toast.success('Service saved.')
      onDone()
    } catch (e) { toast.error(errorMessage(e)) }
  })
  return (
    <form id="service-form" onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <Field label="Service" htmlFor="svc-category" error={errors.category_id?.message}>
        <CategorySelect id="svc-category" disabled={!!editing.id} {...register('category_id')} invalid={!!errors.category_id} />
      </Field>
      {cat?.requires_credential && (
        <p className="flex gap-2 rounded-md bg-warn-50 px-3 py-2 text-sm text-warn-700">
          <FileBadge className="mt-0.5 size-4 shrink-0" />
          <span>{cat.credential_hint} You can list this service now, but you can only apply to these requests after your credential is approved.</span>
        </p>
      )}
      <Field label="Describe what you offer" htmlFor="svc-desc" optional>
        <Textarea id="svc-desc" rows={3} maxLength={600} {...register('description')} />
      </Field>
      <Field label="Skills" htmlFor="svc-skills" optional error={errors.skills?.message}>
        <Controller control={control} name="skills" render={({ field }) => <SkillInput id="svc-skills" value={field.value ?? []} onChange={field.onChange} />} />
      </Field>
      <Field label="Typical price (₹)" htmlFor="svc-rate" optional hint="A guide for customers. You still propose a price for each request.">
        <Input id="svc-rate" type="number" min={0} {...register('rate_hint')} />
      </Field>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onDone}>Cancel</Button>
        <Button type="submit" loading={isSubmitting}>Save service</Button>
      </div>
    </form>
  )
}

export function ProviderServices() {
  const { user } = useSessionUser()
  const { profile: pp, services } = useMyProvider(user.id)
  const creds = useQuery({ queryKey: ['my-credentials', user.id], queryFn: () => fetchMyCredentials(user.id) })
  const qc = useQueryClient()
  const toast = useToast()
  const [editing, setEditing] = useState<Editing | null>(null)
  const del = useMutation({
    mutationFn: deleteProviderService,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['provider-services', user.id] }); toast.success('Service removed.') },
    onError: (e) => toast.error(errorMessage(e)),
  })

  if (pp.isLoading || services.isLoading) return <Spinner />
  if (!pp.data) {
    return <EmptyState icon={Wrench} title="Create your provider profile first" action={<LinkButton to="/app/provider/profile">Create provider profile</LinkButton>} />
  }
  const approvedCats = new Set((creds.data ?? []).filter((c) => c.status === 'approved').map((c) => c.category_id))

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Skills and services"
        description="Add each service you offer. Requests are matched to these services."
        actions={<Button icon={<Plus className="size-4" />} onClick={() => setEditing({ id: null, values: { category_id: '', description: '', skills: [], rate_hint: '' } })}>Add service</Button>}
      />
      {services.data?.length ? (
        <ul className="flex flex-col gap-3">
          {services.data.map((s) => {
            const gated = s.category?.requires_credential && !approvedCats.has(s.category_id)
            return (
              <li key={s.id} className="card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">{s.category?.name}</p>
                    {s.description && <p className="mt-1 text-sm text-ink-soft">{s.description}</p>}
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button className="rounded p-2 text-muted hover:bg-canvas hover:text-ink" aria-label={`Edit ${s.category?.name}`}
                      onClick={() => setEditing({ id: s.id, values: { category_id: s.category_id, description: s.description ?? '', skills: s.skills, rate_hint: s.rate_hint ?? '' } })}>
                      <Pencil className="size-4" />
                    </button>
                    <button className="rounded p-2 text-muted hover:bg-bad-50 hover:text-bad-700" aria-label={`Remove ${s.category?.name}`}
                      onClick={() => { if (confirm(`Remove ${s.category?.name}?`)) del.mutate(s.id) }}>
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {s.skills.map((k) => <Badge key={k} tone="blush">{k}</Badge>)}
                  {s.rate_hint != null && <Badge>Usually {money(s.rate_hint)}</Badge>}
                </div>
                {gated && (
                  <p className="mt-3 flex items-center gap-2 text-sm text-warn-700">
                    <FileBadge className="size-4" /> Needs an approved credential before you can apply.{' '}
                    <Link to="/app/provider/credentials" className="font-semibold underline">Upload credential</Link>
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      ) : (
        <EmptyState icon={Wrench} title="No services yet" body="Add the services you offer so we can show you matching requests." />
      )}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit service' : 'Add a service'}>
        {editing && <ServiceForm key={editing.id ?? 'new'} editing={editing} onDone={() => setEditing(null)} />}
      </Modal>
    </div>
  )
}
