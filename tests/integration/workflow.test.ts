/**
 * Integration tests against a real Supabase stack (local CLI by default).
 * Run: npm run db:start && npm run test:integration
 */
import { beforeAll, describe, expect, it } from 'vitest'
import {
  anon, categoryId, createOpenRequest, createUser, makeAdmin, service, setupProvider, tomorrow, type TestUser,
} from './helpers'

let customer: TestUser
let provider: TestUser
let provider2: TestUser
let stranger: TestUser
let admin: TestUser

beforeAll(async () => {
  ;[customer, provider, provider2, stranger, admin] = await Promise.all([
    createUser('customer'), createUser('provider'), createUser('provider2'), createUser('stranger'), createUser('admin'),
  ])
  await makeAdmin(admin.id)
  await setupProvider(provider)
  await setupProvider(provider2, 'Camp')
})

describe('public access', () => {
  it('anonymous visitors can read categories and localities but not profiles', async () => {
    const c = anon()
    const cats = await c.from('service_categories').select('slug')
    expect(cats.error).toBeNull()
    expect(cats.data!.length).toBeGreaterThan(25)
    const locs = await c.from('localities').select('name')
    expect(locs.data!.length).toBeGreaterThan(10)
    const profiles = await c.from('profiles').select('id')
    expect(profiles.error).not.toBeNull()
    const reqs = await c.from('service_requests').select('id')
    expect(reqs.error).not.toBeNull()
  })
})

describe('profiles and role escalation', () => {
  it('creates a profile on signup and ignores a role in user metadata', async () => {
    const { data } = await customer.client.from('profiles').select('*').eq('id', customer.id).single()
    expect(data!.full_name).toBe('Test customer')
    const roles = await customer.client.from('user_roles').select('*')
    expect(roles.data).toEqual([])
    expect((await customer.client.rpc('is_admin')).data).toBe(false)
  })

  it('a user cannot grant themselves admin', async () => {
    const { error } = await customer.client.from('user_roles').insert({ user_id: customer.id, role: 'admin' })
    expect(error).not.toBeNull()
  })

  it('a user cannot change protected profile fields or other profiles', async () => {
    const r1 = await customer.client.from('profiles').update({ account_status: 'active', is_demo: true }).eq('id', customer.id)
    expect(r1.error).not.toBeNull()
    await stranger.client.from('profiles').update({ full_name: 'Hacked' }).eq('id', customer.id)
    const { data } = await service().from('profiles').select('full_name').eq('id', customer.id).single()
    expect(data!.full_name).toBe('Test customer')
  })

  it('non-admins cannot call admin functions or read the audit log', async () => {
    expect((await customer.client.rpc('admin_overview')).error).not.toBeNull()
    expect((await customer.client.rpc('admin_list_users', {})).error).not.toBeNull()
    expect((await customer.client.rpc('admin_set_account_status', { p_user: stranger.id, p_status: 'suspended', p_reason: 'testing' })).error).not.toBeNull()
    const audit = await customer.client.from('audit_events').select('id')
    expect(audit.data).toEqual([])
  })

  it('non-admins cannot modify categories', async () => {
    const { error } = await customer.client.from('service_categories').insert({ slug: 'hack', name: 'Hack' })
    expect(error).not.toBeNull()
  })
})

