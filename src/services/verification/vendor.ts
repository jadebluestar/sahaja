import type { FaceVerificationProvider } from './types'

/**
 * Slot for a real face-match / KYC vendor (e.g. HyperVerge, IDfy, AWS Rekognition).
 *
 * Integration contract (see docs/VERIFICATION.md):
 *  1. The browser sends the two captures to a Supabase Edge Function
 *     (e.g. `face-verification`) that holds the vendor API key server-side.
 *  2. The function calls the vendor's face-match + liveness APIs.
 *  3. It writes a verification_checks row with the service role:
 *     method='automated_face_match', provider=<vendor>, provider_reference=<vendor ref>,
 *     face_match_score=<score>, status=<decision>. No raw ID numbers are stored.
 *
 * No vendor is selected yet. `configured` stays false until one is.
 */
export const vendorFaceVerification: FaceVerificationProvider = {
  id: 'vendor_unconfigured',
  label: 'Third-party face verification',
  isDemo: false,
  configured: false,
  async submit() {
    throw new Error('Third-party face verification is not configured for this deployment.')
  },
}
