import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Tags } from 'lucide-react'
import { fetchCategories, groupCategories } from '../../api/reference'
import { saveCategory } from '../../api/admin'
import { PageHeader } from '../../components/ui/PageHeader'
import { Button } from '../../components/ui/Button'
import { Checkbox, Field, Input, Select, Textarea } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { Badge } from '../../components/ui/Badge'
import { EmptyState } from '../../components/ui/EmptyState'
import { Spinner } from '../../components/ui/Spinner'
import { useToast } from '../../components/ui/Toast'
import { RISK_LABEL } from '../../lib/status'
import { errorMessage } from '../../lib/errors'
import type { Category } from '../../lib/types'

const schema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().regex(/^[a-z0-9-]{2,60}$/, 'Lowercase letters, numbers and hyphens only'),
  parent_id: z.string(),
  description: z.string().max(500),
  risk_level: z.enum(['standard', 'elevated', 'regulated']),
  requires_credential: z.boolean(),
  requires_identity: z.boolean(),
  credential_hint: z.string().max(300),
  safety_note: z.string().max(500),
  is_active: z.boolean(),
  sort_order: z.coerce.number<number>().int().min(0).max(999),
})
type Values = z.infer<typeof schema>

function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60)
}

function CategoryForm({ cat, groups, onDone }: { cat: Category | null; groups: Category[]; onDone: () => void }) {
  const qc = useQueryClient()
  const toast = useToast()
  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm<z.input<typeof schema>, unknown, Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: cat?.name ?? '', slug: cat?.slug ?? '', parent_id: cat?.parent_id ?? (cat ? '' : groups[0]?.id ?? ''),
      description: cat?.description ?? '', risk_level: (cat?.risk_level as Values['risk_level']) ?? 'standard',
      requires_credential: cat?.requires_credential ?? false, requires_identity: cat?.requires_identity ?? false,
      credential_hint: cat?.credential_hint ?? '', safety_note: cat?.safety_note ?? '', is_active: cat?.is_active ?? true, sort_order: cat?.sort_order ?? 0,
    },
  })
  const onSubmit = handleSubmit(async (v) => {
    try {
      await saveCategory(cat?.id ?? null, {
        ...v, parent_id: v.parent_id || null, description: v.description || null,
        credential_hint: v.credential_hint || null, safety_note: v.safety_note || null,
      })
      await qc.invalidateQueries({ queryKey: ['admin', 'categories'] })
      await qc.invalidateQueries({ queryKey: ['categories'] })
      toast.success('Category saved.')
      onDone()
    } catch (e) { toast.error(errorMessage(e)) }
  })
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" htmlFor="c-name" error={errors.name?.message}>
          <Input id="c-name" {...register('name', { onChange: (e) => { if (!cat) setValue('slug', slugify(e.target.value)) } })} />
        </Field>
        <Field label="Slug" htmlFor="c-slug" error={errors.slug?.message}><Input id="c-slug" {...register('slug')} /></Field>
        <Field label="Group" htmlFor="c-parent" hint="Leave empty to create a new top-level group.">
          <Select id="c-parent" {...register('parent_id')}>
            <option value="">— Top-level group —</option>
            {groups.filter((g) => g.id !== cat?.id).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </Select>
        </Field>
        <Field label="Risk level" htmlFor="c-risk">
          <Select id="c-risk" {...register('risk_level')}>
            {Object.entries(RISK_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </Field>
      </div>
      <Field label="Description" htmlFor="c-desc" optional><Textarea id="c-desc" rows={2} {...register('description')} /></Field>
      <Checkbox id="c-cred" {...register('requires_credential')} label="Providers need an approved credential for this service to apply" />
      <Checkbox id="c-id" {...register('requires_identity')} label="Providers need an approved identity check to apply" />
      <Field label="Credential guidance" htmlFor="c-hint" optional><Textarea id="c-hint" rows={2} {...register('credential_hint')} /></Field>
      <Field label="Safety note shown to users" htmlFor="c-safety" optional><Textarea id="c-safety" rows={2} {...register('safety_note')} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Sort order" htmlFor="c-sort"><Input id="c-sort" type="number" {...register('sort_order')} /></Field>
        <div className="self-end pb-2.5"><Checkbox id="c-active" {...register('is_active')} label="Active (visible to users)" /></div>
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onDone}>Cancel</Button>
        <Button type="submit" loading={isSubmitting}>Save category</Button>
      </div>
    </form>
  )
}

export function CategoryManagement() {
  const q = useQuery({ queryKey: ['admin', 'categories'], queryFn: () => fetchCategories(true) })
  const [editing, setEditing] = useState<{ cat: Category | null } | null>(null)
  if (q.isLoading) return <Spinner />
  const all = q.data ?? []
  const grouped = groupCategories(all)
  return (
    <div>
      <PageHeader
        title="Service categories"
        description="Categories are data-driven: changes apply immediately without code changes. Deactivate rather than delete categories that are in use."
        actions={<Button icon={<Plus className="size-4" />} onClick={() => setEditing({ cat: null })}>New category</Button>}
      />
      {grouped.length ? (
        <div className="flex flex-col gap-4">
          {grouped.map(({ group, services }) => (
            <section key={group.id} className="card">
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <p className="font-semibold">{group.name} {!group.is_active && <Badge>Inactive</Badge>}</p>
                <button className="rounded p-1.5 text-muted hover:bg-canvas" aria-label={`Edit ${group.name}`} onClick={() => setEditing({ cat: group })}><Pencil className="size-4" /></button>
              </div>
              <ul className="divide-y divide-line">
                {services.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className={s.is_active ? '' : 'text-muted line-through'}>{s.name}</span>
                      <span className="font-mono text-xs text-muted">{s.slug}</span>
                      {s.risk_level !== 'standard' && <Badge tone={s.risk_level === 'regulated' ? 'warn' : 'info'}>{RISK_LABEL[s.risk_level]}</Badge>}
                      {s.requires_identity && <Badge tone="warn">ID check</Badge>}
                      {!s.is_active && <Badge>Inactive</Badge>}
                    </div>
                    <button className="rounded p-1.5 text-muted hover:bg-canvas" aria-label={`Edit ${s.name}`} onClick={() => setEditing({ cat: s })}><Pencil className="size-4" /></button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : <EmptyState icon={Tags} title="No categories" />}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.cat ? `Edit ${editing.cat.name}` : 'New category'}>
        {editing && <CategoryForm key={editing.cat?.id ?? 'new'} cat={editing.cat} groups={all.filter((c) => !c.parent_id)} onDone={() => setEditing(null)} />}
      </Modal>
    </div>
  )
}
