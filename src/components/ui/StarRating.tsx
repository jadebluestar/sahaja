import { Star } from 'lucide-react'

export function StarRating({ value, onChange, size = 20 }: { value: number; onChange?: (v: number) => void; size?: number }) {
  const label = ['', 'Poor', 'Below expectations', 'Okay', 'Good', 'Excellent']
  if (!onChange) {
    return (
      <span className="inline-flex items-center gap-0.5" aria-label={`${value} out of 5`}>
        {[1, 2, 3, 4, 5].map((i) => (
          <Star key={i} style={{ width: size, height: size }} className={i <= Math.round(value) ? 'fill-rose-600 text-rose-600' : 'text-line-strong'} aria-hidden />
        ))}
      </span>
    )
  }
  return (
    <div role="radiogroup" aria-label="Rating" className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((i) => (
        <button
          key={i}
          type="button"
          role="radio"
          aria-checked={value === i}
          aria-label={`${i} star${i > 1 ? 's' : ''} — ${label[i]}`}
          onClick={() => onChange(i)}
          className="rounded p-0.5"
        >
          <Star style={{ width: size + 8, height: size + 8 }} className={i <= value ? 'fill-rose-600 text-rose-600' : 'text-line-strong hover:text-rose-600'} />
        </button>
      ))}
      {value > 0 && <span className="ml-2 text-sm text-muted">{label[value]}</span>}
    </div>
  )
}
