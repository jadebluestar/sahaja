import { describe, expect, it } from 'vitest'
import { applicationSchema, identitySchema, requestSchema, signUpSchema, validateFile } from '../lib/validation'
import { todayISO } from '../lib/format'

const validRequest = {
  title: 'Fix kitchen tap', category_id: '0b7a3f0e-2c4d-4f6a-9b8c-1d2e3f4a5b6c',
  description: 'The kitchen tap leaks constantly and needs a new washer.', required_skills: ['Plumbing'],
  area: 'Tilakwadi', preferred_date: todayISO(), start_time: '10:00', duration_hours: '2', budget_amount: '500', budget_type: 'fixed',
}

describe('requestSchema', () => {
  it('accepts a valid request and coerces numbers', () => {
    const r = requestSchema.parse(validRequest)
    expect(r.budget_amount).toBe(500)
    expect(r.duration_hours).toBe(2)
  })
  it('rejects past dates, tiny budgets and short descriptions', () => {
    expect(requestSchema.safeParse({ ...validRequest, preferred_date: '2020-01-01' }).success).toBe(false)
    expect(requestSchema.safeParse({ ...validRequest, budget_amount: '10' }).success).toBe(false)
    expect(requestSchema.safeParse({ ...validRequest, description: 'too short' }).success).toBe(false)
    expect(requestSchema.safeParse({ ...validRequest, duration_hours: '20' }).success).toBe(false)
  })
})

describe('applicationSchema', () => {
  it('requires availability confirmation', () => {
    const base = { introduction: 'I can help with this task', proposed_price: '400' }
    expect(applicationSchema.safeParse({ ...base, availability_confirmed: false }).success).toBe(false)
    expect(applicationSchema.safeParse({ ...base, availability_confirmed: true }).success).toBe(true)
  })
})

describe('signUpSchema', () => {
  const base = { fullName: 'Asha K', email: 'a@example.com', password: 'abcdefg1', confirmPassword: 'abcdefg1', acceptTerms: true }
  it('enforces password rules, match and terms', () => {
    expect(signUpSchema.safeParse(base).success).toBe(true)
    expect(signUpSchema.safeParse({ ...base, password: 'short1', confirmPassword: 'short1' }).success).toBe(false)
    expect(signUpSchema.safeParse({ ...base, password: 'abcdefgh', confirmPassword: 'abcdefgh' }).success).toBe(false)
    expect(signUpSchema.safeParse({ ...base, confirmPassword: 'different1' }).success).toBe(false)
    expect(signUpSchema.safeParse({ ...base, acceptTerms: false }).success).toBe(false)
  })
  it('has no role field: roles can never come from the browser', () => {
    expect(Object.keys(signUpSchema.shape)).not.toContain('role')
  })
})

describe('identitySchema', () => {
  it('never accepts Aadhaar and only the last 4 characters', () => {
    const base = { legal_name: 'Asha Kulkarni', document_type: 'pan', document_last4: '123F', consent: true }
    expect(identitySchema.safeParse(base).success).toBe(true)
    expect(identitySchema.safeParse({ ...base, document_type: 'aadhaar' }).success).toBe(false)
    expect(identitySchema.safeParse({ ...base, document_last4: '1234567890' }).success).toBe(false)
    expect(identitySchema.safeParse({ ...base, consent: false }).success).toBe(false)
  })
})

describe('validateFile', () => {
  it('checks type and size', () => {
    expect(validateFile(new File(['x'], 'a.pdf', { type: 'application/pdf' }), 'document')).toBeNull()
    expect(validateFile(new File(['x'], 'a.exe', { type: 'application/x-msdownload' }), 'document')).not.toBeNull()
    expect(validateFile(new File(['x'], 'a.pdf', { type: 'application/pdf' }), 'image')).not.toBeNull()
    const big = new File([new Uint8Array(6 * 1024 * 1024)], 'big.png', { type: 'image/png' })
    expect(validateFile(big, 'image')).toMatch(/too large/)
  })
})
