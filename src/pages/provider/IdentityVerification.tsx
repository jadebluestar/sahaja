import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { useQueryClient } from '@tanstack/react-query'
import { Camera, CheckCircle2, CreditCard, Loader2, RotateCcw, ScanFace, ShieldCheck, XCircle } from 'lucide-react'
import { useSessionUser } from '../../auth/AuthProvider'
import { useIdentity } from '../../hooks/useIdentity'
import { brightness, frameDifference, useCamera, type CameraError } from '../../hooks/useCamera'
import { getFaceVerificationProvider, type FaceVerificationResult } from '../../services/verification'
import { identitySchema } from '../../lib/validation'
import { DOCUMENT_TYPES } from '../../lib/status'
import { dateTime } from '../../lib/format'
import { errorMessage } from '../../lib/errors'
import { PageHeader } from '../../components/ui/PageHeader'
import { Checkbox, Field, Input, Select } from '../../components/ui/Field'
import { Button, LinkButton } from '../../components/ui/Button'
import { Alert } from '../../components/ui/Alert'
import { Badge } from '../../components/ui/Badge'
import { Spinner } from '../../components/ui/Spinner'

type Details = z.output<typeof identitySchema>
type DetailsInput = z.input<typeof identitySchema>
type Step = 'details' | 'id' | 'selfie' | 'result'

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

function useObjectUrl(blob: Blob | null) {
  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : null), [blob])
  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])
  return url
}

function Steps({ step }: { step: Step }) {
  const { t } = useTranslation()
  const order: Step[] = ['details', 'id', 'selfie', 'result']
  const labels = [t('verify.step1'), t('verify.step2'), t('verify.step3'), t('verify.step4')]
  const at = order.indexOf(step)
  return (
    <ol className="mb-6 grid grid-cols-4 gap-2" aria-label="Progress">
      {labels.map((l, i) => (
        <li key={l} className="flex flex-col gap-1.5" aria-current={i === at ? 'step' : undefined}>
          <span className={`h-1.5 rounded-full ${i <= at ? 'bg-teal-600' : 'bg-line'}`} />
          <span className={`text-xs font-semibold ${i === at ? 'text-ink' : 'text-muted'}`}>{i + 1}. {l}</span>
        </li>
      ))}
    </ol>
  )
}

function CameraErrorAlert({ error }: { error: CameraError | null }) {
  const { t } = useTranslation()
  if (!error) return null
  const msg = error === 'denied' ? t('verify.cameraDenied') : error === 'insecure' ? t('verify.cameraInsecure') : error === 'missing' ? t('verify.cameraMissing') : t('verify.cameraDenied')
  return <Alert tone="bad">{msg}</Alert>
}

