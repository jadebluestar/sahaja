import { supabase } from '../lib/supabase'

export type Bucket = 'avatars' | 'request-photos' | 'credentials' | 'identity-documents'

const EXT: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf',
}

/** Uploads into the caller's own folder: "<uid>/<random>.<ext>". Returns the object path. */
export async function uploadOwnFile(bucket: Bucket, userId: string, file: File): Promise<string> {
  const path = `${userId}/${crypto.randomUUID()}.${EXT[file.type] ?? 'bin'}`
  const { error } = await supabase.storage.from(bucket).upload(path, file, { contentType: file.type, upsert: false })
  if (error) throw error
  return path
}

export async function removeFiles(bucket: Bucket, paths: string[]) {
  if (!paths.length) return
  const { error } = await supabase.storage.from(bucket).remove(paths)
  if (error) throw error
}

/** Short-lived signed URL (60 s) for private documents. Never stored or logged. */
export async function signedUrl(bucket: Exclude<Bucket, 'avatars'>, path: string, seconds = 60): Promise<string> {
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, seconds)
  if (error) throw error
  return data.signedUrl
}

export function avatarUrl(path: string | null | undefined): string | null {
  if (!path) return null
  return supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl
}
