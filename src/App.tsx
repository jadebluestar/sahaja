import { lazy, Suspense, type ComponentType } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider, useAuth } from './auth/AuthProvider'
import { RedirectIfAuthed, RequireAccountType, RequireAdmin, RequireAuth, RequireVerifiedProvider } from './auth/guards'
import { ToastProvider } from './components/ui/Toast'
import { FullPageSpinner } from './components/ui/Spinner'
import { PublicLayout } from './components/layout/PublicLayout'
import { AppLayout } from './components/layout/AppLayout'
import { AdminLayout } from './components/layout/AdminLayout'
import { InstallPrompt, OfflineBanner } from './components/Pwa'
import { ScrollToTop } from './components/ScrollToTop'
import { ErrorBoundary } from './components/ErrorBoundary'
import { isConfigured } from './lib/env'
import { NotConfigured } from './pages/public/NotConfigured'

function page<T>(loader: () => Promise<T>, name: keyof T) {
  return lazy(async () => ({ default: (await loader())[name] as unknown as ComponentType }))
}

// Public
const Landing = page(() => import('./pages/public/Landing'), 'Landing')
const About = page(() => import('./pages/public/About'), 'About')
const Services = page(() => import('./pages/public/Services'), 'Services')
const Privacy = page(() => import('./pages/public/Legal'), 'Privacy')
const Terms = page(() => import('./pages/public/Legal'), 'Terms')
const HowItWorks = page(() => import('./pages/public/InfoPages'), 'HowItWorks')
const TrustSafety = page(() => import('./pages/public/InfoPages'), 'TrustSafety')
const Contact = page(() => import('./pages/public/InfoPages'), 'Contact')
const NotFound = page(() => import('./pages/public/NotFound'), 'NotFound')
// Auth
const Login = page(() => import('./pages/auth/Login'), 'Login')
const Register = page(() => import('./pages/auth/Register'), 'Register')
const ForgotPassword = page(() => import('./pages/auth/ForgotPassword'), 'ForgotPassword')
const ResetPassword = page(() => import('./pages/auth/ResetPassword'), 'ResetPassword')
const AuthCallback = page(() => import('./pages/auth/AuthCallback'), 'AuthCallback')
const VerifyEmail = page(() => import('./pages/auth/VerifyEmail'), 'VerifyEmail')
const AdminLogin = page(() => import('./pages/auth/AdminLogin'), 'AdminLogin')
// Shared app
const Onboarding = page(() => import('./pages/app/Onboarding'), 'Onboarding')
const Notifications = page(() => import('./pages/app/Notifications'), 'Notifications')
const Settings = page(() => import('./pages/app/Settings'), 'Settings')
const Reviews = page(() => import('./pages/app/Reviews'), 'Reviews')
const BookingDetail = page(() => import('./pages/app/BookingDetail'), 'BookingDetail')
const ProviderPublicProfile = page(() => import('./pages/app/ProviderPublicProfile'), 'ProviderPublicProfile')
// Customer
const CustomerDashboard = page(() => import('./pages/customer/CustomerDashboard'), 'CustomerDashboard')
const RequestForm = page(() => import('./pages/customer/RequestForm'), 'RequestForm')
const MyRequests = page(() => import('./pages/customer/MyRequests'), 'MyRequests')
const CustomerRequestDetail = page(() => import('./pages/customer/CustomerRequestDetail'), 'CustomerRequestDetail')
const ApplicantComparison = page(() => import('./pages/customer/ApplicantComparison'), 'ApplicantComparison')
const FindProviders = page(() => import('./pages/customer/FindProviders'), 'FindProviders')
const CustomerBookings = page(() => import('./pages/customer/CustomerBookings'), 'CustomerBookings')
// Provider
const ProviderDashboard = page(() => import('./pages/provider/ProviderDashboard'), 'ProviderDashboard')
const ProviderProfileEditor = page(() => import('./pages/provider/ProviderProfileEditor'), 'ProviderProfileEditor')
const ProviderServices = page(() => import('./pages/provider/ProviderServices'), 'ProviderServices')
const Credentials = page(() => import('./pages/provider/Credentials'), 'Credentials')
const NearbyRequests = page(() => import('./pages/provider/NearbyRequests'), 'NearbyRequests')
const ProviderRequestDetail = page(() => import('./pages/provider/ProviderRequestDetail'), 'ProviderRequestDetail')
const MyApplications = page(() => import('./pages/provider/MyApplications'), 'MyApplications')
const ProviderBookings = page(() => import('./pages/provider/ProviderBookings'), 'ProviderBookings')
const WorkHistory = page(() => import('./pages/provider/WorkHistory'), 'WorkHistory')
const IdentityVerification = page(() => import('./pages/provider/IdentityVerification'), 'IdentityVerification')
// Admin
const AdminDashboard = page(() => import('./pages/admin/AdminDashboard'), 'AdminDashboard')
const VerificationQueue = page(() => import('./pages/admin/VerificationQueue'), 'VerificationQueue')
const CredentialReview = page(() => import('./pages/admin/CredentialReview'), 'CredentialReview')
const UserManagement = page(() => import('./pages/admin/UserManagement'), 'UserManagement')
const ReportsModeration = page(() => import('./pages/admin/ReportsModeration'), 'ReportsModeration')
const BookingOverview = page(() => import('./pages/admin/BookingOverview'), 'BookingOverview')
const RequestOverview = page(() => import('./pages/admin/RequestOverview'), 'RequestOverview')
const CategoryManagement = page(() => import('./pages/admin/CategoryManagement'), 'CategoryManagement')
const AuditLog = page(() => import('./pages/admin/AuditLog'), 'AuditLog')

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: true, staleTime: 15_000 },
  },
})

