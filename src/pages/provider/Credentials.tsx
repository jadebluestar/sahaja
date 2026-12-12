import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FileBadge, Lock, Mail, Phone, Trash2, Upload, UserCheck } from 'lucide-react'
import { useSessionUser } from '../../auth/AuthProvider'
import { deleteCredential, fetchMyCredentials, submitCredential } from '../../api/credentials'
import { useIdentity } from '../../hooks/useIdentity'
import { credentialSchema, validateFile } from '../../lib/validation'
import { CREDENTIAL_TYPES, REVIEW_STATUS } from '../../lib/status'
import { calendarDate, dateTime } from '../../lib/format'
import { errorMessage } from '../../lib/errors'
import { PageHeader, Section } from '../../components/ui/PageHeader'
import { Field, Input, Select } from '../../components/ui/Field'
import { CategorySelect } from '../../components/domain/Pickers'
import { Button, LinkButton } from '../../components/ui/Button'
import { StatusBadge } from '../../components/ui/Badge'
import { EmptyState } from '../../components/ui/EmptyState'
import { PrivateFileLink } from '../../components/domain/PrivateFileLink'
import { useToast } from '../../components/ui/Toast'

function FilePicker({ id, file, onChange, error }: { id: string; file: File | null; onChange: (f: File | null) => void; error?: string }) {
  return (
    <div>
      <label htmlFor={id} className="flex cursor-pointer items-center gap-3 rounded-md border border-dashed border-line-strong px-4 py-3 hover:border-rose-600">
        <Upload className="size-5 text-muted" aria-hidden />
        <span className="text-sm">{file ? <strong>{file.name}</strong> : 'Choose a PDF or image (max 10 MB)'}</span>
      </label>
      <input id={id} type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => onChange(e.target.files?.[0] ?? null)} />
      {error && <p className="mt-1.5 text-sm font-medium text-bad-700" role="alert">{error}</p>}
    </div>
  )
}

type CredInput = z.input<typeof credentialSchema>

