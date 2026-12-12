import { Languages } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { LANGUAGES } from '../i18n'

export function LanguageSwitcher({ className = '', dark = false }: { className?: string; dark?: boolean }) {
  const { t, i18n } = useTranslation()
  const current = (i18n.resolvedLanguage ?? 'en') as (typeof LANGUAGES)[number]
  return (
    <label className={`inline-flex items-center gap-1.5 text-sm ${dark ? 'text-white/80' : 'text-ink-soft'} ${className}`}>
      <Languages className="size-4 shrink-0" aria-hidden />
      <span className="sr-only">{t('lang.label')}</span>
      <select
        value={current}
        onChange={(e) => void i18n.changeLanguage(e.target.value)}
        className={`rounded-md border px-2 py-1 text-sm font-medium ${dark ? 'border-white/20 bg-white/10 text-white' : 'border-line bg-surface text-ink'}`}
      >
        {LANGUAGES.map((l) => (
          <option key={l} value={l} className="text-ink">{t(`lang.${l}`)}</option>
        ))}
      </select>
    </label>
  )
}
