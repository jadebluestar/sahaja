import type { ReactNode } from 'react'
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react'

const styles = {
  info: { cls: 'bg-info-50 text-info-700 border-info-700/15', Icon: Info },
  ok: { cls: 'bg-ok-50 text-ok-700 border-ok-700/15', Icon: CheckCircle2 },
  warn: { cls: 'bg-warn-50 text-warn-700 border-warn-700/15', Icon: AlertTriangle },
  bad: { cls: 'bg-bad-50 text-bad-700 border-bad-700/15', Icon: XCircle },
  blush: { cls: 'bg-blush-50 text-rose-800 border-blush-200', Icon: Info },
}

export function Alert({ tone = 'info', title, children, className = '' }: { tone?: keyof typeof styles; title?: string; children?: ReactNode; className?: string }) {
  const { cls, Icon } = styles[tone]
  return (
    <div role={tone === 'bad' ? 'alert' : 'status'} className={`flex gap-3 rounded-md border px-4 py-3 text-sm ${cls} ${className}`}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={title ? 'mt-0.5' : ''}>{children}</div>}
      </div>
    </div>
  )
}
