import type { ReactNode } from 'react'
import { cn } from './cn'

export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cn('animate-spin', className)} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.2" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

/** Bloc de chargement aux dimensions du contenu attendu (évite les sauts de mise en page). */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('animate-pulse rounded-xl bg-surface-muted', className)} />
}

type Tone = 'info' | 'success' | 'warning' | 'danger' | 'neutral'
const tones: Record<Tone, string> = {
  info: 'bg-info-soft text-info border-info/15',
  success: 'bg-success-soft text-success border-success/15',
  warning: 'bg-warning-soft text-warning border-warning/20',
  danger: 'bg-danger-soft text-danger border-danger/15',
  neutral: 'bg-surface-muted text-ink-soft border-line',
}

export function Alert({ tone = 'info', title, children, action, className }: { tone?: Tone; title?: ReactNode; children?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn('flex flex-col gap-3 rounded-2xl border px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between', tones[tone], className)}
    >
      <div className="space-y-0.5">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className="leading-relaxed">{children}</div> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  )
}

/** Pastille compacte (statut, phase, rôle). */
export function Badge({ tone = 'neutral', children, className }: { tone?: Tone | 'accent'; children: ReactNode; className?: string }) {
  const palette = tone === 'accent' ? 'bg-accent-soft text-accent-strong border-accent/20' : tones[tone]
  return (
    <span className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold', palette, className)}>
      {children}
    </span>
  )
}

/** Puce d'information sur fond gris clair, avec point d'état optionnel (« ● Studio actif »). */
export function Chip({ children, dot, className }: { children: ReactNode; dot?: 'success' | 'warning' | 'danger' | 'muted'; className?: string }) {
  const dots = { success: 'bg-success-vivid', warning: 'bg-warning', danger: 'bg-danger', muted: 'bg-muted' }
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-surface-muted px-3 py-1.5 text-[13px] text-ink-soft', className)}>
      {dot ? <span aria-hidden="true" className={cn('size-2 rounded-full', dots[dot])} /> : null}
      {children}
    </span>
  )
}

export function ProgressBar({ value, label, className, tone = 'link' }: { value: number; label: string; className?: string; tone?: 'link' | 'accent' | 'success' }) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)))
  const fill = { link: 'bg-link', accent: 'bg-accent', success: 'bg-success-vivid' }[tone]
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={clamped} aria-valuemin={0} aria-valuemax={100} className={cn('h-1.5 w-full overflow-hidden rounded-full bg-surface-muted', className)}>
      <div className={cn('h-full rounded-full transition-[width] duration-700 ease-out', fill)} style={{ width: `${clamped}%` }} />
    </div>
  )
}
