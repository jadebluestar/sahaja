import { useState } from 'react'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { Field, Textarea } from '../ui/Field'

/** Confirmation dialog that requires a written reason (cancel, reject, suspend, ...). */
export function ReasonDialog({ open, onClose, title, description, confirmLabel, onConfirm, minLength = 5, danger = true, required = true, label = 'Reason' }: {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  confirmLabel: string
  onConfirm: (reason: string) => Promise<void>
  minLength?: number
  danger?: boolean
  required?: boolean
  label?: string
}) {
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async () => {
    if (required && reason.trim().length < minLength) {
      setError(`Please write at least ${minLength} characters.`)
      return
    }
    setBusy(true)
    try {
      await onConfirm(reason.trim())
      setReason('')
      setError('')
      onClose()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Go back</Button>
          <Button variant={danger ? 'danger' : 'primary'} loading={busy} onClick={submit}>{confirmLabel}</Button>
        </>
      }
    >
      {description && <p className="mb-4 text-sm text-ink-soft">{description}</p>}
      <Field label={label} htmlFor="reason-text" error={error} optional={!required}>
        <Textarea id="reason-text" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={500} />
      </Field>
    </Modal>
  )
}
