import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { supabase } from '../../lib/supabase'
import { env } from '../../lib/env'
import { emailSchema } from '../../lib/validation'
import { errorMessage } from '../../lib/errors'
import { Field, Input } from '../../components/ui/Field'
import { Button } from '../../components/ui/Button'
import { Alert } from '../../components/ui/Alert'
import { AuthCard } from './AuthCard'

const schema = z.object({ email: emailSchema })

export function ForgotPassword() {
  const [sent, setSent] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) })
  const onSubmit = handleSubmit(async ({ email }) => {
    setError(null)
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${env.siteUrl}/reset-password` })
    if (error) setError(errorMessage(error))
    else setSent(email)
  })
  return (
    <AuthCard title="Reset your password" subtitle="We'll email you a link to choose a new password." footer={<Link to="/login" className="link">Back to sign in</Link>}>
      {sent ? (
        <Alert tone="ok" title="Check your email">
          If an account exists for {sent}, a password reset link is on its way. Open it on this device.
        </Alert>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
          {error && <Alert tone="bad">{error}</Alert>}
          <Field label="Email" htmlFor="email" error={errors.email?.message}>
            <Input id="email" type="email" autoComplete="email" {...register('email')} invalid={!!errors.email} />
          </Field>
          <Button type="submit" size="lg" loading={isSubmitting}>Send reset link</Button>
        </form>
      )}
    </AuthCard>
  )
}
