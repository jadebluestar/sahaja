#!/usr/bin/env node
/**
 * Creates clearly-labelled DEMO accounts and DEMO content for the Sahaja competition demo.
 *
 *   SUPABASE_URL=...  SUPABASE_ANON_KEY=...  SUPABASE_SERVICE_ROLE_KEY=...  DEMO_PASSWORD=...  npm run seed:demo
 *   npm run seed:demo -- --reset      # delete demo accounts (and their data) first
 *
 * Run this on your own machine only. The service-role key must never be shipped to the browser.
 *
 * What it deliberately does NOT do:
 *  - approve any credential (the electrician's credential stays "pending"); demo providers get a
 *    demo face-check approval so they can apply
 *  - create completed bookings or reviews (no fake work history)
 * Applications and the sample booking are created through the same database functions the app uses.
 */
import { writeFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'

const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
const anonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
const password = process.env.DEMO_PASSWORD
const reset = process.argv.includes('--reset')

function fail(msg) {
  console.error(`\n✗ ${msg}\n`)
  process.exit(1)
}
if (!url || !anonKey || !serviceKey) fail('Set SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY.')
if (!password || password.length < 12 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
  fail('Set DEMO_PASSWORD (at least 12 characters, letters and numbers). It is not stored in the repository.')
}

const opts = { auth: { persistSession: false, autoRefreshToken: false } }
const admin = createClient(url, serviceKey, opts)

const ACCOUNTS = {
  admin: { email: 'sahaja.admin.demo@example.com', name: 'Sahaja Admin (Demo)', area: 'Camp', mode: 'customer' },
  homeowner: { email: 'asha.homeowner.demo@example.com', name: 'Asha Kulkarni (Demo)', area: 'Tilakwadi', mode: 'customer' },
  bakery: { email: 'shree.bakery.demo@example.com', name: 'Shree Bakery (Demo business)', area: 'Shahapur', mode: 'customer' },
  parent: { email: 'meera.parent.demo@example.com', name: 'Meera Patil (Demo)', area: 'Hindwadi', mode: 'customer' },
  electrician: { email: 'ramesh.electrician.demo@example.com', name: 'Ramesh Naik (Demo)', area: 'Angol', mode: 'provider' },
  tutor: { email: 'priya.tutor.demo@example.com', name: 'Priya Desai (Demo)', area: 'Tilakwadi', mode: 'provider' },
  helper: { email: 'kiran.helper.demo@example.com', name: 'Kiran Joshi (Demo)', area: 'Vadgaon', mode: 'provider' },
}

// Fixed (not random) approximate work locations for demo providers, near their Belagavi areas.
const DEMO_LOCATIONS = {
  electrician: { lat: 15.826, lng: 74.519 }, // Angol
  tutor: { lat: 15.837, lng: 74.508 }, // Tilakwadi
  helper: { lat: 15.830, lng: 74.501 }, // Vadgaon
}

async function seedProviderLocations(ids) {
  for (const [key, loc] of Object.entries(DEMO_LOCATIONS)) {
    const { data: pp } = await admin.from('provider_profiles').select('user_id').eq('user_id', ids[key]).maybeSingle()
    if (!pp) continue
    const { error } = await admin.from('provider_locations').upsert({ provider_id: ids[key], approx_lat: loc.lat, approx_lng: loc.lng, source: 'demo' })
    if (error) {
      console.warn(`  (skipped demo location for ${key}: ${error.message}. Run migration 20261212000007 first.)`)
      return
    }
  }
}

async function findUser(email) {
  for (let page = 1; page < 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 })
    if (error) throw error
    const u = data.users.find((x) => x.email === email)
    if (u) return u
    if (data.users.length < 200) return null
  }
  return null
}

function dateIn(days) {
  const d = new Date(Date.now() + days * 86400000)
  return d.toISOString().slice(0, 10)
}

async function must(p, label) {
  const { data, error } = await p
  if (error) throw new Error(`${label}: ${error.message}`)
  return data
}

