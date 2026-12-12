import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { Field, Select, Textarea } from '../ui/Field'
import { reportSchema } from '../../lib/validation'
import { REPORT_REASONS } from '../../lib/status'
import { fileReport } from '../../api/reports'
import { useSessionUser } from '../../auth/AuthProvider'
import { useToast } from '../ui/Toast'
import { errorMessage } from '../../lib/errors'

type Values = z.infer<typeof reportSchema>

export function ReportDialog({ open, onClose, reportedUserId, bookingId, requestId, subject }: {
  open: boolean; onClose: () => void; reportedUserId?: string | null; bookingId?: string | null; requestId?: string | null; subject: string
}) {
  const { user } = useSessionUser()
  const toast = useToast()
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<Values>({
    resolver: zodResolver(reportSchema),
    defaultValues: { reason: 'safety', details: '' },
  })
  const submit = handleSubmit(async (v) => {
    try {
      await fileReport({ reporterId: user.id, reportedUserId, bookingId, requestId, ...v })
      toast.success('Report submitted. The Sahaja team will review it.')
      reset()
      onClose()
    } catch (e) {
      toast.error(errorMessage(e))
    }
  })
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Report ${subject}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button loading={isSubmitting} onClick={submit}>Submit report</Button>
        </>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        <p className="text-sm text-ink-soft">
          Reports are only visible to you and Sahaja administrators. If you are in immediate danger, call <strong>112</strong>.
        </p>
        <Field label="What happened?" htmlFor="report-reason" error={errors.reason?.message}>
          <Select id="report-reason" {...register('reason')}>
            {Object.entries(REPORT_REASONS).filter(([k]) => k !== 'dispute').map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </Field>
        <Field label="Details" htmlFor="report-details" error={errors.details?.message} hint="Describe what happened, when, and anything that would help us review it.">
          <Textarea id="report-details" rows={5} {...register('details')} invalid={!!errors.details} />
        </Field>
      </form>
    </Modal>
  )
}