function CredentialForm({ onDone }: { onDone: () => void }) {
  const { user } = useSessionUser()
  const qc = useQueryClient()
  const toast = useToast()
  const [file, setFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState<string>()
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<CredInput>({
    resolver: zodResolver(credentialSchema),
    defaultValues: { title: '', credential_type: 'certificate', category_id: '', issuer: '', issued_on: '', expires_on: '' },
  })
  const onSubmit = handleSubmit(async (v) => {
    if (!file) { setFileError('Please choose a file.'); return }
    const err = validateFile(file, 'document')
    if (err) { setFileError(err); return }
    try {
      await submitCredential(user.id, {
        title: v.title, credential_type: v.credential_type, category_id: v.category_id || null, issuer: v.issuer || null,
        issued_on: v.issued_on || null, expires_on: v.expires_on || null,
      }, file)
      await qc.invalidateQueries({ queryKey: ['my-credentials', user.id] })
      toast.success('Credential submitted for review.')
      reset(); setFile(null); onDone()
    } catch (e) { toast.error(errorMessage(e)) }
  })
  return (
    <form onSubmit={onSubmit} className="card flex flex-col gap-4 p-5" noValidate>
      <h3 className="font-semibold">Upload a credential</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Title" htmlFor="cred-title" error={errors.title?.message} hint="E.g. ITI Electrician Certificate">
          <Input id="cred-title" {...register('title')} invalid={!!errors.title} />
        </Field>
        <Field label="Type" htmlFor="cred-type">
          <Select id="cred-type" {...register('credential_type')}>
            {Object.entries(CREDENTIAL_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </Field>
        <Field label="Service it applies to" htmlFor="cred-cat" optional hint="Approval applies only to this service.">
          <CategorySelect id="cred-cat" placeholder="General (not service-specific)" {...register('category_id')} />
        </Field>
        <Field label="Issued by" htmlFor="cred-issuer" optional><Input id="cred-issuer" {...register('issuer')} /></Field>
        <Field label="Issue date" htmlFor="cred-issued" optional><Input id="cred-issued" type="date" {...register('issued_on')} /></Field>
        <Field label="Expiry date" htmlFor="cred-expires" optional error={errors.expires_on?.message}><Input id="cred-expires" type="date" {...register('expires_on')} /></Field>
      </div>
      <FilePicker id="cred-file" file={file} onChange={(f) => { setFile(f); setFileError(undefined) }} error={fileError} />
      <p className="flex items-start gap-2 text-xs text-muted"><Lock className="mt-0.5 size-3.5 shrink-0" />Stored privately. Only you and Sahaja reviewers can open it. Customers see only the title and review status.</p>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onDone}>Cancel</Button>
        <Button type="submit" loading={isSubmitting}>Submit for review</Button>
      </div>
    </form>
  )
}

function IdentitySection() {
  const { user } = useSessionUser()
  const identity = useIdentity(user.id)
  const latest = identity.latest
  return (
    <div className="card flex flex-wrap items-center justify-between gap-3 p-5">
      <div>
        <h3 className="flex items-center gap-2 font-semibold"><UserCheck className="size-4" /> Identity and live face check</h3>
        <p className="text-sm text-muted">
          {identity.verified
            ? `Verified${latest?.expires_at ? `, valid until ${dateTime(latest.expires_at)}` : ''}.`
            : identity.state === 'pending' ? 'Submitted and awaiting review.' : 'Not verified yet. Required before you can apply for work.'}
        </p>
      </div>
      <div className="flex items-center gap-3">
        {latest && <StatusBadge map={REVIEW_STATUS} status={identity.state === 'expired' ? 'expired' : latest.status} />}
        <LinkButton to="/app/provider/verify" variant="secondary" size="sm">{identity.verified ? 'View' : 'Verify now'}</LinkButton>
      </div>
    </div>
  )
}

export function Credentials() {
  const { user } = useSessionUser()
  const qc = useQueryClient()
  const toast = useToast()
  const [adding, setAdding] = useState(false)
  const creds = useQuery({ queryKey: ['my-credentials', user.id], queryFn: () => fetchMyCredentials(user.id) })
  const del = useMutation({
    mutationFn: ({ id, path }: { id: string; path: string }) => deleteCredential(id, path),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['my-credentials', user.id] }); toast.success('Credential removed.') },
    onError: (e) => toast.error(errorMessage(e)),
  })

  return (
    <div className="max-w-3xl">
      <PageHeader title="Credentials and verification" description="Each check is separate. Customers see exactly which ones you have completed." />

      <Section title="Level 1 — Contact">
        <div className="card grid gap-3 p-5 sm:grid-cols-2">
          <p className="flex items-center gap-2 text-sm"><Mail className="size-4" /> Email: {user.email_confirmed_at ? <strong className="text-ok-700">verified</strong> : <strong className="text-warn-700">not verified</strong>}</p>
          <p className="flex items-center gap-2 text-sm"><Phone className="size-4" /> Phone: {user.phone_confirmed_at ? <strong className="text-ok-700">verified</strong> : <><strong className="text-muted">not verified</strong> <Link to="/app/settings" className="link">Settings</Link></>}</p>
        </div>
      </Section>

      <Section title="Level 2 — Identity"><IdentitySection /></Section>

      <Section
        title="Level 3 — Skills and qualifications"
        description="Certificates, training, trade credentials, licences and work samples. Each one is reviewed separately."
        action={!adding && <Button size="sm" icon={<FileBadge className="size-4" />} onClick={() => setAdding(true)}>Upload</Button>}
      >
        {adding && <div className="mb-4"><CredentialForm onDone={() => setAdding(false)} /></div>}
        {creds.data?.length ? (
          <ul className="card divide-y divide-line">
            {creds.data.map((c) => (
              <li key={c.id} className="px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold">{c.title}</p>
                    <p className="text-sm text-muted">
                      {CREDENTIAL_TYPES[c.credential_type]}{c.category?.name ? ` · for ${c.category.name}` : ' · general'}{c.issuer ? ` · ${c.issuer}` : ''}
                      {c.expires_on ? ` · expires ${calendarDate(c.expires_on)}` : ''}
                    </p>
                    <p className="text-xs text-muted">Submitted {dateTime(c.created_at)}{c.reviewed_at ? ` · reviewed ${dateTime(c.reviewed_at)}` : ''}</p>
                  </div>
                  <StatusBadge map={REVIEW_STATUS} status={c.status} />
                </div>
                {c.status === 'rejected' && c.rejection_reason && <p className="mt-2 text-sm text-bad-700">Reason: {c.rejection_reason}</p>}
                <div className="mt-2 flex items-center gap-4">
                  <PrivateFileLink bucket="credentials" path={c.file_path} />
                  {['pending', 'rejected'].includes(c.status) && (
                    <button className="inline-flex items-center gap-1 text-sm font-semibold text-bad-700 hover:underline"
                      onClick={() => { if (confirm('Remove this credential?')) del.mutate({ id: c.id, path: c.file_path }) }}>
                      <Trash2 className="size-4" /> Remove
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ) : !adding && (
          <EmptyState icon={FileBadge} title="No credentials yet" body="Upload certificates or licences for the services you offer. Some services require an approved credential before you can apply." />
        )}
      </Section>

      <Section title="Level 4 — Work history">
        <p className="text-sm text-muted">Built automatically from completed bookings and customer reviews. <Link to="/app/provider/history" className="link">View work history</Link></p>
      </Section>
    </div>
  )
}
