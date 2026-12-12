export type Tone = 'neutral' | 'blush' | 'ok' | 'warn' | 'bad' | 'info'

type StatusInfo = { label: string; tone: Tone; help?: string }

export const REQUEST_STATUS: Record<string, StatusInfo> = {
  draft: { label: 'Draft', tone: 'neutral', help: 'Only you can see this request.' },
  open: { label: 'Open', tone: 'blush', help: 'Providers can see and apply to this request.' },
  assigned: { label: 'Provider selected', tone: 'info', help: 'You selected a provider. See the booking for next steps.' },
  in_progress: { label: 'In progress', tone: 'warn' },
  completed: { label: 'Completed', tone: 'ok' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
}

export const APPLICATION_STATUS: Record<string, StatusInfo> = {
  pending: { label: 'Pending', tone: 'blush', help: 'Waiting for the customer to decide.' },
  accepted: { label: 'Selected', tone: 'ok' },
  rejected: { label: 'Not selected', tone: 'neutral' },
  withdrawn: { label: 'Withdrawn', tone: 'neutral' },
}

export const BOOKING_STATUS: Record<string, StatusInfo> = {
  confirmed: { label: 'Confirmed', tone: 'info' },
  in_progress: { label: 'In progress', tone: 'warn' },
  completion_pending: { label: 'Awaiting confirmation', tone: 'blush' },
  completed: { label: 'Completed', tone: 'ok' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
  disputed: { label: 'Issue raised', tone: 'bad' },
}

export const REVIEW_STATUS: Record<string, StatusInfo> = {
  pending: { label: 'Awaiting review', tone: 'warn' },
  approved: { label: 'Approved', tone: 'ok' },
  rejected: { label: 'Not approved', tone: 'bad' },
  expired: { label: 'Expired', tone: 'neutral' },
}

export const REPORT_STATUS: Record<string, StatusInfo> = {
  open: { label: 'Open', tone: 'bad' },
  reviewing: { label: 'Under review', tone: 'warn' },
  resolved: { label: 'Resolved', tone: 'ok' },
  dismissed: { label: 'Dismissed', tone: 'neutral' },
}

export const CREDENTIAL_TYPES: Record<string, string> = {
  certificate: 'Certificate',
  training: 'Training qualification',
  trade_credential: 'Trade credential',
  licence: 'Licence',
  work_sample: 'Work sample',
}

export const DOCUMENT_TYPES: Record<string, string> = {
  pan: 'PAN card',
  voter_id: 'Voter ID (EPIC)',
  driving_licence: 'Driving licence',
  passport: 'Passport',
}

export const REPORT_REASONS: Record<string, string> = {
  safety: 'Safety concern',
  fraud: 'Fraud or scam',
  harassment: 'Harassment or abuse',
  no_show: 'Did not show up',
  inappropriate: 'Inappropriate content',
  dispute: 'Booking dispute',
  other: 'Something else',
}

export const RISK_LABEL: Record<string, string> = {
  standard: 'Standard',
  elevated: 'Extra care',
  regulated: 'Credential required',
}
