export function NotConfigured() {
  return (
    <div className="mx-auto max-w-xl px-6 py-16">
      <h1 className="text-2xl font-bold">Sahaja is not configured</h1>
      <p className="mt-3 text-ink-soft">
        The Supabase connection settings are missing. Set <code className="rounded bg-blush-50 px-1">VITE_SUPABASE_URL</code> and{' '}
        <code className="rounded bg-blush-50 px-1">VITE_SUPABASE_ANON_KEY</code> (see <code>.env.example</code> and the README), then rebuild.
      </p>
    </div>
  )
}
