import { useLocation } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { Download, WifiOff, X } from 'lucide-react'
import { Button } from './ui/Button'

type BeforeInstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

/** Shows an install prompt where the browser supports it (Chrome/Edge/Android). */
/** Offered inside the customer/provider consoles only, never over the public pages. */
export function InstallPrompt() {
  const { pathname } = useLocation()
  const [evt, setEvt] = useState<BeforeInstallPromptEvent | null>(null)
  const [dismissed, setDismissed] = useState(() => sessionStorage.getItem('sahaja-install-dismissed') === '1')
  useEffect(() => {
    const handler = (e: Event) => { e.preventDefault(); setEvt(e as BeforeInstallPromptEvent) }
    window.addEventListener('beforeinstallprompt', handler)
    const installed = () => setEvt(null)
    window.addEventListener('appinstalled', installed)
    return () => { window.removeEventListener('beforeinstallprompt', handler); window.removeEventListener('appinstalled', installed) }
  }, [])
  if (!evt || dismissed || !pathname.startsWith('/app')) return null
  return (
    <div className="fixed inset-x-0 bottom-20 z-40 flex justify-center px-4 md:bottom-6">
      <div className="flex w-full max-w-md items-center gap-3 rounded-lg border border-line bg-surface px-4 py-3 shadow-sm">
        <Download className="size-5 shrink-0 text-rose-700" aria-hidden />
        <p className="flex-1 text-sm">Install Sahaja on this device for quicker access.</p>
        <Button size="sm" onClick={async () => { await evt.prompt(); await evt.userChoice; setEvt(null) }}>Install</Button>
        <button
          aria-label="Dismiss"
          className="text-muted hover:text-ink"
          onClick={() => { sessionStorage.setItem('sahaja-install-dismissed', '1'); setDismissed(true) }}
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  )
}

export function useOnline() {
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [])
  return online
}

export function OfflineBanner() {
  const online = useOnline()
  if (online) return null
  return (
    <div role="status" className="sticky top-0 z-50 flex items-center justify-center gap-2 bg-ink px-4 py-2 text-center text-sm text-white">
      <WifiOff className="size-4 shrink-0" aria-hidden />
      You're offline. Bookings, applications and account changes need an internet connection.
    </div>
  )
}
