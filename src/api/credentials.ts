import { supabase } from '../lib/supabase'
import { removeFiles, uploadOwnFile } from './storage'

export async function fetchMyCredentials(userId: string) {
  const { data, error } = await supabase
    .from('credentials')
    .select('*, category:service_categories(name)')
    .eq('provider_id', userId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}

export type CredentialInput = {
  title: string
  credential_type: 'certificate' | 'training' | 'trade_credential' | 'licence' | 'work_sample'
  category_id: string | null
  issuer: string | null
  issued_on: string | null
  expires_on: string | null
}

export async function submitCredential(userId: string, input: CredentialInput, file: File) {
  const path = await uploadOwnFile('credentials', userId, file)
  const { error } = await supabase.from('credentials').insert({ provider_id: userId, file_path: path, ...input })
  if (error) {
    await removeFiles('credentials', [path]).catch(() => undefined)
    throw error
  }
}

export async function deleteCredential(id: string, path: string) {
  const { error } = await supabase.from('credentials').delete().eq('id', id)
  if (error) throw error
  await removeFiles('credentials', [path]).catch(() => undefined)
}

export async function fetchMyIdentityChecks(userId: string) {
  const { data, error } = await supabase
    .from('verification_checks')
    .select('id, status, method, provider, document_type, document_last4, submitted_at, reviewed_at, rejection_reason, expires_at, face_match_score, auto_decided')
    .eq('user_id', userId)
    .order('submitted_at', { ascending: false })
  if (error) throw error
  return data
}
