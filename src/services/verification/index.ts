import { builtInFaceVerification } from './demo'
import { vendorFaceVerification } from './vendor'
import type { FaceVerificationProvider } from './types'

export type { FaceVerificationInput, FaceVerificationProvider, FaceVerificationResult } from './types'

/** Returns the active face verification provider. The vendor is used only once configured. */
export function getFaceVerificationProvider(): FaceVerificationProvider {
  return vendorFaceVerification.configured ? vendorFaceVerification : builtInFaceVerification
}
