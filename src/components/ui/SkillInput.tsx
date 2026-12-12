import { useState, type KeyboardEvent } from 'react'
import { X } from 'lucide-react'

export function SkillInput({ id, value, onChange, placeholder = 'Type a skill and press Enter', max = 10, invalid }: {
  id: string; value: string[]; onChange: (v: string[]) => void; placeholder?: string; max?: number; invalid?: boolean
}) {
  const [draft, setDraft] = useState('')
  function add() {
    const s = draft.trim().replace(/,$/, '').slice(0, 40)
    if (s && !value.some((v) => v.toLowerCase() === s.toLowerCase()) && value.length < max) onChange([...value, s])
    setDraft('')
  }
  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add() }
    if (e.key === 'Backspace' && !draft && value.length) onChange(value.slice(0, -1))
  }
  return (
    <div className={`input flex flex-wrap items-center gap-1.5 py-2 ${invalid ? 'border-bad-700' : ''}`}>
      {value.map((s) => (
        <span key={s} className="inline-flex items-center gap-1 rounded bg-blush-50 px-2 py-0.5 text-sm text-rose-800">
          {s}
          <button type="button" onClick={() => onChange(value.filter((x) => x !== s))} aria-label={`Remove ${s}`} className="hover:text-ink">
            <X className="size-3.5" />
          </button>
        </span>
      ))}
      <input
        id={id}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={onKey}
        onBlur={add}
        placeholder={value.length >= max ? `Maximum ${max}` : placeholder}
        disabled={value.length >= max}
        className="min-w-[10rem] flex-1 border-0 bg-transparent p-0 text-[15px] outline-none focus:ring-0"
      />
    </div>
  )
}
