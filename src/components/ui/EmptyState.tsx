import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

export function EmptyState({ icon: Icon, title, body, action }: { icon?: LucideIcon; title: string; body?: ReactNode; action?: ReactNode }) {
  return (
    <div className="card flex flex-col items-start gap-3 px-6 py-8 sm:items-center sm:text-center">
      {Icon && (
        <span className="grid size-10 place-items-center rounded-full bg-blush-50 text-rose-700">
          <Icon className="size-5" aria-hidden />
        </span>
      )}
      <div>
        <h3 className="text-base font-semibold">{title}</h3>
        {body && <p className="mt-1 max-w-md text-sm text-muted">{body}</p>}
      </div>
      {action}
    </div>
  )
}
