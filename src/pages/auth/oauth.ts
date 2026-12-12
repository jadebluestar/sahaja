import { supabase } from '../../lib/supabase'
import { env } from '../../lib/env'

export async function signInWithGoogle() {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${env.siteUrl}/auth/callback` },
  })
  if (error) throw error
}
