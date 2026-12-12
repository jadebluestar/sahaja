/** Turns Supabase/Postgres errors into short, human messages. */
export function errorMessage(err: unknown): string {
  if (!err) return 'Something went wrong.'
  if (typeof err === 'string') return err
  const e = err as { message?: string; code?: string; details?: string }
  if (e.code === '42501' && e.message?.includes('permission denied')) return 'You do not have permission to do that.'
  if (e.code === '23505') return 'This already exists.'
  if (e.code === '23514') return 'Some details are not valid. Please check the form.'
  if (e.message === 'Failed to fetch' || e.message?.includes('NetworkError')) {
    return 'Could not reach Sahaja. Check your internet connection and try again.'
  }
  if (e.message?.includes('new row violates row-level security')) return 'You do not have permission to do that.'
  return e.message || 'Something went wrong.'
}
