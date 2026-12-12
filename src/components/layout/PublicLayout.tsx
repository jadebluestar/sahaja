import { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { Logo, LogoImage } from '../Logo'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../auth/AuthProvider'
import { LanguageSwitcher } from '../LanguageSwitcher'

function useLinks() {
  const { t } = useTranslation()
  return [
    { to: '/services', label: t('public.services') },
    { to: '/about', label: t('public.about') },
    { to: '/how-it-works', label: t('public.howItWorks') },
    { to: '/trust-safety', label: t('public.trust') },
  ]
}

export function PublicLayout() {
  const { t } = useTranslation()
  const links = useLinks()
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const navText = 'text-[15px] text-ink-soft transition-colors hover:text-ink'
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-line bg-canvas">
        <div className="container-page flex h-16 items-center justify-between gap-6">
          <Logo />
          <nav className="hidden items-center gap-8 lg:flex" aria-label="Main">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} className={({ isActive }) => `${navText} ${isActive ? 'text-ink underline decoration-rose-600 decoration-2 underline-offset-[10px]' : ''}`}>{l.label}</NavLink>
            ))}
          </nav>
          <div className="hidden items-center gap-6 lg:flex">
            <LanguageSwitcher />
            {user ? (
              <Link to="/app" className="editorial-link">{t('public.openDashboard')}</Link>
            ) : (
              <>
                <Link to="/login" className={navText}>{t('public.signIn')}</Link>
                <Link to="/register" className="editorial-link">{t('public.createAccount')}</Link>
              </>
            )}
          </div>
          <button className="p-2 lg:hidden" onClick={() => setOpen(!open)} aria-label={open ? t('common.closeMenu') : t('common.openMenu')} aria-expanded={open}>
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
        {open && (
          <nav className="border-t border-line bg-canvas lg:hidden" aria-label="Mobile">
            <div className="container-page flex flex-col py-4">
              {links.map((l) => (
                <Link key={l.to} to={l.to} onClick={() => setOpen(false)} className="py-3 font-display text-2xl font-bold tracking-tight">
                  {l.label}
                </Link>
              ))}
              <div className="mt-4 flex items-center gap-6 border-t border-line pt-5">
                {user ? (
                  <Link to="/app" className="editorial-link" onClick={() => setOpen(false)}>{t('public.openDashboard')}</Link>
                ) : (
                  <>
                    <Link to="/login" className={navText} onClick={() => setOpen(false)}>{t('public.signIn')}</Link>
                    <Link to="/register" className="editorial-link" onClick={() => setOpen(false)}>{t('public.createAccount')}</Link>
                  </>
                )}
                <LanguageSwitcher className="ml-auto" />
              </div>
            </div>
          </nav>
        )}
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}

export function Footer() {
  const { t } = useTranslation()
  const link = 'text-ink-soft transition-colors hover:text-rose-700'
  const links = [
    { to: '/services', label: t('public.services') },
    { to: '/about', label: t('public.about') },
    { to: '/how-it-works', label: t('public.howItWorks') },
    { to: '/trust-safety', label: t('public.trust') },
    { to: '/contact', label: t('public.contact') },
    { to: '/privacy', label: t('public.privacy') },
    { to: '/terms', label: t('public.terms') },
  ]
  return (
    <footer className="border-t border-line bg-canvas">
      <div className="container-page flex flex-col gap-7 py-10 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-col gap-3">
          <Link to="/" aria-label="Sahaja home" className="self-start"><LogoImage height={36} /></Link>
          <p className="font-display text-[15px] font-semibold text-ink">{t('public.footerTagline')}</p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-7 gap-y-3 text-[15px]">
          {links.map((l) => <Link key={l.to} to={l.to} className={link}>{l.label}</Link>)}
        </nav>
      </div>
      <div className="container-page flex flex-col gap-2 border-t border-line py-5 text-xs text-muted md:flex-row md:items-center md:gap-6">
        <p>{t('public.copyright', { year: new Date().getFullYear() })}</p>
        <p className="md:flex-1">{t('public.pilotNote')}</p>
        <div className="flex gap-5">
          <a href="https://unsplash.com" target="_blank" rel="noreferrer" className="hover:text-ink">{t('home.photoCredit')}</a>
          <Link to="/admin/login" className="hover:text-ink">{t('public.adminLogin')}</Link>
        </div>
      </div>
    </footer>
  )
}
