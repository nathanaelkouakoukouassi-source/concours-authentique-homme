import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from './cn'
import { Spinner } from './feedback'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent' | 'link' | 'soft'
type Size = 'xs' | 'sm' | 'md' | 'lg'

const variants: Record<Variant, string> = {
  primary: 'bg-ink text-on-ink hover:bg-ink-soft disabled:opacity-40',
  accent: 'bg-accent-strong text-on-accent hover:bg-accent disabled:opacity-40',
  secondary: 'bg-surface text-ink border border-line-strong hover:bg-sand disabled:text-muted',
  soft: 'bg-surface-muted text-ink hover:bg-sand disabled:text-muted',
  ghost: 'text-ink-soft hover:bg-sand hover:text-ink disabled:text-muted',
  link: 'text-link hover:underline underline-offset-2 disabled:text-muted px-0!',
  danger: 'bg-surface text-danger border border-danger/30 hover:bg-danger-soft disabled:opacity-50',
}
const sizes: Record<Size, string> = {
  xs: 'h-7 px-2.5 text-xs gap-1',
  sm: 'h-8 px-3 text-[13px] gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
  lg: 'h-12 px-6 text-[15px] gap-2',
}

export function buttonClasses(variant: Variant = 'primary', size: Size = 'md', extra?: string) {
  return cn(
    'inline-flex items-center justify-center rounded-xl font-medium transition-[background-color,color,opacity] duration-150 disabled:cursor-not-allowed whitespace-nowrap select-none',
    variants[variant],
    sizes[size],
    extra,
  )
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  loading?: boolean
  icon?: ReactNode
}

export function Button({ variant = 'primary', size = 'md', loading = false, icon, className, children, disabled, type = 'button', ...props }: ButtonProps) {
  return (
    <button type={type} className={buttonClasses(variant, size, className)} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {loading ? <Spinner className="size-4" /> : icon}
      {children}
    </button>
  )
}

/** Bouton icône carré ou rond (barre supérieure, cartes). Le libellé est obligatoire pour l'accessibilité. */
export function IconButton({ label, children, className, round = false, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; round?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        'inline-grid size-9 shrink-0 place-items-center text-muted transition-colors hover:bg-sand hover:text-ink disabled:opacity-40',
        round ? 'rounded-full' : 'rounded-xl',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}
