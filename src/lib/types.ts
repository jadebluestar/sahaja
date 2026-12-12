import type { Database } from './database.types'

type Tables = Database['public']['Tables']
export type Row<T extends keyof Tables> = Tables[T]['Row']

export type Profile = Row<'profiles'>
export type ProviderProfile = Row<'provider_profiles'>
export type ProviderService = Row<'provider_services'>
export type Category = Row<'service_categories'>
export type Locality = Row<'localities'>
export type Credential = Row<'credentials'>
export type VerificationCheck = Row<'verification_checks'>
export type ServiceRequest = Row<'service_requests'>
export type Application = Row<'applications'>
export type Booking = Row<'bookings'>
export type Review = Row<'reviews'>
export type Notification = Row<'notifications'>
export type Report = Row<'reports'>
export type AuditEvent = Row<'audit_events'>
export type CredentialSummary = Database['public']['Views']['credential_summaries']['Row']
export type ProviderSearchResult = Database['public']['Functions']['search_providers']['Returns'][number]

export type Mode = 'customer' | 'provider'
export type AccountType = Mode

export type TrustSummary = {
  email_verified: boolean | null
  phone_verified: boolean | null
  identity: { status: 'pending' | 'approved' | 'rejected' | 'expired'; method: 'manual_review' | 'third_party' | 'automated_face_match'; face_verified?: boolean; reviewed_at: string | null } | null
  credentials_approved: number
  credentials_pending: number
  completed_as_provider: number
  completed_as_customer: number
  repeat_customers: number
  rating_as_provider: { average: number | null; count: number }
  rating_as_customer: { average: number | null; count: number }
}
