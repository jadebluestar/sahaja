import { supabase } from '../../lib/supabase'
import { removeFiles, uploadOwnFile } from '../../api/storage'
import type { FaceVerificationProvider, FaceVerificationResult } from './types'

/**
 * Built-in flow: both photos go to the private identity-documents bucket (owner + admins
 * only), then the database function decides according to the server setting
 * app_config.face_verification_mode:
 *   demo_auto  DEMO matcher: approves when liveness passed. No biometric comparison.
 *   manual     waits for an administrator to compare the photos.
 */
export const builtInFaceVerification: FaceVerificationProvider = {
  id: 'demo_face_matcher',
  label: 'Sahaja demo face matcher',
  isDemo: true,
  configured: true,
  async submit(input): Promise<FaceVerificationResult> {
    const asFile = (b: Blob, name: string) => new File([b], name, { type: 'image/jpeg' })
    const uploaded: string[] = []
    try {
      const idPath = await uploadOwnFile('identity-documents', input.userId, asFile(input.idPhoto, 'id.jpg'))
      uploaded.push(idPath)
      const selfiePath = await uploadOwnFile('identity-documents', input.userId, asFile(input.selfie, 'selfie.jpg'))
      uploaded.push(selfiePath)
      const { data, error } = await supabase.rpc('submit_face_verification', {
        p_legal_name: input.legalName,
        p_document_type: input.documentType,
        p_document_last4: input.documentLast4,
        p_id_path: idPath,
        p_selfie_path: selfiePath,
        p_liveness_passed: input.livenessPassed,
      })
      if (error) throw error
      const r = data as { status: FaceVerificationResult['status']; score: number | null; reason: string | null; mode: string }
      // A rejected automatic decision is final for this attempt: delete the photos now.
      if (r.status === 'rejected') await removeFiles('identity-documents', uploaded).catch(() => undefined)
      return { status: r.status, score: r.score, reason: r.reason, mode: r.mode }
    } catch (e) {
      await removeFiles('identity-documents', uploaded).catch(() => undefined)
      throw e
    }
  },
}
