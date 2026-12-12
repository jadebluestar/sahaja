import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

type State = {
  user: null | { id: string }
  profile: null | { onboarded: boolean }
  isAdmin: boolean
  accountType: null | 'customer' | 'provider'
  loading: boolean
}
const state: State = { user: null, profile: null, isAdmin: false, accountType: null, loading: false }
vi.mock('../auth/AuthProvider', () => ({ useAuth: () => state }))
const identity = { isLoading: false, verified: false }
vi.mock('../hooks/useIdentity', () => ({ useIdentity: () => identity }))
const { RequireAccountType, RequireAdmin, RequireAuth, RequireVerifiedProvider } = await import('../auth/guards')

function renderAt(path: string, el: React.ReactNode) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<p>login page</p>} />
        <Route path="/admin/login" element={<p>admin login page</p>} />
        <Route path="/admin" element={<p>admin console</p>} />
        <Route path="/app/onboarding" element={<p>onboarding page</p>} />
        <Route path="/app/customer" element={<p>customer console</p>} />
        <Route path="/app/provider" element={<p>provider console</p>} />
        <Route path="/app/provider/verify" element={<p>verify page</p>} />
        <Route path="/secret" element={el} />
      </Routes>
    </MemoryRouter>,
  )
}

afterEach(cleanup)
beforeEach(() => {
  Object.assign(state, { user: null, profile: null, isAdmin: false, accountType: null, loading: false })
  Object.assign(identity, { isLoading: false, verified: false })
})

describe('route guards', () => {
  it('redirects signed-out users to login', () => {
    renderAt('/secret', <RequireAuth><p>secret</p></RequireAuth>)
    expect(screen.getByText('login page')).toBeInTheDocument()
  })
  it('sends users who have not onboarded to onboarding', () => {
    Object.assign(state, { user: { id: 'u' }, profile: { onboarded: false }, accountType: 'customer' })
    renderAt('/secret', <RequireAuth><p>secret</p></RequireAuth>)
    expect(screen.getByText('onboarding page')).toBeInTheDocument()
  })
  it('sends users without an account type to onboarding', () => {
    Object.assign(state, { user: { id: 'u' }, profile: { onboarded: true }, accountType: null })
    renderAt('/secret', <RequireAuth><p>secret</p></RequireAuth>)
    expect(screen.getByText('onboarding page')).toBeInTheDocument()
  })
  it('keeps admins out of the customer/provider consoles', () => {
    Object.assign(state, { user: { id: 'u' }, profile: { onboarded: true }, isAdmin: true, accountType: null })
    renderAt('/secret', <RequireAuth><p>secret</p></RequireAuth>)
    expect(screen.getByText('admin console')).toBeInTheDocument()
  })
  it('keeps customers out of the provider console', () => {
    Object.assign(state, { user: { id: 'u' }, profile: { onboarded: true }, accountType: 'customer' })
    renderAt('/secret', <RequireAccountType type="provider"><p>provider page</p></RequireAccountType>)
    expect(screen.getByText('customer console')).toBeInTheDocument()
  })
  it('keeps providers out of the customer console', () => {
    Object.assign(state, { user: { id: 'u' }, profile: { onboarded: true }, accountType: 'provider' })
    renderAt('/secret', <RequireAccountType type="customer"><p>customer page</p></RequireAccountType>)
    expect(screen.getByText('provider console')).toBeInTheDocument()
  })
  it('sends unverified providers to identity verification', () => {
    Object.assign(state, { user: { id: 'u' }, profile: { onboarded: true }, accountType: 'provider' })
    renderAt('/secret', <RequireVerifiedProvider><p>provider tools</p></RequireVerifiedProvider>)
    expect(screen.getByText('verify page')).toBeInTheDocument()
  })
  it('lets verified providers through', () => {
    Object.assign(state, { user: { id: 'u' }, profile: { onboarded: true }, accountType: 'provider' })
    identity.verified = true
    renderAt('/secret', <RequireVerifiedProvider><p>provider tools</p></RequireVerifiedProvider>)
    expect(screen.getByText('provider tools')).toBeInTheDocument()
  })
  it('sends signed-out visitors of the admin console to the admin login', () => {
    renderAt('/secret', <RequireAdmin><p>admin area</p></RequireAdmin>)
    expect(screen.getByText('admin login page')).toBeInTheDocument()
  })
  it('blocks non-admins from admin pages (admin flag comes from the database)', () => {
    Object.assign(state, { user: { id: 'u' }, profile: { onboarded: true }, accountType: 'customer' })
    renderAt('/secret', <RequireAdmin><p>admin area</p></RequireAdmin>)
    expect(screen.queryByText('admin area')).not.toBeInTheDocument()
    expect(screen.getByText(/don't have access/)).toBeInTheDocument()
  })
  it('lets admins through', () => {
    Object.assign(state, { user: { id: 'u' }, profile: { onboarded: true }, isAdmin: true })
    renderAt('/secret', <RequireAdmin><p>admin area</p></RequireAdmin>)
    expect(screen.getByText('admin area')).toBeInTheDocument()
  })
})