function ConsoleHome() {
  const { accountType, isAdmin } = useAuth()
  if (isAdmin && !accountType) return <Navigate to="/admin" replace />
  return <Navigate to={accountType ? `/app/${accountType}` : '/app/onboarding'} replace />
}

export function App() {
  if (!isConfigured) return <NotConfigured />
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <ScrollToTop />
            <OfflineBanner />
            <ErrorBoundary>
            <Suspense fallback={<FullPageSpinner />}>
              <Routes>
                <Route element={<PublicLayout />}>
                  <Route index element={<Landing />} />
                  <Route path="about" element={<About />} />
                  <Route path="services" element={<Services />} />
                  <Route path="how-it-works" element={<HowItWorks />} />
                  <Route path="trust-safety" element={<TrustSafety />} />
                  <Route path="contact" element={<Contact />} />
                  <Route path="privacy" element={<Privacy />} />
                  <Route path="terms" element={<Terms />} />
                  <Route path="login" element={<RedirectIfAuthed><Login /></RedirectIfAuthed>} />
                  <Route path="register" element={<RedirectIfAuthed><Register /></RedirectIfAuthed>} />
                  <Route path="forgot-password" element={<ForgotPassword />} />
                  <Route path="reset-password" element={<ResetPassword />} />
                  <Route path="verify-email" element={<VerifyEmail />} />
                  <Route path="auth/callback" element={<AuthCallback />} />
                </Route>

                <Route path="app/onboarding" element={<RequireAuth allowUnonboarded><Onboarding /></RequireAuth>} />
                <Route path="app" element={<RequireAuth><AppLayout /></RequireAuth>}>
                  <Route index element={<ConsoleHome />} />
                  {/* Customer console */}
                  <Route path="customer" element={<RequireAccountType type="customer"><Outlet /></RequireAccountType>}>
                    <Route index element={<CustomerDashboard />} />
                    <Route path="requests" element={<MyRequests />} />
                    <Route path="requests/new" element={<RequestForm />} />
                    <Route path="requests/:id" element={<CustomerRequestDetail />} />
                    <Route path="requests/:id/edit" element={<RequestForm />} />
                    <Route path="requests/:id/applicants" element={<ApplicantComparison />} />
                    <Route path="providers" element={<FindProviders />} />
                    <Route path="bookings" element={<CustomerBookings />} />
                  </Route>
                  {/* Provider console: identity + face verification comes first */}
                  <Route path="provider" element={<RequireAccountType type="provider"><Outlet /></RequireAccountType>}>
                    <Route path="verify" element={<IdentityVerification />} />
                    <Route element={<RequireVerifiedProvider><Outlet /></RequireVerifiedProvider>}>
                      <Route index element={<ProviderDashboard />} />
                      <Route path="profile" element={<ProviderProfileEditor />} />
                      <Route path="services" element={<ProviderServices />} />
                      <Route path="credentials" element={<Credentials />} />
                      <Route path="requests" element={<NearbyRequests />} />
                      <Route path="requests/:id" element={<ProviderRequestDetail />} />
                      <Route path="applications" element={<MyApplications />} />
                      <Route path="bookings" element={<ProviderBookings />} />
                      <Route path="history" element={<WorkHistory />} />
                    </Route>
                  </Route>
                  <Route path="bookings/:id" element={<BookingDetail />} />
                  <Route path="providers/:id" element={<ProviderPublicProfile />} />
                  <Route path="notifications" element={<Notifications />} />
                  <Route path="reviews" element={<Reviews />} />
                  <Route path="settings" element={<Settings />} />
                  <Route path="*" element={<NotFound />} />
                </Route>

                {/* Admin console: separate login and shell */}
                <Route path="admin/login" element={<AdminLogin />} />
                <Route path="admin" element={<RequireAdmin><AdminLayout /></RequireAdmin>}>
                  <Route index element={<AdminDashboard />} />
                  <Route path="verifications" element={<VerificationQueue />} />
                  <Route path="credentials" element={<CredentialReview />} />
                  <Route path="users" element={<UserManagement />} />
                  <Route path="reports" element={<ReportsModeration />} />
                  <Route path="bookings" element={<BookingOverview />} />
                  <Route path="requests" element={<RequestOverview />} />
                  <Route path="categories" element={<CategoryManagement />} />
                  <Route path="audit" element={<AuditLog />} />
                </Route>

                <Route element={<PublicLayout />}>
                  <Route path="*" element={<NotFound />} />
                </Route>
              </Routes>
            </Suspense>
            </ErrorBoundary>
            <InstallPrompt />
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  )
}
