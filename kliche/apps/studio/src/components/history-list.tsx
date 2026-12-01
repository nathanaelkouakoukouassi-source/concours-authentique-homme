'use client'

import { useEffect, useState } from 'react'
import { statusLabel } from '@kliche/contracts'
import { Skeleton } from '@kliche/ui'
import { api } from '@/lib/api'
import { formatDateTime, formatRelative } from '@/lib/format'
import { useSession } from './session-context'

interface HistoryItem {
  id: string
  action: string
  occurredAt: string
  actorName: string | null
  metadata: Record<string, unknown>
}

const FIELD_LABELS: Record<string, string> = {
  title: 'titre',
  type: 'type',
  customType: 'type',
  description: 'description',
  eventDate: 'date',
  startTime: 'heure',
  locationName: 'lieu',
  address: 'adresse',
  internalNotes: 'notes internes',
  firstName: 'prénom',
  lastName: 'nom',
  email: 'email',
  phone: 'téléphone',
  city: 'ville',
  country: 'pays',
  notes: 'notes',
}

function describe(item: HistoryItem): string {
  const fields = Array.isArray(item.metadata.fields) ? (item.metadata.fields as string[]).map((field) => FIELD_LABELS[field] ?? field) : []
  switch (item.action) {
    case 'event.created':
      return 'Prestation créée'
    case 'event.updated':
      return `Modification : ${[...new Set(fields)].join(', ')}`
    case 'event.status_changed':
      return `Statut : ${statusLabel(String(item.metadata.from))} → ${statusLabel(String(item.metadata.to))}`
    case 'event.clients_updated':
      return 'Clients de la prestation mis à jour'
    case 'event.finance_updated':
      return 'Informations commerciales mises à jour'
    case 'client.created':
      return 'Fiche client créée'
    case 'client.updated':
      return `Modification : ${fields.join(', ')}`
    default:
      return item.action
  }
}

export function HistoryList({ path }: { path: string }) {
  const { user } = useSession()
  const [items, setItems] = useState<HistoryItem[] | null>(null)
  useEffect(() => {
    api<{ items: HistoryItem[] }>(path)
      .then((result) => setItems(result.items))
      .catch(() => setItems([]))
  }, [path])
  if (!items) return <Skeleton className="h-32" />
  if (items.length === 0) return <p className="text-sm text-muted">Aucun historique.</p>
  return (
    <ol className="relative space-y-4 border-l border-line pl-5">
      {items.map((item) => (
        <li key={item.id} className="relative">
          <span aria-hidden="true" className="absolute -left-[25px] top-1.5 size-2.5 rounded-full border-2 border-surface bg-ink-soft" />
          <p className="text-[13px] font-medium text-ink">{describe(item)}</p>
          <p className="text-xs text-muted">
            <time dateTime={item.occurredAt} title={formatDateTime(item.occurredAt, user.preferences.timezone)}>
              {formatRelative(item.occurredAt)}
            </time>
            {item.actorName ? ` · ${item.actorName}` : null}
          </p>
        </li>
      ))}
    </ol>
  )
}
