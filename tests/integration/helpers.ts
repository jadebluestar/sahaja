import { execSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

type Env = { url: string; anonKey: string; serviceKey: string; dbUrl: string }

let cached: Env | null = null

/** Reads connection details from env, falling back to the local Supabase CLI stack. */
export function env(): Env {
  if (cached) return cached
  if (process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    cached = {
      url: process.env.SUPABASE_URL,
      anonKey: process.env.SUPABASE_ANON_KEY,
      serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
      dbUrl: process.env.SUPABASE_DB_URL ?? '',
    }
    return cached
  }
  const out = execSync('npx supabase status -o json', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  const s = JSON.parse(out.slice(out.indexOf('{')))
  cached = { url: s.API_URL, anonKey: s.ANON_KEY, serviceKey: s.SERVICE_ROLE_KEY, dbUrl: s.DB_URL }
  return cached
}

export function anon(): SupabaseClient {
  return createClient(env().url, env().anonKey, { auth: { persistSession: false, autoRefreshToken: false } })
}

export function service(): SupabaseClient {
  return createClient(env().url, env().serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
}

export type TestUser = { id: string; email: string; client: SupabaseClient }

/** Creates a confirmed user via the admin API and returns a signed-in client. */
export async function createUser(name: string): Promise<TestUser> {
  const email = `test-${name}-${randomUUID().slice(0, 8)}@example.com`
  const password = `T3st-${randomUUID()}`
  const admin = service()
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: `Test ${name}`, role: 'admin' }, // role in metadata must be ignored
  })
  if (error) throw error
  const client = anon()
  const { error: signInError } = await client.auth.signInWithPassword({ email, password })
  if (signInError) throw signInError
  return { id: data.user!.id, email, client }
}

/** Grants admin through the trusted path (service role / SQL), never through the browser. */
export async function makeAdmin(userId: string) {
  const { error } = await service().from('user_roles').insert({ user_id: userId, role: 'admin' })
  if (error) throw error
}

export async function categoryId(slug: string): Promise<string> {
  const { data, error } = await anon().from('service_categories').select('id').eq('slug', slug).single()
  if (error) throw error
  return data.id
}

export function tomorrow(): string {
  const d = new Date(Date.now() + 2 * 86400000)
  return d.toISOString().slice(0, 10)
}

export async function setupProvider(u: TestUser, area = 'Tilakwadi') {
  await u.client.from('profiles').update({ area, active_mode: 'provider', onboarded: true }).eq('id', u.id)
  const { error } = await u.client.from('provider_profiles').insert({
    user_id: u.id,
    headline: 'Test provider',
    experience_years: 3,
    service_radius_km: 10,
    available_days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'],
  })
  if (error) throw error
}

export async function createOpenRequest(u: TestUser, slug = 'school-tutoring', extra: Record<string, unknown> = {}) {
  const { data, error } = await u.client
    .from('service_requests')
    .insert({
      customer_id: u.id,
      category_id: await categoryId(slug),
      title: 'Evening maths tutoring',
      description: 'Need help with class 8 algebra revision for two evenings.',
      required_skills: ['Mathematics'],
      area: 'Tilakwadi',
      preferred_date: tomorrow(),
      start_time: '17:00',
      duration_hours: 2,
      budget_amount: 500,
      budget_type: 'fixed',
      status: 'open',
      ...extra,
    })
    .select('*')
    .single()
  if (error) throw error
  return data
}
