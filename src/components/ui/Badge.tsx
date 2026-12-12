import type { ReactNode } from 'react'
import type { Tone } from '../../lib/status'

const tones: Record<Tone, string> = {
  neutral: 'bg-canvas text-ink-soft border-line',
  blush: 'bg-blush-50 text-rose-700 border-blush-200',
  ok: 'bg-ok-50 text-ok-700 border-ok-700/20',
  warn: 'bg-warn-50 text-warn-700 border-warn-700/20',
  bad: 'bg-bad-50 text-bad-700 border-bad-700/20',
  info: 'bg-info-50 text-info-700 border-info-700/20',
}

export function Badge({ tone = 'neutral', children, icon, title }: { tone?: Tone; children: ReactNode; icon?: ReactNode; title?: string }) {
  return (
    <span title={title} className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-semibold ${tones[tone]}`}>
      {icon}
      {children}
    </span>
  )
}

export function StatusBadge({ map, status }: { map: Record<string, { label: string; tone: Tone; help?: string }>; status: string }) {
  const s = map[status] ?? { label: status, tone: 'neutral' as Tone }
  return <Badge tone={s.tone} title={s.help}>{s.label}</Badge>
}

export function DemoBadge() {
  return <Badge tone="info" title="Demonstration data created for the Sahaja pilot demo. Not a real person or task.">Demo data</Badge>
}