/** Step 2: live photo of the ID card (rear camera on phones). */
function IdCapture({ onDone, onBack }: { onDone: (b: Blob) => void; onBack: () => void }) {
  const { t } = useTranslation()
  const cam = useCamera('environment')
  const [photo, setPhoto] = useState<Blob | null>(null)
  const url = useObjectUrl(photo)
  const take = async () => { setPhoto(await cam.capture()); cam.stop() }
  return (
    <div className="flex flex-col gap-4">
      <p className="text-ink-soft">{t('verify.idInstructions')}</p>
      <CameraErrorAlert error={cam.error} />
      <div className="relative aspect-video overflow-hidden rounded-lg bg-slate-900">
        {url ? <img src={url} alt="" className="size-full object-contain" /> : (
          <>
            <video ref={cam.videoRef} playsInline muted className="size-full object-cover" />
            {cam.status === 'live' && (
              <div className="pointer-events-none absolute inset-[12%_18%] rounded-xl border-2 border-dashed border-white/80" aria-hidden />
            )}
            {cam.status !== 'live' && (
              <div className="absolute inset-0 grid place-items-center text-white/80">
                {cam.status === 'starting' ? <Loader2 className="size-8 animate-spin" /> : <CreditCard className="size-10" />}
              </div>
            )}
          </>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="ghost" onClick={() => { cam.stop(); onBack() }}>{t('common.back')}</Button>
        <div className="ml-auto flex gap-2">
          {photo ? (
            <>
              <Button variant="secondary" icon={<RotateCcw className="size-4" />} onClick={() => { setPhoto(null); void cam.start() }}>{t('verify.retake')}</Button>
              <Button onClick={() => onDone(photo)}>{t('verify.usePhoto')}</Button>
            </>
          ) : cam.status === 'live' ? (
            <Button icon={<Camera className="size-4" />} onClick={take}>{t('verify.captureId')}</Button>
          ) : (
            <Button icon={<Camera className="size-4" />} loading={cam.status === 'starting'} onClick={() => void cam.start()}>{t('verify.startCamera')}</Button>
          )}
        </div>
      </div>
      {cam.status === 'idle' && !photo && <p className="text-sm text-muted">{t('verify.cameraHelp')}</p>}
    </div>
  )
}

/** Step 3: guided live selfie. Checks for real movement between prompts and adequate light. */
function SelfieCapture({ onDone, onBack }: { onDone: (selfie: Blob, livenessPassed: boolean) => void; onBack: () => void }) {
  const { t } = useTranslation()
  const cam = useCamera('user')
  const [prompt, setPrompt] = useState<string | null>(null)
  const [progress, setProgress] = useState(0)
  const [failed, setFailed] = useState(false)
  const running = useRef(false)

  const run = async () => {
    if (running.current) return
    running.current = true
    setFailed(false)
    const steps = [
      { key: 'center', text: t('verify.promptCenter') },
      { key: 'left', text: t('verify.promptLeft') },
      { key: 'right', text: t('verify.promptRight') },
      { key: 'blink', text: t('verify.promptBlink') },
      { key: 'hold', text: t('verify.promptHold') },
    ]
    const samples: Record<string, Uint8ClampedArray | null> = {}
    let selfie: Blob | null = null
    for (let i = 0; i < steps.length; i++) {
      setPrompt(steps[i].text)
      setProgress(i / steps.length)
      await sleep(1800)
      samples[steps[i].key] = cam.sample()
      if (steps[i].key === 'hold') selfie = await cam.capture()
    }
    setProgress(1)
    const c = samples.center, l = samples.left, r = samples.right, h = samples.hold
    const moved = !!(c && l && r) && Math.max(frameDifference(c, l), frameDifference(c, r)) > 6
    const lit = !!h && brightness(h) > 35
    const passed = moved && lit
    running.current = false
    setPrompt(null)
    if (!passed || !selfie) { setFailed(true); return }
    cam.stop()
    onDone(selfie, true)
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-ink-soft">{t('verify.selfieInstructions')}</p>
      <CameraErrorAlert error={cam.error} />
      {failed && <Alert tone="warn">{t('verify.livenessFailed')}</Alert>}
      <div className="relative mx-auto aspect-[3/4] w-full max-w-sm overflow-hidden rounded-lg bg-slate-900">
        <video ref={cam.videoRef} playsInline muted className="size-full -scale-x-100 object-cover" />
        {cam.status === 'live' && (
          <div className="pointer-events-none absolute inset-[10%_14%_18%] rounded-[50%] border-4 border-white/80 shadow-[0_0_0_999px_rgba(15,23,42,0.45)]" aria-hidden />
        )}
        {cam.status !== 'live' && (
          <div className="absolute inset-0 grid place-items-center text-white/80">
            {cam.status === 'starting' ? <Loader2 className="size-8 animate-spin" /> : <ScanFace className="size-12" />}
          </div>
        )}
        {prompt && (
          <div className="absolute inset-x-0 bottom-0 bg-slate-900/80 p-3 text-center text-white" aria-live="assertive">
            <p className="font-semibold">{prompt}</p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/20"><div className="h-full bg-teal-400 transition-all duration-500" style={{ width: `${progress * 100}%` }} /></div>
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="ghost" disabled={!!prompt} onClick={() => { cam.stop(); onBack() }}>{t('common.back')}</Button>
        <div className="ml-auto">
          {cam.status === 'live' ? (
            <Button icon={<ScanFace className="size-4" />} loading={!!prompt} onClick={() => void run()}>{failed ? t('common.retry') : t('verify.startLiveness')}</Button>
          ) : (
            <Button icon={<Camera className="size-4" />} loading={cam.status === 'starting'} onClick={() => void cam.start()}>{t('verify.startCamera')}</Button>
          )}
        </div>
      </div>
    </div>
  )
}

function Verified({ expiresAt, method, score }: { expiresAt: string | null; method: string; score: number | null }) {
  const { t } = useTranslation()
  return (
    <div className="card flex flex-col items-start gap-3 p-6">
      <CheckCircle2 className="size-10 text-ok-700" aria-hidden />
      <h2 className="text-xl font-bold">{t('verify.alreadyVerified')}</h2>
      <div className="flex flex-wrap gap-2">
        {method === 'automated_face_match' && <Badge tone="info">{t('verify.demoBadge')}{score != null ? ` · ${score.toFixed(3)}` : ''}</Badge>}
        {expiresAt && <Badge tone="ok">{t('verify.validUntil', { date: dateTime(expiresAt) })}</Badge>}
      </div>
      <LinkButton to="/app/provider/profile">{t('verify.continueToProfile')}</LinkButton>
    </div>
  )
}

export function IdentityVerification() {
  const { t } = useTranslation()
  const { user } = useSessionUser()
  const qc = useQueryClient()
  const identity = useIdentity(user.id)
  const provider = getFaceVerificationProvider()
  const [step, setStep] = useState<Step>('details')
  const [details, setDetails] = useState<Details | null>(null)
  const [idPhoto, setIdPhoto] = useState<Blob | null>(null)
  const [result, setResult] = useState<FaceVerificationResult | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { register, handleSubmit, control, formState: { errors } } = useForm<DetailsInput, unknown, Details>({
    resolver: zodResolver(identitySchema),
    defaultValues: { legal_name: '', document_type: 'pan', document_last4: '' },
  })

  const submit = async (selfie: Blob, livenessPassed: boolean) => {
    if (!details || !idPhoto) return
    setStep('result')
    setSubmitting(true)
    setError(null)
    try {
      const r = await provider.submit({
        userId: user.id, legalName: details.legal_name, documentType: details.document_type,
        documentLast4: details.document_last4, idPhoto, selfie, livenessPassed,
      })
      setResult(r)
      await qc.invalidateQueries({ queryKey: ['identity-checks', user.id] })
      await qc.invalidateQueries({ queryKey: ['trust', user.id] })
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setSubmitting(false)
    }
  }

  const restart = () => { setResult(null); setError(null); setIdPhoto(null); setStep('details') }

  if (identity.isLoading) return <Spinner />

  const header = <PageHeader title={t('verify.title')} description={t('verify.subtitle')} />

  if (!result && identity.verified && identity.latest) {
    return <div className="max-w-2xl">{header}<Verified expiresAt={identity.latest.expires_at} method={identity.latest.method} score={identity.latest.face_match_score} /></div>
  }
  if (!result && identity.state === 'pending') {
    return (
      <div className="max-w-2xl">{header}
        <Alert tone="warn" title={t('verify.pendingTitle')}>{t('verify.pendingBody')}</Alert>
      </div>
    )
  }

  return (
    <div className="max-w-2xl">
      {header}
      {provider.isDemo && (
        <Alert tone="info" className="mb-4" title={t('verify.demoBadge')}>{t('verify.demoNote')}</Alert>
      )}
      {!result && identity.state === 'rejected' && identity.latest?.rejection_reason && step === 'details' && (
        <Alert tone="bad" className="mb-4" title={t('verify.rejectedTitle')}>{identity.latest.rejection_reason}</Alert>
      )}
      <div className="card p-5 sm:p-6">
        <Steps step={step} />

        {step === 'details' && (
          <form
            onSubmit={handleSubmit((v) => { setDetails(v); setStep('id') })}
            className="flex flex-col gap-4"
            noValidate
          >
            <Alert tone="info" title={t('verify.noAadhaar')}>{t('verify.noAadhaarBody')}</Alert>
            <Field label={t('verify.legalName')} htmlFor="v-name" error={errors.legal_name?.message}>
              <Input id="v-name" autoComplete="name" {...register('legal_name')} invalid={!!errors.legal_name} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('verify.docType')} htmlFor="v-type">
                <Select id="v-type" {...register('document_type')}>
                  {Object.entries(DOCUMENT_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </Select>
              </Field>
              <Field label={t('verify.last4')} htmlFor="v-last4" error={errors.document_last4?.message}>
                <Input id="v-last4" maxLength={4} autoComplete="off" {...register('document_last4')} invalid={!!errors.document_last4} />
              </Field>
            </div>
            <Controller control={control} name="consent" render={({ field }) => (
              <div>
                <Checkbox id="v-consent" checked={!!field.value} onChange={(e) => field.onChange(e.target.checked || undefined)} label={t('verify.consent')} />
                {errors.consent && <p className="mt-1.5 text-sm font-medium text-bad-700">{t('verify.consentRequired')}</p>}
              </div>
            )} />
            <div><Button type="submit" icon={<ShieldCheck className="size-4" />}>{t('common.continue')}</Button></div>
          </form>
        )}

        {step === 'id' && <IdCapture onBack={() => setStep('details')} onDone={(b) => { setIdPhoto(b); setStep('selfie') }} />}

        {step === 'selfie' && <SelfieCapture onBack={() => setStep('id')} onDone={(s, live) => void submit(s, live)} />}

        {step === 'result' && (
          <div className="flex flex-col items-start gap-3 py-2" aria-live="polite">
            {submitting && <p className="flex items-center gap-2 font-semibold"><Loader2 className="size-5 animate-spin" /> {t('verify.submitting')}</p>}
            {error && (
              <>
                <Alert tone="bad">{error}</Alert>
                <Button variant="secondary" icon={<RotateCcw className="size-4" />} onClick={restart}>{t('verify.tryAgain')}</Button>
              </>
            )}
            {result?.status === 'approved' && (
              <>
                <CheckCircle2 className="size-10 text-ok-700" aria-hidden />
                <h2 className="text-xl font-bold">{t('verify.approvedTitle')}</h2>
                <p className="text-ink-soft">{t('verify.approvedBody', { score: result.score?.toFixed(3) ?? '—' })}</p>
                <LinkButton to="/app/provider/profile">{t('verify.continueToProfile')}</LinkButton>
              </>
            )}
            {result?.status === 'pending' && <Alert tone="warn" title={t('verify.pendingTitle')}>{t('verify.pendingBody')}</Alert>}
            {result?.status === 'rejected' && (
              <>
                <XCircle className="size-10 text-bad-700" aria-hidden />
                <h2 className="text-xl font-bold">{t('verify.rejectedTitle')}</h2>
                {result.reason && <p className="text-ink-soft">{result.reason}</p>}
                <Button variant="secondary" icon={<RotateCcw className="size-4" />} onClick={restart}>{t('verify.tryAgain')}</Button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