describe('request -> application -> booking -> review', () => {
  let requestId: string
  let appId: string
  let app2Id: string
  let bookingId: string

  it('customer publishes a request that providers can see', async () => {
    const req = await createOpenRequest(customer)
    requestId = req.id
    expect(req.status).toBe('open')
    expect(req.published_at).not.toBeNull()
    const seen = await provider.client.from('service_requests').select('id').eq('id', requestId)
    expect(seen.data!.length).toBe(1)
  })

  it('customer cannot set a privileged status directly', async () => {
    const { error } = await customer.client.from('service_requests').update({ status: 'assigned' }).eq('id', requestId)
    expect(error).not.toBeNull()
    const ok = await customer.client.from('service_requests').update({ budget_amount: 600 }).eq('id', requestId).select('budget_amount')
    expect(ok.data![0].budget_amount).toBe(600)
  })

  it('cannot apply to own request; needs a provider profile; cannot apply twice', async () => {
    const own = await customer.client.rpc('apply_to_request', {
      p_request: requestId, p_introduction: 'I can do this myself', p_experience: '', p_proposed_price: 500, p_availability_confirmed: true,
    })
    expect(own.error).not.toBeNull()
    const noProfile = await stranger.client.rpc('apply_to_request', {
      p_request: requestId, p_introduction: 'Hello I would like to help', p_experience: '', p_proposed_price: 500, p_availability_confirmed: true,
    })
    expect(noProfile.error?.message).toMatch(/provider profile/)

    const a = await provider.client.rpc('apply_to_request', {
      p_request: requestId, p_introduction: 'Maths graduate, happy to help', p_experience: '3 years tutoring', p_proposed_price: 550, p_availability_confirmed: true,
    })
    expect(a.error).toBeNull()
    appId = a.data
    const dup = await provider.client.rpc('apply_to_request', {
      p_request: requestId, p_introduction: 'Applying again please', p_experience: '', p_proposed_price: 500, p_availability_confirmed: true,
    })
    expect(dup.error?.message).toMatch(/already applied/)

    const b = await provider2.client.rpc('apply_to_request', {
      p_request: requestId, p_introduction: 'Engineering student, can help', p_experience: '', p_proposed_price: 450, p_availability_confirmed: true,
    })
    expect(b.error).toBeNull()
    app2Id = b.data
  })

  it('applications are private to the applicant and the request owner', async () => {
    const own = await provider.client.from('applications').select('id').eq('request_id', requestId)
    expect(own.data!.map((r) => r.id)).toEqual([appId])
    const all = await customer.client.from('applications').select('id').eq('request_id', requestId)
    expect(all.data!.length).toBe(2)
    const none = await stranger.client.from('applications').select('id').eq('request_id', requestId)
    expect(none.data).toEqual([])
    const notif = await customer.client.from('notifications').select('type').eq('type', 'application_received')
    expect(notif.data!.length).toBe(2)
  })

  it('only the request owner can select, and only once', async () => {
    const byProvider = await provider.client.rpc('select_application', { p_application: appId })
    expect(byProvider.error).not.toBeNull()
    const sel = await customer.client.rpc('select_application', { p_application: appId })
    expect(sel.error).toBeNull()
    bookingId = sel.data
    const again = await customer.client.rpc('select_application', { p_application: app2Id })
    expect(again.error?.message).toMatch(/already been selected/)

    const { data: b } = await customer.client.from('bookings').select('*').eq('id', bookingId).single()
    expect(b!.agreed_price).toBe(550)
    expect(b!.status).toBe('confirmed')
    const { data: a2 } = await provider2.client.from('applications').select('status').eq('id', app2Id).single()
    expect(a2!.status).toBe('rejected')
    const strangerView = await stranger.client.from('bookings').select('id').eq('id', bookingId)
    expect(strangerView.data).toEqual([])
    const p2View = await provider2.client.from('bookings').select('id').eq('id', bookingId)
    expect(p2View.data).toEqual([])
  })

  it('assigned requests can no longer be edited or withdrawn from', async () => {
    const edit = await customer.client.from('service_requests').update({ title: 'Changed title here' }).eq('id', requestId).select()
    expect(edit.data ?? []).toEqual([])
    const w = await provider.client.rpc('withdraw_application', { p_application: appId })
    expect(w.error).not.toBeNull()
  })

  it('start requires provider confirmation and a valid one-time code', async () => {
    const early = await provider.client.rpc('start_booking', { p_booking: bookingId, p_code: '000000' })
    expect(early.error?.message).toMatch(/Confirm the booking/)
    expect((await customer.client.rpc('confirm_booking', { p_booking: bookingId })).error).not.toBeNull()
    expect((await provider.client.rpc('confirm_booking', { p_booking: bookingId })).error).toBeNull()

    const noCode = await provider.client.rpc('start_booking', { p_booking: bookingId, p_code: '123456' })
    expect(noCode.data.ok).toBe(false)

    expect((await provider.client.rpc('issue_start_code', { p_booking: bookingId })).error).not.toBeNull()
    const issued = await customer.client.rpc('issue_start_code', { p_booking: bookingId })
    expect(issued.error).toBeNull()
    const code: string = issued.data.code
    expect(code).toMatch(/^\d{6}$/)

    const wrong = code === '111111' ? '222222' : '111111'
    const bad = await provider.client.rpc('start_booking', { p_booking: bookingId, p_code: wrong })
    expect(bad.data.ok).toBe(false)
    expect(bad.data.attempts_left).toBe(4)

    // codes table is never readable by clients
    const codes = await customer.client.from('booking_codes').select('*')
    expect(codes.error).not.toBeNull()

    expect((await customer.client.rpc('start_booking', { p_booking: bookingId, p_code: code })).error).not.toBeNull()
    const good = await provider.client.rpc('start_booking', { p_booking: bookingId, p_code: code })
    expect(good.data.ok).toBe(true)
    const reuse = await provider.client.rpc('start_booking', { p_booking: bookingId, p_code: code })
    expect(reuse.error).not.toBeNull()

    const { data: r } = await customer.client.from('service_requests').select('status').eq('id', requestId).single()
    expect(r!.status).toBe('in_progress')
  })

  it('cannot review or cancel before completion; completion is two-sided', async () => {
    expect((await customer.client.rpc('submit_review', { p_booking: bookingId, p_rating: 5, p_comment: '' })).error).not.toBeNull()
    expect((await customer.client.rpc('cancel_booking', { p_booking: bookingId, p_reason: 'changed mind' })).error).not.toBeNull()
    expect((await customer.client.rpc('confirm_completion', { p_booking: bookingId })).error).not.toBeNull()
    expect((await customer.client.rpc('request_completion', { p_booking: bookingId })).error).not.toBeNull()
    expect((await provider.client.rpc('request_completion', { p_booking: bookingId })).error).toBeNull()
    expect((await provider.client.rpc('confirm_completion', { p_booking: bookingId })).error).not.toBeNull()
    expect((await customer.client.rpc('confirm_completion', { p_booking: bookingId })).error).toBeNull()
    const { data } = await customer.client.from('bookings').select('status').eq('id', bookingId).single()
    expect(data!.status).toBe('completed')
  })

  it('only booking parties can review, once each', async () => {
    expect((await stranger.client.rpc('submit_review', { p_booking: bookingId, p_rating: 1, p_comment: 'fake' })).error).not.toBeNull()
    expect((await provider2.client.rpc('submit_review', { p_booking: bookingId, p_rating: 1, p_comment: 'fake' })).error).not.toBeNull()
    expect((await customer.client.rpc('submit_review', { p_booking: bookingId, p_rating: 5, p_comment: 'Very patient tutor.' })).error).toBeNull()
    expect((await customer.client.rpc('submit_review', { p_booking: bookingId, p_rating: 1, p_comment: 'again' })).error).not.toBeNull()
    expect((await provider.client.rpc('submit_review', { p_booking: bookingId, p_rating: 4, p_comment: 'Clear instructions.' })).error).toBeNull()
    const direct = await stranger.client.from('reviews').insert({
      booking_id: bookingId, reviewer_id: stranger.id, reviewee_id: provider.id, reviewer_role: 'customer', rating: 1,
    })
    expect(direct.error).not.toBeNull()

    const trust = await stranger.client.rpc('get_trust_summary', { p_user: provider.id })
    expect(trust.data.completed_as_provider).toBe(1)
    expect(trust.data.rating_as_provider.average).toBe(5)
    expect(trust.data.email_verified).toBe(true)
    expect(trust.data.phone_verified).toBe(false)
  })
})

