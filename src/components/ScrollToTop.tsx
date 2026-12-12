import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

/** Scrolls to the top on navigation, or to #hash targets — waiting briefly for content that loads after the route renders. */
export function ScrollToTop() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (!hash) { window.scrollTo(0, 0); return }
    const id = decodeURIComponent(hash.slice(1))
    let tries = 0
    let timer: number | undefined
    const attempt = () => {
      const el = document.getElementById(id)
      if (el) { el.scrollIntoView(); return }
      if (tries === 0) window.scrollTo(0, 0)
      if (++tries < 20) timer = window.setTimeout(attempt, 100)
    }
    attempt()
    return () => window.clearTimeout(timer)
  }, [pathname, hash])
  return null
}
