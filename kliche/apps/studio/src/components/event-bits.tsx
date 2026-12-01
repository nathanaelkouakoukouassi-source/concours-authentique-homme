import { EVENT_STATUSES, statusLabel, typeLabel, type EventSummary } from '@kliche/contracts'
import { Badge } from '@kliche/ui'
import { dateParts } from '@/lib/dates'

const tones = { upcoming: 'info', in_progress: 'warning', completed: 'success', cancelled: 'neutral' } as const

export function StatusBadge({ status }: { status: string }) {
  const group = EVENT_STATUSES.find((item) => item.key === status)?.group ?? 'upcoming'
  return <Badge tone={tones[group]}>{statusLabel(status)}</Badge>
}

/** Pavé de date façon calendrier (jour / mois). */
export function DateBlock({ date }: { date: string }) {
  const parts = dateParts(date)
  return (
    <span aria-hidden="true" className="grid w-14 shrink-0 place-items-center rounded-2xl bg-surface-muted py-2 text-center leading-none">
      <span className="text-[11px] font-medium uppercase text-muted">{parts.month}</span>
      <span className="mt-1 text-xl font-semibold tracking-tight text-ink">{parts.day}</span>
    </span>
  )
}

export function eventSubtitle(event: Pick<EventSummary, 'type' | 'customType' | 'startTime' | 'locationName'>): string {
  return [typeLabel(event.type, event.customType), event.startTime, event.locationName].filter(Boolean).join(' · ')
}