describe('cancellation and withdrawal', () => {
  it('provider can withdraw a pending application; customer can cancel an open request', async () => {
    const req = await createOpenRequest(customer)
    const a = await provider.client.rpc('apply_to_request', {
      p_request: req.id, p_introduction: 'Available that evening', p_experience: '', p_proposed_price: 500, p_availability_confirmed: true,
    })
    expect((await provider.client.rpc('withdraw_application', { p_application: a.data })).error).toBeNull()
    expect((await stranger.client.rpc('cancel_request', { p_request: req.id, p_reason: 'x' })).error).not.toBeNull()
    expect((await customer.client.rpc('cancel_request', { p_request: req.id, p_reason: 'No longer needed' })).error).toBeNull()
    const { data } = await customer.client.from('service_requests').select('status').eq('id', req.id).single()
    expect(data!.status).toBe('cancelled')
    const late = await provider2.client.rpc('apply_to_request', {
      p_request: req.id, p_introduction: 'Can I still help?', p_experience: '', p_proposed_price: 500, p_availability_confirmed: true,
    })
    expect(late.error).not.toBeNull()
  })

  it('provider cancelling a booking re-opens the request and restores other applicants', async () => {
    const req = await createOpenRequest(customer)
    const a1 = await provider.client.rpc('apply_to_request', {
      p_request: req.id, p_introduction: 'Available that evening', p_experience: '', p_proposed_price: 500, p_availability_confirmed: true,
    })
    const a2 = await provider2.client.rpc('apply_to_request', {
      p_request: req.id, p_introduction: 'Also available then', p_experience: '', p_proposed_price: 480, p_availability_confirmed: true,
    })
    const b = await customer.client.rpc('select_application', { p_application: a1.data })
    expect((await provider.client.rpc('cancel_booking', { p_booking: b.data, p_reason: 'Fell ill' })).error).toBeNull()
    const { data: r } = await customer.client.from('service_requests').select('status').eq('id', req.id).single()
    expect(r!.status).toBe('open')
    const { data: app2 } = await provider2.client.from('applications').select('status').eq('id', a2.data).single()
    expect(app2!.status).toBe('pending')
    const b2 = await customer.client.rpc('select_application', { p_application: a2.data })
    expect(b2.error).toBeNull()
  })
})

