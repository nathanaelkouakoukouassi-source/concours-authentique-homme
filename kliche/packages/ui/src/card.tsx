import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from './cn'

/** Grand panneau flottant (barre latérale, zone principale). */
export function Panel({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-[var(--radius-panel)] bg-surface shadow-[var(--shadow-panel)]', className)} {...props} />
}

/** Carte de contenu (widgets, formulaires). */
export function Card({ className, dashed = false, ...props }: HTMLAttributes<HTMLDivElement> & { dashed?: boolean }) {
  return (
    <div
      className={cn(
        'rounded-[var(--radius-card)] bg-surface',
        dashed ? 'border-[1.5px] border-dashed border-line-strong' : 'border border-line shadow-[var(--shadow-card)]',
        className,
      )}
      {...props}
    />
  )
}

export function CardHeader({ title, description, action, icon, className }: { title: ReactNode; description?: ReactNode; action?: ReactNode; icon?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-start justify-between gap-3 px-5 pt-5 sm:px-6', className)}>
      <div className="flex min-w-0 items-start gap-3">
        {icon ? (
          <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-muted text-ink-soft">
            {icon}
          </span>
        ) : null}
        <div className="min-w-0 space-y-0.5">
          <h2 className="text-[15px] font-semibold tracking-tight text-ink">{title}</h2>
          {description ? <p className="text-[13px] leading-snug text-muted">{description}</p> : null}
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  )
}

export function CardBody({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('px-5 pb-5 pt-4 sm:px-6', className)} {...props} />
}
