import { z } from 'zod'
import { todayISO } from './format'

const trimmed = (min: number, max: number, label: string) =>
  z.string().trim().min(min, `${label} must be at least ${min} characters`).max(max, `${label} must be at most ${max} characters`)

export const emailSchema = z.string().trim().toLowerCase().email('Enter a valid email address')

export const passwordSchema = z
  .string()
  .min(8, 'Use at least 8 characters')
  .max(72, 'Use at most 72 characters')
  .regex(/[A-Za-z]/, 'Include at least one letter')
  .regex(/[0-9]/, 'Include at least one number')

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Enter your password'),
})

export const signUpSchema = z
  .object({
    fullName: trimmed(2, 120, 'Name'),
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
    acceptTerms: z.literal(true, { error: 'Please accept the terms to continue' }),
  })
  .refine((v) => v.password === v.confirmPassword, { path: ['confirmPassword'], message: 'Passwords do not match' })

export const resetPasswordSchema = z
  .object({ password: passwordSchema, confirmPassword: z.string() })
  .refine((v) => v.password === v.confirmPassword, { path: ['confirmPassword'], message: 'Passwords do not match' })

export const profileSchema = z.object({
  full_name: trimmed(2, 120, 'Name'),
  area: z.string().min(1, 'Choose your area'),
  bio: z.string().trim().max(1000).optional().or(z.literal('')),
})

const skillsSchema = z
  .array(z.string().trim().min(1).max(40))
  .max(10, 'Add at most 10 skills')

export const requestSchema = z.object({
  title: trimmed(5, 120, 'Title'),
  category_id: z.string().uuid('Choose a service'),
  description: trimmed(20, 2000, 'Description'),
  required_skills: skillsSchema,
  area: z.string().min(1, 'Choose an area'),
  preferred_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a date')
    .refine((d) => d >= todayISO(), 'Date cannot be in the past'),
  start_time: z.string().regex(/^\d{2}:\d{2}/, 'Choose a start time'),
  duration_hours: z.coerce.number<number>().min(0.5, 'At least 30 minutes').max(12, 'At most 12 hours'),
  budget_amount: z.coerce.number<number>().int('Whole rupees only').min(50, 'Minimum ₹50').max(100000, 'Maximum ₹1,00,000'),
  budget_type: z.enum(['fixed', 'hourly']),
  instructions: z.string().trim().max(1000).optional().or(z.literal('')),
})
export type RequestFormValues = z.infer<typeof requestSchema>

export const applicationSchema = z.object({
  introduction: trimmed(10, 600, 'Introduction'),
  experience: z.string().trim().max(600).optional().or(z.literal('')),
  proposed_price: z.coerce.number<number>().int('Whole rupees only').min(50, 'Minimum ₹50').max(100000, 'Maximum ₹1,00,000'),
  availability_confirmed: z.literal(true, { error: 'Please confirm you are available' }),
})
export type ApplicationFormValues = z.infer<typeof applicationSchema>

export const providerProfileSchema = z
  .object({
    headline: trimmed(3, 120, 'Headline'),
    about: z.string().trim().max(1500).optional().or(z.literal('')),
    experience_years: z.coerce.number<number>().int().min(0).max(60),
    service_radius_km: z.coerce.number<number>().int().min(1, 'At least 1 km').max(30, 'At most 30 km'),
    available_days: z.array(z.enum(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'])),
    available_from: z.string().optional().or(z.literal('')),
    available_until: z.string().optional().or(z.literal('')),
    is_accepting_work: z.boolean(),
  })
  .refine((v) => !v.available_from || !v.available_until || v.available_from < v.available_until, {
    path: ['available_until'],
    message: 'End time must be after start time',
  })
export type ProviderProfileValues = z.infer<typeof providerProfileSchema>

export const serviceSchema = z.object({
  category_id: z.string().uuid('Choose a service'),
  description: z.string().trim().max(600).optional().or(z.literal('')),
  skills: skillsSchema,
  rate_hint: z.union([z.literal(''), z.coerce.number<number>().int().min(0).max(100000)]).optional(),
})

export const credentialSchema = z
  .object({
    title: trimmed(3, 120, 'Title'),
    credential_type: z.enum(['certificate', 'training', 'trade_credential', 'licence', 'work_sample']),
    category_id: z.string().optional().or(z.literal('')),
    issuer: z.string().trim().max(120).optional().or(z.literal('')),
    issued_on: z.string().optional().or(z.literal('')),
    expires_on: z.string().optional().or(z.literal('')),
  })
  .refine((v) => !v.issued_on || !v.expires_on || v.expires_on >= v.issued_on, {
    path: ['expires_on'],
    message: 'Expiry must be after the issue date',
  })

export const identitySchema = z.object({
  legal_name: trimmed(3, 120, 'Legal name'),
  document_type: z.enum(['pan', 'voter_id', 'driving_licence', 'passport']),
  document_last4: z.string().trim().regex(/^[A-Za-z0-9]{4}$/, 'Enter exactly the last 4 letters or digits'),
  consent: z.literal(true, { error: 'Your consent is required' }),
})

export const reviewSchema = z.object({
  rating: z.number().int().min(1, 'Choose a rating').max(5),
  comment: z.string().trim().max(1000).optional().or(z.literal('')),
})

export const reportSchema = z.object({
  reason: z.enum(['safety', 'fraud', 'harassment', 'no_show', 'inappropriate', 'other']),
  details: trimmed(10, 2000, 'Details'),
})

export const FILE_LIMITS = {
  image: { types: ['image/jpeg', 'image/png', 'image/webp'], maxBytes: 5 * 1024 * 1024 },
  document: { types: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'], maxBytes: 10 * 1024 * 1024 },
  avatar: { types: ['image/jpeg', 'image/png', 'image/webp'], maxBytes: 2 * 1024 * 1024 },
}

export function validateFile(file: File, kind: keyof typeof FILE_LIMITS): string | null {
  const rule = FILE_LIMITS[kind]
  if (!rule.types.includes(file.type)) {
    return kind === 'document' ? 'Upload a PDF, JPG, PNG or WebP file' : 'Upload a JPG, PNG or WebP image'
  }
  if (file.size > rule.maxBytes) return `File is too large (max ${Math.round(rule.maxBytes / 1024 / 1024)} MB)`
  return null
}