describe('credentials, verification and admin', () => {
  it('regulated categories require an approved credential; files stay private', async () => {
    const elec = await categoryId('electrician')
    const req = await createOpenRequest(customer, 'electrician', {
      title: 'Fix a faulty switchboard', description: 'Switchboard in the kitchen sparks when used. Needs inspection.',
    })
    const denied = await provider.client.rpc('apply_to_request', {
      p_request: req.id, p_introduction: 'I can fix switchboards', p_experience: '', p_proposed_price: 800, p_availability_confirmed: true,
    })
    expect(denied.error?.message).toMatch(/approved credential/)

    const path = `${provider.id}/iti-certificate.pdf`
    const up = await provider.client.storage.from('credentials')
      .upload(path, new Blob(['%PDF-1.4 test'], { type: 'application/pdf' }), { contentType: 'application/pdf' })
    expect(up.error).toBeNull()

    // cannot upload into someone else's folder
    const foreign = await stranger.client.storage.from('credentials')
      .upload(`${provider.id}/evil.pdf`, new Blob(['x'], { type: 'application/pdf' }), { contentType: 'application/pdf' })
    expect(foreign.error).not.toBeNull()

    // cannot self-approve on insert
    const selfApprove = await provider.client.from('credentials').insert({
      provider_id: provider.id, category_id: elec, title: 'ITI Electrician', credential_type: 'trade_credential', file_path: path, status: 'approved',
    })
    expect(selfApprove.error).not.toBeNull()

    const ins = await provider.client.from('credentials').insert({
      provider_id: provider.id, category_id: elec, title: 'ITI Electrician', credential_type: 'trade_credential', file_path: path,
    }).select('id, status').single()
    expect(ins.error).toBeNull()
    expect(ins.data!.status).toBe('pending')

    // other users see only the summary, never the file
    expect((await stranger.client.from('credentials').select('id').eq('id', ins.data!.id)).data).toEqual([])
    const summary = await stranger.client.from('credential_summaries').select('*').eq('id', ins.data!.id).single()
    expect(summary.data!.status).toBe('pending')
    expect(summary.data).not.toHaveProperty('file_path')
    expect((await stranger.client.storage.from('credentials').download(path)).error).not.toBeNull()
    expect((await stranger.client.storage.from('credentials').createSignedUrl(path, 60)).error).not.toBeNull()

    // the provider cannot approve; an admin can
    expect((await provider.client.rpc('admin_review_credential', { p_credential: ins.data!.id, p_decision: 'approved', p_reason: '' })).error).not.toBeNull()
    expect((await admin.client.storage.from('credentials').createSignedUrl(path, 60)).error).toBeNull()
    expect((await admin.client.rpc('admin_review_credential', { p_credential: ins.data!.id, p_decision: 'rejected', p_reason: '' })).error?.message).toMatch(/reason/)
    expect((await admin.client.rpc('admin_review_credential', { p_credential: ins.data!.id, p_decision: 'approved', p_reason: '' })).error).toBeNull()

    const ok = await provider.client.rpc('apply_to_request', {
      p_request: req.id, p_introduction: 'I can fix switchboards', p_experience: 'ITI certified', p_proposed_price: 800, p_availability_confirmed: true,
    })
    expect(ok.error).toBeNull()

    const audit = await admin.client.from('audit_events').select('action').eq('entity_id', ins.data!.id)
    expect(audit.data!.map((a) => a.action)).toContain('credential.approved')
  })

  it('manual identity checks are reviewed by admins and labelled as manual review', async () => {
    const path = `${provider2.id}/id-doc.png`
    await provider2.client.storage.from('identity-documents').upload(path, new Blob(['png'], { type: 'image/png' }), { contentType: 'image/png' })
    const bad = await provider2.client.rpc('submit_identity_check', {
      p_legal_name: 'Test Provider Two', p_document_type: 'aadhaar', p_document_last4: '1234', p_document_path: path,
    })
    expect(bad.error).not.toBeNull()
    const sub = await provider2.client.rpc('submit_identity_check', {
      p_legal_name: 'Test Provider Two', p_document_type: 'pan', p_document_last4: '123f', p_document_path: path,
    })
    expect(sub.error).toBeNull()
    const direct = await provider2.client.from('verification_checks').insert({ user_id: provider2.id, method: 'third_party', provider: 'x', status: 'approved' })
    expect(direct.error).not.toBeNull()

    const res = await admin.client.rpc('admin_review_identity', { p_check: sub.data, p_decision: 'approved', p_reason: '' })
    expect(res.error).toBeNull()
    expect(res.data.document_path).toBe(path)
    expect((await admin.client.storage.from('identity-documents').remove([path])).error).toBeNull()
    const trust = await customer.client.rpc('get_trust_summary', { p_user: provider2.id })
    expect(trust.data.identity).toMatchObject({ status: 'approved', method: 'manual_review' })
  })

  it('suspended users cannot create requests or apply; admins see overview', async () => {
    const victim = await createUser('suspend')
    expect((await admin.client.rpc('admin_set_account_status', { p_user: victim.id, p_status: 'suspended', p_reason: 'Repeated no-shows' })).error).toBeNull()
    const ins = await victim.client.from('service_requests').insert({
      customer_id: victim.id, category_id: await categoryId('cleaning'), title: 'Clean my kitchen', description: 'Kitchen deep clean needed this weekend please.',
      area: 'Camp', preferred_date: tomorrow(), start_time: '10:00', duration_hours: 2, budget_amount: 400, status: 'open',
    })
    expect(ins.error).not.toBeNull()
    const overview = await admin.client.rpc('admin_overview')
    expect(overview.error).toBeNull()
    expect(overview.data.users_suspended).toBeGreaterThanOrEqual(1)
    const users = await admin.client.rpc('admin_list_users', { p_search: victim.email })
    expect(users.data![0].account_status).toBe('suspended')
  })

  it('reports are visible to the reporter and admins only', async () => {
    const r = await customer.client.from('reports').insert({
      reporter_id: customer.id, reported_user_id: stranger.id, reason: 'harassment', details: 'Sent inappropriate messages.',
    }).select('id').single()
    expect(r.error).toBeNull()
    expect((await stranger.client.from('reports').select('id').eq('id', r.data!.id)).data).toEqual([])
    expect((await admin.client.rpc('admin_update_report', { p_report: r.data!.id, p_status: 'resolved', p_notes: 'Warned user' })).error).toBeNull()
    const selfReport = await customer.client.from('reports').insert({ reporter_id: customer.id, reported_user_id: customer.id, reason: 'other', details: 'Reporting myself here.' })
    expect(selfReport.error).not.toBeNull()
  })

  it('provider search is transparent and excludes the caller', async () => {
    const res = await customer.client.rpc('search_providers', { p_area: 'Tilakwadi' })
    expect(res.error).toBeNull()
    const ids = res.data!.map((r: { user_id: string }) => r.user_id)
    expect(ids).toContain(provider.id)
    const self = await provider.client.rpc('search_providers', {})
    expect(self.data!.map((r: { user_id: string }) => r.user_id)).not.toContain(provider.id)
  })
})
