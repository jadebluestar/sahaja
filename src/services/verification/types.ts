/**
 * Identity + face verification provider abstraction.
 *
 * Sahaja never stores Aadhaar numbers or Aadhaar images. A provider returns only a
 * status, a match score and a reference. Every result is labelled with how it was
 * reached (demo matcher, manual review or a named vendor) so users are never misled.
 */
export type FaceVerificationInput = {
  userId: string
  legalName: string
  documentType: 'pan' | 'voter_id' | 'driving_licence' | 'passport'
  documentLast4: string
  /** Photo of the ID card, captured live with the camera. */
  idPhoto: Blob
  /** Selfie captured live during the liveness prompts. */
  selfie: Blob
  /** Whether the in-browser liveness prompts were completed with real movement. */
  livenessPassed: boolean
}

export type FaceVerificationResult = {
  status: 'approved' | 'rejected' | 'pending'
  score: number | null
  reason: string | null
  /** 'demo_auto' or 'manual' (server setting), or a vendor id. */
  mode: string
}

export interface FaceVerificationProvider {
  id: string
  label: string
  /** True when results come from the demo matcher, which does not compare faces. */
  isDemo: boolean
  configured: boolean
  submit(input: FaceVerificationInput): Promise<FaceVerificationResult>
}
