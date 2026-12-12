import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, ArrowRight, Pause, Play } from 'lucide-react'

export type HeroSlide = {
  key: string
  image: string // base path without size suffix, e.g. /images/home/repairs
  widths: number[]
  alt: string
  focus?: string // CSS object-position
  kicker: string
  title: string
  body: string
  cta: { label: string; to: string }
}

const INTERVAL_MS = 7000

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

/**
 * Split-screen hero. Every slide is one composition (photograph left, words right) and the whole
 * composition crossfades, so image and text always change together.
 *
 * All slides share one grid cell, so the hero is as tall as its tallest slide and never shifts.
 * Autoplay pauses on hover/focus, stops after any manual navigation, and is off for
 * reduced-motion users. Arrow keys and swipe navigate; a pause control is always visible.
 */
export function HeroCarousel({ slides, label }: { slides: HeroSlide[]; label: string }) {
  const { t } = useTranslation()
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(() => !prefersReducedMotion())
  const [hovering, setHovering] = useState(false)
  const pointerStart = useRef<{ x: number; y: number } | null>(null)
  const total = slides.length

  const go = useCallback((i: number) => setIndex(((i % total) + total) % total), [total])
  const userGo = (i: number) => { setPlaying(false); go(i) }

  useEffect(() => {
    if (!playing || hovering || total < 2) return
    const id = window.setTimeout(() => go(index + 1), INTERVAL_MS)
    return () => window.clearTimeout(id)
  }, [playing, hovering, index, go, total])

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); userGo(index + 1) }
    if (e.key === 'ArrowLeft') { e.preventDefault(); userGo(index - 1) }
  }
  const onPointerDown = (e: PointerEvent) => { if (e.pointerType !== 'mouse') pointerStart.current = { x: e.clientX, y: e.clientY } }
  const onPointerUp = (e: PointerEvent) => {
    const start = pointerStart.current
    pointerStart.current = null
    if (!start) return
    const dx = e.clientX - start.x
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.clientY - start.y)) userGo(index + (dx < 0 ? 1 : -1))
  }

  const pad = (n: number) => String(n).padStart(2, '0')

  return (
    <section
      aria-roledescription="carousel"
      aria-label={label}
      className="relative"
      onKeyDown={onKeyDown}
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
      onFocus={() => setHovering(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setHovering(false) }}
    >
      <div
        className="grid touch-pan-y lg:h-[calc(100svh-4rem-1px)] lg:min-h-[560px]"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        aria-live={playing && !hovering ? 'off' : 'polite'}
      >
        {slides.map((s, i) => {
          const active = i === index
          return (
            <div
              key={s.key}
              role="group"
              aria-roledescription="slide"
              aria-label={t('home.slideOf', { n: i + 1, total })}
              aria-hidden={!active}
              inert={!active}
              className={`hero-slide grid [grid-area:1/1] lg:grid-cols-[minmax(0,11fr)_minmax(0,9fr)] xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] ${active ? 'is-active' : ''}`}
            >
              <div className="relative h-[44svh] min-h-[250px] overflow-hidden bg-ink md:h-[48svh] lg:h-auto lg:min-h-0">
                <img
                  src={`${s.image}-${s.widths[1] ?? s.widths[0]}.webp`}
                  srcSet={s.widths.map((w) => `${s.image}-${w}.webp ${w}w`).join(', ')}
                  sizes="(min-width: 1024px) 60vw, 100vw"
                  alt={s.alt}
                  loading={i === 0 ? 'eager' : 'lazy'}
                  fetchPriority={i === 0 ? 'high' : 'auto'}
                  decoding="async"
                  draggable={false}
                  style={{ objectPosition: s.focus ?? 'center' }}
                  className="hero-image absolute inset-0 size-full select-none object-cover"
                />
              </div>
              <div className="flex flex-col justify-center bg-canvas px-6 pb-24 pt-9 sm:px-10 md:px-12 md:pt-12 lg:pb-28 xl:px-20">
                <div className="hero-copy max-w-[34rem] lg:max-w-[30rem]">
                  <p className="hero-kicker text-xs font-semibold uppercase tracking-[0.2em] text-rose-700">{s.kicker}</p>
                  <h2 className="hero-title mt-5 font-display text-[2.15rem] font-extrabold leading-[1.06] tracking-[-0.03em] text-ink [overflow-wrap:anywhere] sm:text-5xl lg:text-[3.1rem] xl:text-[3.75rem]">
                    {s.title}
                  </h2>
                  <p className="mt-5 max-w-md text-lg leading-relaxed text-ink-soft">{s.body}</p>
                  <Link to={s.cta.to} className="editorial-button mt-8">
                    {s.cta.label} <ArrowRight className="size-4" aria-hidden />
                  </Link>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Controls sit in the text column, fixed in place while slides change beneath them */}
      <div className="pointer-events-none absolute inset-0 grid lg:grid-cols-[minmax(0,11fr)_minmax(0,9fr)] xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="hidden lg:block" />
        <div className="flex items-end">
          <div className="pointer-events-auto flex w-full items-center gap-4 border-t border-line px-6 py-4 sm:px-10 md:mx-12 md:px-0 md:py-5 xl:mx-20">
            <p className="whitespace-nowrap font-display text-sm tabular-nums text-muted" aria-hidden>
              <span className="font-bold text-ink">{pad(index + 1)}</span> / {pad(total)}
            </p>
            <div className="flex items-center gap-1" role="group" aria-label={t('home.chooseSlide')}>
              {slides.map((s, i) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => userGo(i)}
                  aria-label={t('home.goTo', { n: i + 1 })}
                  aria-current={i === index ? 'true' : undefined}
                  className="group grid h-8 place-items-center px-0.5"
                >
                  <span className={`block h-0.5 transition-all duration-500 ${i === index ? 'w-8 bg-rose-600' : 'w-4 bg-line-strong group-hover:bg-muted'}`} />
                </button>
              ))}
            </div>
            <div className="ml-auto flex items-center">
              <button type="button" onClick={() => setPlaying((p) => !p)} className="carousel-btn" aria-label={playing ? t('home.pause') : t('home.play')}>
                {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
              </button>
              <button type="button" onClick={() => userGo(index - 1)} className="carousel-btn" aria-label={t('home.prev')}>
                <ArrowLeft className="size-[18px]" />
              </button>
              <button type="button" onClick={() => userGo(index + 1)} className="carousel-btn" aria-label={t('home.next')}>
                <ArrowRight className="size-[18px]" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
