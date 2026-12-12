import { avatarUrl } from '../../api/storage'
import { initials } from '../../lib/format'

export function Avatar({ name, path, size = 40 }: { name: string | null | undefined; path?: string | null; size?: number }) {
  const url = avatarUrl(path)
  const style = { width: size, height: size, fontSize: Math.max(11, size * 0.36) }
  if (url) return <img src={url} alt="" style={style} className="shrink-0 rounded-full border border-line object-cover" />
  return (
    <span style={style} aria-hidden className="grid shrink-0 place-items-center rounded-full bg-blush-100 font-semibold text-rose-800">
      {initials(name)}
    </span>
  )
}
