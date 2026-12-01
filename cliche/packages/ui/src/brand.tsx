import { cn } from './cn'

/** Logotype Cliché : un cadre de visée et le nom en capitales serif. */
export function Logo({ className, tone = 'ink' }: { className?: string; tone?: 'ink' | 'light' }) {
  const color = tone === 'light' ? 'text-white' : 'text-ink'
  return (
    <span className={cn('inline-flex items-center gap-2.5', color, className)}>
      <svg viewBox="0 0 28 28" className="size-7" aria-hidden="true" fill="none">
        <path d="M3 9V5a2 2 0 0 1 2-2h4M19 3h4a2 2 0 0 1 2 2v4M25 19v4a2 2 0 0 1-2 2h-4M9 25H5a2 2 0 0 1-2-2v-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <circle cx="14" cy="14" r="4.5" fill="var(--color-accent)" />
      </svg>
      <span className="font-display text-xl tracking-[0.08em]">CLICHÉ</span>
    </span>
  )
}
