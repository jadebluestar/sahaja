import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Bell, BriefcaseBusiness, CalendarCheck, ClipboardList, FileBadge, History, Home, LogOut, Menu, Plus, ScanFace, Search,
  Settings, Star, UserRound, Wrench, X, type LucideIcon,
} from 'lucide-react'
import { Logo } from '../Logo'
import { Avatar } from '../ui/Avatar'
import { useSessionUser } from '../../auth/AuthProvider'
import { useNotificationsRealtime, useUnreadCount } from '../../hooks/useNotifications'
import { LinkButton } from '../ui/Button'
import { Alert } from '../ui/Alert'
import { LanguageSwitcher } from '../LanguageSwitcher'
import type { Mode } from '../../lib/types'

type NavItem = { to: string; label: string; icon: LucideIcon; end?: boolean }

/** Each account type gets its own console: navigation, accent colour and label. */
const THEME: Record<Mode, { badge: string; active: string; bottomActive: string; band: string }> = {
  customer: {
    badge: 'border-blush-200 bg-blush-50 text-rose-800',
    active: 'bg-blush-50 text-rose-800',
    bottomActive: 'text-rose-700',
    band: 'bg-rose-600',
  },
  provider: {
    badge: 'border-teal-200 bg-teal-50 text-teal-800',
    active: 'bg-teal-50 text-teal-800',
    bottomActive: 'text-teal-700',
    band: 'bg-teal-700',
  },
}

function useNav(mode: Mode) {
  const { t } = useTranslation()
  const main: NavItem[] = mode === 'customer'
    ? [
        { to: '/app/customer', label: t('nav.home'), icon: Home, end: true },
        { to: '/app/customer/providers', label: t('nav.findProviders'), icon: Search },
        { to: '/app/customer/requests', label: t('nav.myRequests'), icon: ClipboardList },
        { to: '/app/customer/bookings', label: t('nav.bookings'), icon: CalendarCheck },
      ]
    : [
        { to: '/app/provider', label: t('nav.home'), icon: Home, end: true },
        { to: '/app/provider/requests', label: t('nav.findWork'), icon: Search },
        { to: '/app/provider/applications', label: t('nav.applications'), icon: ClipboardList },
        { to: '/app/provider/bookings', label: t('nav.bookings'), icon: CalendarCheck },
      ]
  const profile: NavItem[] = mode === 'provider'
    ? [
        { to: '/app/provider/profile', label: t('nav.providerProfile'), icon: UserRound },
        { to: '/app/provider/services', label: t('nav.skills'), icon: Wrench },
        { to: '/app/provider/verify', label: t('nav.verification'), icon: ScanFace },
        { to: '/app/provider/credentials', label: t('nav.credentials'), icon: FileBadge },
        { to: '/app/provider/history', label: t('nav.workHistory'), icon: History },
      ]
    : []
  const account: NavItem[] = [
    { to: '/app/reviews', label: t('common.reviews'), icon: Star },
    { to: '/app/settings', label: t('common.settings'), icon: Settings },
  ]
  return { main, profile, account }
}

