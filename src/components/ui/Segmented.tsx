export function Segmented<T extends string>({ value, onChange, options, label }: {
  value: T; onChange: (v: T) => void; options: { value: T; label: string; count?: number }[]; label: string
}) {
  return (
    <div role="tablist" aria-label={label} className="-mx-1 mb-4 flex gap-1 overflow-x-auto px-1 pb-1">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={`shrink-0 rounded-md border px-3 py-1.5 text-sm font-semibold ${
            value === o.value ? 'border-rose-600 bg-blush-50 text-rose-800' : 'border-line bg-surface text-ink-soft hover:border-line-strong'
          }`}
        >
          {o.label}
          {o.count != null && <span className="ml-1.5 text-xs font-normal text-muted">{o.count}</span>}
        </button>
      ))}
    </div>
  )
}
