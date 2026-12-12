import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { CalendarCheck, ClipboardList, FileBadge, Flag, LayoutGrid, LogOut, ScrollText, ShieldCheck, Tags, UserCheck, Users } from 'lucide-react'
import { useAuth } from '../../auth/AuthProvider'
import { LanguageSwitcher } from '../LanguageSwitcher'

/** The admin console is a separate application shell: own login, own header, no link into the customer/provider consoles. */
export function AdminLayout() {
  const { t } = useTranslation()
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const items = [
    { to: '/admin', label: t('admin.overview'), icon: LayoutGrid, end: true },
    { to: '/admin/verifications', label: t('admin.identityChecks'), icon: UserCheck },
    { to: '/admin/credentials', label: t('admin.credentials'), icon: FileBadge },
    { to: '/admin/users', label: t('admin.users'), icon: Users },
    { to: '/admin/reports', label: t('admin.reports'), icon: Flag },
    { to: '/admin/bookings', label: t('admin.bookings'), icon: CalendarCheck },
    { to: '/admin/requests', label: t('admin.requests'), icon: ClipboardList },
    { to: '/admin/categories', label: t('admin.categories'), icon: Tags },
    { to: '/admin/audit', label: t('admin.audit'), icon: ScrollText },
  ]
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 bg-slate-900 text-white">
        <div className="container-page flex h-14 items-center justify-between gap-3">
          <NavLink to="/admin" className="flex items-center gap-2 font-bold">
            <ShieldCheck className="size-5 text-teal-300" aria-hidden />
            <span>Sahaja</span>
            <span className="rounded bg-white/10 px-2 py-0.5 text-xs font-semibold">{t('console.admin')}</span>
          </NavLink>
          <div className="flex items-center gap-3">
            <LanguageSwitcher dark className="hidden sm:inline-flex" />
            <span className="hidden text-sm text-white/70 md:inline">{user?.email}</span>
            <button
              onClick={async () => { await signOut(); navigate('/admin/login') }}
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-semibold text-white/90 hover:bg-white/10"
            >
              <LogOut className="size-4" aria-hidden /> {t('common.signOut')}
            </button>
          </div>
        </div>
        <nav className="container-page flex gap-1 overflow-x-auto pb-2" aria-label="Admin">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `inline-flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-semibold ${isActive ? 'bg-white text-slate-900' : 'text-white/75 hover:bg-white/10 hover:text-white'}`
              }
            >
              <Icon className="size-4" aria-hidden /> {label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="container-page py-6 md:py-8">
        <Outlet />
      </main>
    </div>
  )
}