function SideLink({ item, mode, badge, onClick }: { item: NavItem; mode: Mode; badge?: number; onClick?: () => void }) {
  const Icon = item.icon
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onClick}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-md px-3 py-2 text-[15px] font-medium ${isActive ? THEME[mode].active : 'text-ink-soft hover:bg-canvas hover:text-ink'}`
      }
    >
      <Icon className="size-[18px]" aria-hidden />
      <span className="flex-1">{item.label}</span>
      {!!badge && <span className="rounded bg-rose-600 px-1.5 text-xs font-semibold text-white">{badge}</span>}
    </NavLink>
  )
}

export function ConsoleBadge({ mode }: { mode: Mode }) {
  const { t } = useTranslation()
  return <span className={`rounded border px-2 py-0.5 text-xs font-semibold ${THEME[mode].badge}`}>{t(`console.${mode}`)}</span>
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useTranslation()
  const { mode, user, profile, signOut } = useSessionUser()
  const unread = useUnreadCount(user.id)
  const navigate = useNavigate()
  const nav = useNav(mode)
  return (
    <div className="flex h-full flex-col gap-5">
      {mode === 'customer' ? (
        <LinkButton to="/app/customer/requests/new" icon={<Plus className="size-4" />} onClick={onNavigate}>{t('nav.postRequest')}</LinkButton>
      ) : (
        <LinkButton to="/app/provider/requests" variant="subtle" icon={<BriefcaseBusiness className="size-4" />} onClick={onNavigate}>{t('nav.browseRequests')}</LinkButton>
      )}
      <nav className="flex flex-col gap-0.5" aria-label="Dashboard">
        {nav.main.map((i) => <SideLink key={i.to} item={i} mode={mode} onClick={onNavigate} />)}
        <SideLink item={{ to: '/app/notifications', label: t('common.notifications'), icon: Bell }} mode={mode} badge={unread} onClick={onNavigate} />
      </nav>
      {nav.profile.length > 0 && (
        <nav className="flex flex-col gap-0.5" aria-label={t('nav.yourProfile')}>
          <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-muted">{t('nav.yourProfile')}</p>
          {nav.profile.map((i) => <SideLink key={i.to} item={i} mode={mode} onClick={onNavigate} />)}
        </nav>
      )}
      <nav className="flex flex-col gap-0.5" aria-label={t('common.account')}>
        <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-muted">{t('common.account')}</p>
        {nav.account.map((i) => <SideLink key={i.to} item={i} mode={mode} onClick={onNavigate} />)}
      </nav>
      <LanguageSwitcher className="px-3" />
      <div className="mt-auto flex items-center gap-3 border-t border-line pt-4">
        <Avatar name={profile.full_name} path={profile.avatar_path} size={36} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{profile.full_name || t('common.yourAccount')}</p>
          <p className="truncate text-xs text-muted">{user.email}</p>
        </div>
        <button
          onClick={async () => { await signOut(); navigate('/') }}
          className="rounded p-2 text-muted hover:bg-canvas hover:text-ink"
          aria-label={t('common.signOut')}
          title={t('common.signOut')}
        >
          <LogOut className="size-4" />
        </button>
      </div>
    </div>
  )
}

export function AppLayout() {
  const { t } = useTranslation()
  const { mode, user, profile } = useSessionUser()
  useNotificationsRealtime(user.id)
  const unread = useUnreadCount(user.id)
  const [drawer, setDrawer] = useState(false)
  const nav = useNav(mode)
  const home = `/app/${mode}`
  return (
    <div className="min-h-screen md:grid md:grid-cols-[260px_1fr]">
      <aside className="sticky top-0 hidden h-screen flex-col overflow-y-auto border-r border-line bg-surface md:flex">
        <div className={`h-1 ${THEME[mode].band}`} aria-hidden />
        <div className="flex flex-1 flex-col px-4 py-5">
          <div className="mb-6 flex items-center gap-2 px-1"><Logo to={home} /><ConsoleBadge mode={mode} /></div>
          <SidebarContent />
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 border-b border-line bg-surface md:hidden">
        <div className={`h-1 ${THEME[mode].band}`} aria-hidden />
        <div className="flex h-14 items-center justify-between px-4">
          <div className="flex items-center gap-2"><Logo to={home} /><ConsoleBadge mode={mode} /></div>
          <div className="flex items-center gap-1">
            <Link to="/app/notifications" className="relative rounded p-2" aria-label={`${t('common.notifications')}${unread ? ` (${unread})` : ''}`}>
              <Bell className="size-5" />
              {!!unread && <span className="absolute right-1 top-1 size-2 rounded-full bg-rose-600" />}
            </Link>
            <button onClick={() => setDrawer(true)} className="rounded p-2" aria-label={t('common.openMenu')}>
              <Menu className="size-5" />
            </button>
          </div>
        </div>
      </header>
      {drawer && (
        <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button className="absolute inset-0 bg-ink/30" aria-label={t('common.closeMenu')} onClick={() => setDrawer(false)} />
          <div className="absolute inset-y-0 right-0 flex w-[85%] max-w-xs flex-col overflow-y-auto bg-surface px-4 py-4">
            <div className="mb-4 flex justify-end">
              <button onClick={() => setDrawer(false)} className="rounded p-2" aria-label={t('common.closeMenu')}><X className="size-5" /></button>
            </div>
            <SidebarContent onNavigate={() => setDrawer(false)} />
          </div>
        </div>
      )}

      <div className="min-w-0 pb-20 md:pb-0">
        {profile.account_status === 'suspended' && (
          <div className="container-page pt-4">
            <Alert tone="bad" title={t('suspended.title')}>{t('suspended.body')}</Alert>
          </div>
        )}
        <main className="container-page py-6 md:py-8">
          <Outlet />
        </main>
      </div>

      {/* Mobile bottom navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden" aria-label="Quick">
        {nav.main.map((i) => {
          const Icon = i.icon
          return (
            <NavLink
              key={i.to}
              to={i.to}
              end={i.end}
              className={({ isActive }) => `flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold ${isActive ? THEME[mode].bottomActive : 'text-muted'}`}
            >
              <Icon className="size-5" aria-hidden />
              {i.label}
            </NavLink>
          )
        })}
      </nav>
    </div>
  )
}
