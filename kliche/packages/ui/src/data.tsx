import type { ReactNode } from 'react'
import { cn } from './cn'

/**
 * Jauge circulaire (arc de 270°), comme le réglage de luminosité de la
 * maquette. Valeur 0–100.
 */
export function RadialGauge({ value, label, size = 148, children, tone = 'accent' }: { value: number; label: string; size?: number; children?: ReactNode; tone?: 'accent' | 'link' | 'success' }) {
  const clamped = Math.max(0, Math.min(100, value))
  const radius = 44
  const circumference = 2 * Math.PI * radius
  const arc = circumference * 0.75
  const stroke = { accent: 'var(--color-accent)', link: 'var(--color-link)', success: 'var(--color-success-vivid)' }[tone]
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      className="relative grid place-items-center"
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-[225deg]" aria-hidden="true">
        <circle cx="50" cy="50" r={radius} fill="none" stroke="var(--color-surface-muted)" strokeWidth="7" strokeLinecap="round" strokeDasharray={`${arc} ${circumference}`} />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke={stroke}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={`${(arc * clamped) / 100} ${circumference}`}
          className="transition-[stroke-dasharray] duration-700 ease-out"
        />
        {Array.from({ length: 28 }, (_, index) => {
          const angle = (index / 27) * 270
          const rad = (angle * Math.PI) / 180
          return (
            <line
              key={index}
              x1={50 + Math.cos(rad) * 34}
              y1={50 + Math.sin(rad) * 34}
              x2={50 + Math.cos(rad) * 36.5}
              y2={50 + Math.sin(rad) * 36.5}
              stroke="var(--color-line-strong)"
              strokeWidth="0.8"
              strokeLinecap="round"
            />
          )
        })}
      </svg>
      <div className="relative text-center">{children}</div>
    </div>
  )
}

/** Jauge verticale en pilule, comme la batterie de la maquette. */
export function PillGauge({ value, label, className }: { value: number; label: string; className?: string }) {
  const clamped = Math.max(0, Math.min(100, value))
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn('relative h-36 w-16 overflow-hidden rounded-full border border-line bg-surface-muted p-1', className)}
    >
      <div className="relative h-full w-full overflow-hidden rounded-full">
        <div
          className="absolute inset-x-0 bottom-0 rounded-full bg-gradient-to-t from-[#9bd84f] via-[#c9e85a] to-[#eef28a] transition-[height] duration-700 ease-out dark:from-[#5fb83a] dark:via-[#94c94a] dark:to-[#c4d86a]"
          style={{ height: `${Math.max(clamped, 8)}%` }}
        />
      </div>
    </div>
  )
}

/** Avatar à initiales. */
export function Avatar({ name, className }: { name: string; className?: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
  return (
    <span aria-hidden="true" className={cn('inline-grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-[13px] font-semibold text-accent-strong ring-2 ring-surface', className)}>
      {initials || '?'}
    </span>
  )
}

/** Sélecteur segmenté (ex. thème Clair / Sombre / Auto). Groupe de boutons radio accessible. */
export function SegmentedControl<T extends string>({ label, value, options, onChange, className }: { label: string; value: T; options: { value: T; label: ReactNode }[]; onChange: (value: T) => void; className?: string }) {
  return (
    <div role="radiogroup" aria-label={label} className={cn('grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-surface-muted p-1', className)}>
      {options.map((option) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.value)}
            className={cn(
              'h-7 rounded-lg px-2 text-xs font-medium transition-colors',
              selected ? 'bg-surface text-ink shadow-[var(--shadow-card)]' : 'text-muted hover:text-ink',
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
