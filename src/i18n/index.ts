import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import en from './locales/en'
import kn from './locales/kn'
import mr from './locales/mr'

export const LANGUAGES = ['en', 'kn', 'mr'] as const
export type Language = (typeof LANGUAGES)[number]

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: { en: { translation: en }, kn: { translation: kn }, mr: { translation: mr } },
    supportedLngs: LANGUAGES,
    fallbackLng: 'en',
    nonExplicitSupportedLngs: true,
    interpolation: { escapeValue: false }, // React already escapes
    detection: { order: ['localStorage', 'navigator'], lookupLocalStorage: 'sahaja-lang', caches: ['localStorage'] },
  })

const syncHtmlLang = (lng: string) => { document.documentElement.lang = lng.split('-')[0] }
syncHtmlLang(i18n.resolvedLanguage ?? 'en')
i18n.on('languageChanged', syncHtmlLang)

export default i18n
