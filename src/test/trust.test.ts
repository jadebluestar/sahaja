import { describe, expect, it } from 'vitest'
import { trustIndicators } from '../components/domain/TrustBadges'
import type { TrustSummary } from '../lib/types'

const empty: TrustSummary = {
  email_verified: true, phone_verified: false, identity: null, credentials_approved: 0, credentials_pending: 1,
  completed_as_provider: 0, completed_as_customer: 0, repeat_customers: 0,
  rating_as_provider: { average: null, count: 0 }, rating_as_customer: { average: null, count: 0 },
}

describe('trust indicators', () => {
  it('shows each check separately and never claims "fully verified"', () => {
    const list = trustIndicators(empty, true)
    expect(list.map((i) => i.key)).toEqual(['email', 'phone', 'identity', 'credentials', 'history'])
    expect(list.find((i) => i.key === 'email')!.achieved).toBe(true)
    expect(list.find((i) => i.key === 'phone')!.achieved).toBe(false)
    expect(list.find((i) => i.key === 'credentials')!.pending).toMatch(/awaiting review/)
    for (const i of list) expect(`${i.label} ${i.meaning}`.toLowerCase()).not.toContain('fully verified')
  })
  it('labels manual identity review as manual and not as a background check', () => {
    const t = { ...empty, identity: { status: 'approved' as const, method: 'manual_review' as const, reviewed_at: null } }
    const id = trustIndicators(t, true).find((i) => i.key === 'identity')!
    expect(id.achieved).toBe(true)
    expect(id.label).toContain('manual review')
    expect(id.meaning).toContain('not a criminal background check')
  })
  it('a pending identity check is not shown as achieved', () => {
    const t = { ...empty, identity: { status: 'pending' as const, method: 'manual_review' as const, reviewed_at: null } }
    const id = trustIndicators(t, true).find((i) => i.key === 'identity')!
    expect(id.achieved).toBe(false)
    expect(id.pending).toBeDefined()
  })
})
