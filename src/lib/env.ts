export const env = {
  supabaseUrl: (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '',
  supabaseAnonKey: (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '',
  siteUrl: ((import.meta.env.VITE_SITE_URL as string | undefined)?.trim() || window.location.origin).replace(/\/$/, ''),
  googleAuthEnabled: import.meta.env.VITE_GOOGLE_AUTH_ENABLED === 'true',
  phoneAuthEnabled: import.meta.env.VITE_PHONE_AUTH_ENABLED === 'true',
  // True once the send-notification-emails Edge Function is deployed (it works with or without an email provider key).
  emailDispatchEnabled: import.meta.env.VITE_EMAIL_DISPATCH_ENABLED === 'true',
  // Optional public support address shown on /contact. Leave empty to hide it.
  supportEmail: (import.meta.env.VITE_SUPPORT_EMAIL as string | undefined)?.trim() ?? '',
}

export const isConfigured = Boolean(env.supabaseUrl && env.supabaseAnonKey)
