import { useTranslation } from 'react-i18next'
import { useAuth } from '../../auth/AuthProvider'
import { useCategories } from '../../hooks/useReference'
import { HeroCarousel, type HeroSlide } from '../../components/home/HeroCarousel'

const IMG = '/images/home'
const WIDTHS = [720, 1280, 2400]

/** Slide → service group slug (see /services) and photograph. */
const SLIDES = [
  { key: 'household', group: 'household-help', focus: '45% 50%', alt: 'A woman sweeping a lane beside a pink wall in Varanasi' },
  { key: 'repairs', group: 'repairs-trades', focus: '50% 55%', alt: 'Workers finishing materials in a small workshop in Mumbai' },
  { key: 'learning', group: 'education-skills', focus: '45% 55%', alt: 'A young woman reading at a wooden table in a quiet library' },
  { key: 'business', group: 'business-assistance', focus: '55% 45%', alt: 'A street snack stall with jars of fried snacks at dusk' },
  { key: 'everyday', group: null, focus: '50% 60%', image: 'neighbourhood', alt: 'A busy neighbourhood street lined with small shops and festival bunting' },
] as const

/**
 * The homepage is deliberately just the hero. Each CTA opens the matching service group: signed-in
 * customers go straight to providers filtered by that group; everyone else sees it on /services.
 */
export function Landing() {
  const { t } = useTranslation()
  const { user, accountType } = useAuth()
  const { all } = useCategories()

  const ctaFor = (group: string | null) => {
    if (!group) return '/services'
    const id = all.find((c) => c.slug === group && !c.parent_id)?.id
    return user && accountType === 'customer' && id ? `/app/customer/providers?category=${id}` : `/services#${group}`
  }

  const slides: HeroSlide[] = SLIDES.map((s) => ({
    key: s.key,
    image: `${IMG}/${'image' in s ? s.image : s.key}`,
    widths: WIDTHS,
    focus: s.focus,
    alt: s.alt,
    kicker: t(`home.slides.${s.key}.kicker`),
    title: t(`home.slides.${s.key}.title`),
    body: t(`home.slides.${s.key}.body`),
    cta: { label: t(`home.slides.${s.key}.cta`), to: ctaFor(s.group) },
  }))

  return (
    <>
      <h1 className="sr-only">{t('home.heading')}</h1>
      <HeroCarousel slides={slides} label={t('home.carouselLabel')} />
    </>
  )
}