async function main() {
  console.log(`Seeding demo data into ${url}`)

  if (reset) {
    for (const a of Object.values(ACCOUNTS)) {
      const u = await findUser(a.email)
      if (u) {
        await must(admin.auth.admin.deleteUser(u.id), `delete ${a.email}`)
        console.log(`  removed ${a.email}`)
      }
    }
  }

  // 1. Accounts
  const ids = {}
  const clients = {}
  for (const [key, a] of Object.entries(ACCOUNTS)) {
    let u = await findUser(a.email)
    if (!u) {
      const created = await must(
        admin.auth.admin.createUser({ email: a.email, password, email_confirm: true, user_metadata: { full_name: a.name } }),
        `create ${a.email}`,
      )
      u = created.user
      console.log(`  created ${a.email}`)
    } else {
      await must(admin.auth.admin.updateUserById(u.id, { password }), `update password ${a.email}`)
    }
    ids[key] = u.id
    await must(
      admin.from('profiles').update({
        full_name: a.name, area: a.area, onboarded: true, active_mode: a.mode, is_demo: true,
        // Admins have no customer/provider account type: they use the admin console only.
        account_type: key === 'admin' ? null : a.mode,
      }).eq('id', u.id),
      `profile ${a.email}`,
    )
    const c = createClient(url, anonKey, opts)
    await must(c.auth.signInWithPassword({ email: a.email, password }), `sign in ${a.email}`)
    clients[key] = c
  }

  await must(admin.from('user_roles').upsert({ user_id: ids.admin, role: 'admin' }), 'grant admin')

  // Demo providers have already passed the (demo) ID + live face check, so they can apply for work.
  for (const [key, a] of Object.entries(ACCOUNTS)) {
    if (a.mode !== 'provider') continue
    const { data: existing } = await admin.from('verification_checks').select('id').eq('user_id', ids[key]).eq('status', 'approved').limit(1)
    if (existing?.length) continue
    await must(admin.from('verification_checks').insert({
      user_id: ids[key], method: 'automated_face_match', provider: 'demo_face_matcher', provider_reference: `demo-seed-${key}`,
      status: 'approved', legal_name: a.name.replace(' (Demo)', ''), document_type: 'driving_licence', document_last4: 'DEMO',
      liveness_passed: true, face_match_score: 0.95, auto_decided: true,
      reviewed_at: new Date().toISOString(), expires_at: new Date(Date.now() + 730 * 864e5).toISOString(),
    }), `face check ${a.email}`)
  }

  const { count } = await admin.from('service_requests').select('id', { count: 'exact', head: true }).eq('is_demo', true)
  if (count && count > 0) {
    console.log(`\nDemo content already exists (${count} demo requests). Use --reset to recreate it.`)
    await seedProviderLocations(ids)
    writeGuide(ids)
    return
  }

  const cats = await must(admin.from('service_categories').select('id, slug'), 'categories')
  const cat = (slug) => cats.find((c) => c.slug === slug).id

  // 2. Provider profiles and services
  const providers = [
    {
      key: 'electrician',
      profile: { headline: 'Electrician · 8 years of household wiring and repairs', about: 'Demo provider. Switchboards, sockets, fans and lighting. Brings own tools.', experience_years: 8, service_radius_km: 10, available_days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'], available_from: '09:00', available_until: '19:00' },
      services: [
        { category_id: cat('electrician'), description: 'Switchboard repair, socket replacement, fan and light fitting.', skills: ['Wiring', 'Switchboards', 'Fan installation'], rate_hint: 500 },
        { category_id: cat('general-maintenance'), description: 'Small non-electrical fixes.', skills: ['Fixtures', 'Drilling'], rate_hint: 300 },
      ],
    },
    {
      key: 'tutor',
      profile: { headline: 'B.Sc. student · English and maths tutor', about: 'Demo provider. Patient tutor for classes 5–10. Speaks English, Kannada and Marathi.', experience_years: 2, service_radius_km: 5, available_days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], available_from: '16:00', available_until: '20:30' },
      services: [
        { category_id: cat('english-practice'), description: 'Spoken English practice and grammar.', skills: ['Spoken English', 'Grammar'], rate_hint: 250 },
        { category_id: cat('school-tutoring'), description: 'Maths and English for classes 5–10.', skills: ['Mathematics', 'English'], rate_hint: 300 },
        { category_id: cat('bakery-assistance'), description: 'Evening counter help on weekends.', skills: ['Customer service', 'Packing'], rate_hint: 200 },
      ],
    },
    {
      key: 'helper',
      profile: { headline: 'Shop and event helper', about: 'Demo provider. Experience in retail shops and event setup.', experience_years: 3, service_radius_km: 8, available_days: ['thu', 'fri', 'sat', 'sun'], available_from: '10:00', available_until: '21:00' },
      services: [
        { category_id: cat('bakery-assistance'), description: 'Counter, packing and cleanup.', skills: ['Packing', 'Customer service'], rate_hint: 200 },
        { category_id: cat('shop-assistance'), description: 'Stocking shelves and helping customers.', skills: ['Inventory', 'Customer service'], rate_hint: 200 },
        { category_id: cat('event-setup'), description: 'Setup and cleanup for small events.', skills: ['Setup', 'Cleanup'], rate_hint: 400 },
      ],
    },
  ]
  for (const p of providers) {
    await must(admin.from('provider_profiles').upsert({ user_id: ids[p.key], ...p.profile }), `provider profile ${p.key}`)
    for (const s of p.services) {
      await must(admin.from('provider_services').upsert({ provider_id: ids[p.key], ...s }, { onConflict: 'provider_id,category_id' }), `service ${p.key}`)
    }
  }
  await seedProviderLocations(ids)

  // 3. Electrician's credential: uploaded, awaiting review (NOT approved).
  const pdf = demoPdf('DEMO DOCUMENT - NOT A REAL CERTIFICATE. Created for the Sahaja demonstration only.')
  const credPath = `${ids.electrician}/demo-iti-electrician-certificate.pdf`
  await must(admin.storage.from('credentials').upload(credPath, pdf, { contentType: 'application/pdf', upsert: true }), 'upload demo credential')
  await must(
    admin.from('credentials').insert({
      provider_id: ids.electrician, category_id: cat('electrician'), title: 'ITI Electrician Certificate (demo document)',
      credential_type: 'trade_credential', issuer: 'Demo — not a real issuer', issued_on: '2017-07-01', file_path: credPath,
    }),
    'credential row',
  )

  // 4. Demo requests
  const reqs = await must(
    admin.from('service_requests').insert([
      {
        customer_id: ids.homeowner, category_id: cat('electrician'), title: 'Kitchen switchboard sparks when used',
        description: 'The switchboard next to the kitchen counter sparks when the mixer is plugged in. Needs inspection and repair by a qualified electrician.',
        required_skills: ['Switchboards', 'Wiring'], area: 'Tilakwadi', preferred_date: dateIn(2), start_time: '11:00', duration_hours: 2,
        budget_amount: 800, budget_type: 'fixed', instructions: 'Ground floor. Please bring your own tester.', status: 'open', is_demo: true,
      },
      {
        customer_id: ids.bakery, category_id: cat('bakery-assistance'), title: 'Counter help for the Saturday evening rush',
        description: 'Need one person to pack orders and keep the counter tidy during our busiest two hours. No cash handling.',
        required_skills: ['Packing', 'Customer service'], area: 'Shahapur', preferred_date: dateIn(4), start_time: '17:00', duration_hours: 2,
        budget_amount: 400, budget_type: 'fixed', instructions: 'Apron provided. Use the side entrance.', status: 'open', is_demo: true,
      },
      {
        customer_id: ids.parent, category_id: cat('school-tutoring'), title: 'Evening maths tutor for a class 8 student',
        description: 'Looking for a patient tutor to revise algebra and fractions before the term exam. One session to start.',
        required_skills: ['Mathematics'], area: 'Hindwadi', preferred_date: dateIn(3), start_time: '18:00', duration_hours: 1.5,
        budget_amount: 350, budget_type: 'fixed', instructions: 'A parent will be at home during the session.', status: 'open', is_demo: true,
      },
      {
        customer_id: ids.homeowner, category_id: cat('english-practice'), title: 'Spoken English practice for an adult learner',
        description: 'Two conversation sessions a week for a working adult who wants to be more confident speaking English at work.',
        required_skills: ['Spoken English'], area: 'Tilakwadi', preferred_date: dateIn(5), start_time: '19:00', duration_hours: 1,
        budget_amount: 250, budget_type: 'hourly', status: 'open', is_demo: true,
      },
    ]).select('id, title'),
    'requests',
  )
  const req = (t) => reqs.find((r) => r.title.startsWith(t)).id

  // 5. Applications through the real RPC (credential gating applies).
  const apply = (key, requestId, introduction, experience, price) =>
    must(clients[key].rpc('apply_to_request', {
      p_request: requestId, p_introduction: introduction, p_experience: experience, p_proposed_price: price, p_availability_confirmed: true,
    }), `apply ${key}`)

  const tutorApp = await apply('tutor', req('Evening maths tutor'), 'I tutor class 8 maths and can focus on algebra and fractions.', 'Two years tutoring classes 5–10 (self-reported).', 350)
  await apply('tutor', req('Counter help'), 'I am free on Saturday evenings and have helped at a family shop.', '', 400)
  await apply('helper', req('Counter help'), 'I have worked bakery counters during festival season.', 'Three years retail and event help (self-reported).', 450)
  await apply('tutor', req('Spoken English'), 'I run relaxed conversation sessions focused on everyday work situations.', '', 250)

  const elecTry = await clients.electrician.rpc('apply_to_request', {
    p_request: req('Kitchen switchboard'), p_introduction: 'I repair switchboards regularly.', p_experience: '', p_proposed_price: 800, p_availability_confirmed: true,
  })
  console.log(`  electrician apply before credential approval: ${elecTry.error ? 'blocked as expected' : 'UNEXPECTEDLY ALLOWED'}`)

  // 6. One sample booking: the parent selects the tutor (status "confirmed", awaiting provider confirmation).
  await must(clients.parent.rpc('select_application', { p_application: tutorApp }), 'select application')

  writeGuide(ids)
  console.log('\n✓ Demo data ready.')
}

function writeGuide() {
  const lines = [
    '# Sahaja demo accounts (PRIVATE — do not commit)',
    '',
    `Generated ${new Date().toISOString()} for ${url}`,
    '',
    `Password for every demo account: the DEMO_PASSWORD you set when running the seed (${password.length} characters).`,
    '',
    '| Role | Email |',
    '| --- | --- |',
    ...Object.entries(ACCOUNTS).map(([k, a]) => `| ${k} — ${a.name} | ${a.email} |`),
    '',
    'See docs/DEMO_GUIDE.md for the walkthrough.',
  ]
  writeFileSync('demo-credentials.local.md', lines.join('\n') + '\n', { mode: 0o600 })
  console.log('\nAccount list written to demo-credentials.local.md (git-ignored). Password is not written to disk.')
}

/** Minimal one-page PDF containing a single line of text. */
function demoPdf(text) {
  const esc = text.replace(/[()\\]/g, '\\$&')
  const content = `BT /F1 14 Tf 50 750 Td (${esc}) Tj ET`
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]
  let out = '%PDF-1.4\n'
  const offsets = []
  objs.forEach((o, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n` })
  const xref = out.length
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return new Blob([out], { type: 'application/pdf' })
}

main().catch((e) => fail(e.message))
