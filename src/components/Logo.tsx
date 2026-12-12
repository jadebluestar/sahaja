import { Link } from 'react-router-dom'

/**
 * The Sahaja logo, cut from the master artwork in /assets/logo.png (see public/brand/).
 * Sized by height with intrinsic width/height set, so it keeps its proportions and never stretches.
 */
const LOCKUP_RATIO = 640 / 201
const MARK_RATIO = 192 / 251

export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <img
      src="/brand/sahaja-mark-96.webp"
      srcSet="/brand/sahaja-mark-96.webp 96w, /brand/sahaja-mark-192.webp 192w"
      sizes={`${Math.round(size * MARK_RATIO)}px`}
      width={Math.round(size * MARK_RATIO)}
      height={size}
      alt=""
      aria-hidden
      className="block shrink-0 object-contain"
      style={{ height: size, width: 'auto' }}
    />
  )
}

export function LogoImage({ height = 34, className = '' }: { height?: number; className?: string }) {
  const width = Math.round(height * LOCKUP_RATIO)
  return (
    <img
      src="/brand/sahaja-logo-320.webp"
      srcSet="/brand/sahaja-logo-320.webp 320w, /brand/sahaja-logo-640.webp 640w"
      sizes={`${width}px`}
      width={width}
      height={height}
      alt="Sahaja"
      decoding="async"
      className={`block shrink-0 object-contain ${className}`}
      style={{ height, width: 'auto' }}
    />
  )
}

export function Logo({ to = '/', height = 34 }: { to?: string; height?: number }) {
  return (
    <Link to={to} className="inline-flex shrink-0 items-center" aria-label="Sahaja home">
      <LogoImage height={height} />
    </Link>
  )
}
