'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { ArrowLeft, CalendarDays, Clock, CircleDashed, MapPin, Pencil } from 'lucide-react'
import { EVENT_STATUSES, typeLabel, type Event, type EventStatus } from '@kliche/contracts'
import { Alert, Avatar, Button, Card, CardBody, CardHeader, Select, Skeleton, buttonClasses } from '@kliche/ui'
import { ConfirmButton } from '@/components/confirm-button'
import { StatusBadge } from '@/components/event-bits'
import { EventForm } from '@/components/event-form'
import { HistoryList } from '@/components/history-list'
import { useCan } from '@/components/session-context'
import { api, errorMessage } from '@/lib/api'
import { formatEventDate } from '@/lib/dates'
import { formatMoney } from '@/lib/money'
import { useResource } from '@/lib/use-resource'

const UPCOMING_MODULES = [
  { label: 'Galeries et photos', phase: 'Phase 2b' },
  { label: 'Sélection par les clients', phase: 'Phase 3' },
  { label: 'Retouches', phase: 'Phase 4' },
  { label: 'Livraison', phase: 'Phase 5' },
]

export function EventDetail({ eventId }: { eventId: string }) {
  const router = useRouter()
  const canWrite = useCan('events.write')
  const { data: event, error, setData } = useResource<Event>(`/v1/events/${eventId}`)
  const [editing, setEditing] = useState(false)
  const [historyKey, setHistoryKey] = useState(0)
  const [statusError, setStatusError] = useState<string | null>(null)

  if (error) {
    return (
      <Alert tone="danger" title="Prestation indisponible" action={<Link href="/prestations" className={buttonClasses('secondary', 'sm')}>Retour</Link>}>
        {error}
      </Alert>
    )
  }
  if (!event) return <Skeleton className="h-96 rounded-[var(--radius-card)]" />

  const changeStatus = async (status: EventStatus) => {
    setStatusError(null)
    try {
      setData(await api<Event>(`/v1/events/${event.id}`, { method: 'PATCH', body: { status } }))
      setHistoryKey((value) => value + 1)
    } catch (reason) {
      setStatusError(errorMessage(reason))
    }
  }

  if (editing) {
    return (
      <div className="max-w-3xl space-y-6">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Modifier la prestation</h1>
        <EventForm
          initial={event}
          onSaved={(saved) => {
            setData(saved)
            setEditing(false)
            setHistoryKey((value) => value + 1)
          }}
          onCancel={() => setEditing(false)}
        />
      </div>
    )
  }

  const finance = event.finance
  return (
    <div className="space-y-6">
      <Link href="/prestations" className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink">
        <ArrowLeft className="size-3.5" aria-hidden="true" /> Prestations
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={event.status} />
            <span className="text-[13px] text-muted">{typeLabel(event.type, event.customType)}</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-[28px]">{event.title}</h1>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
            <span className="inline-flex items-center gap-1.5"><CalendarDays className="size-4" aria-hidden="true" />{formatEventDate(event.eventDate)}</span>
            {event.startTime ? <span className="inline-flex items-center gap-1.5"><Clock className="size-4" aria-hidden="true" />{event.startTime}</span> : null}
            {event.locationName ? <span className="inline-flex items-center gap-1.5"><MapPin className="size-4" aria-hidden="true" />{event.locationName}</span> : null}
          </p>
        </div>
        {canWrite ? (
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-56">
              <Select aria-label="Changer le statut" value={event.status} onChange={(changeEvent) => void changeStatus(changeEvent.target.value as EventStatus)} className="h-10">
                {EVENT_STATUSES.map((status) => (
                  <option key={status.key} value={status.key}>
                    {status.label}
                  </option>
                ))}
              </Select>
            </div>
            <Button variant="secondary" onClick={() => setEditing(true)} icon={<Pencil className="size-4" aria-hidden="true" />}>
              Modifier
            </Button>
          </div>
        ) : null}
      </div>
      {statusError ? <Alert tone="danger">{statusError}</Alert> : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <Card>
            <CardHeader title="Clients" description={event.clients.length === 0 ? 'Aucun client rattaché.' : undefined} />
            <CardBody>
              {event.clients.length > 0 ? (
                <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {event.clients.map((client) => (
                    <li key={client.id}>
                      <Link href={`/clients/${client.id}`} className="flex items-center gap-3 rounded-2xl border border-line p-3 transition-colors hover:bg-surface-muted">
                        <Avatar name={client.displayName} />
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium text-ink">{client.displayName}</span>
                          <span className="block truncate text-xs text-muted">{client.role ?? client.email ?? client.phone ?? 'Client'}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : canWrite ? (
                <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
                  Ajouter des clients
                </Button>
              ) : null}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Détails" />
            <CardBody className="space-y-4 text-sm">
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-surface-muted px-3 py-2.5">
                  <dt className="text-xs text-muted">Lieu</dt>
                  <dd className="text-ink">{event.locationName ?? '—'}</dd>
                </div>
                <div className="rounded-xl bg-surface-muted px-3 py-2.5">
                  <dt className="text-xs text-muted">Adresse</dt>
                  <dd className="text-ink">{event.address ?? '—'}</dd>
                </div>
              </dl>
              {event.description ? <p className="whitespace-pre-line text-ink-soft">{event.description}</p> : null}
              {event.internalNotes ? (
                <div className="rounded-xl border border-dashed border-line-strong p-3">
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted">Notes internes</p>
                  <p className="whitespace-pre-line text-[13px] text-ink-soft">{event.internalNotes}</p>
                </div>
              ) : null}
            </CardBody>
          </Card>

          <Card dashed>
            <CardHeader title="Bientôt pour cette prestation" description="Ces étapes arriveront avec les prochains modules." />
            <CardBody>
              <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {UPCOMING_MODULES.map((module) => (
                  <li key={module.label} className="flex items-center justify-between gap-2 rounded-xl bg-surface-muted px-3 py-2 text-[13px] text-ink-soft">
                    <span className="flex items-center gap-2"><CircleDashed className="size-3.5 text-muted" aria-hidden="true" />{module.label}</span>
                    <span className="text-[11px] font-semibold text-muted">{module.phase}</span>
                  </li>
                ))}
              </ul>
            </CardBody>
          </Card>
        </div>

        <div className="space-y-4 lg:col-span-5">
          {event.canSeeFinance ? (
            <Card>
              <CardHeader title="Informations commerciales" description="Jamais visibles par vos clients." />
              <CardBody>
                {finance ? (
                  <dl className="grid grid-cols-2 gap-2 text-sm">
                    {[
                      ['Budget', finance.budgetMinor],
                      ['Facturé', finance.amountMinor],
                      ['Acompte', finance.depositMinor],
                      ['Reste à payer', finance.balanceMinor],
                    ].map(([label, value]) => (
                      <div key={label as string} className="rounded-xl bg-surface-muted px-3 py-2.5">
                        <dt className="text-xs text-muted">{label}</dt>
                        <dd className="font-semibold text-ink">{formatMoney(value as number | null, finance.currency)}</dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p className="text-sm text-muted">Aucune information commerciale.</p>
                )}
                {finance?.notes ? <p className="mt-3 whitespace-pre-line text-[13px] text-ink-soft">{finance.notes}</p> : null}
              </CardBody>
            </Card>
          ) : null}
          <Card>
            <CardHeader title="Historique" />
            <CardBody>
              <HistoryList key={historyKey} path={`/v1/events/${event.id}/history`} />
            </CardBody>
          </Card>
          {canWrite ? (
            <Card>
              <CardHeader title="Supprimer la prestation" description="Pour la garder sans l’afficher, préférez le statut « Archivée »." />
              <CardBody>
                <ConfirmButton
                  confirmLabel="Confirmer la suppression"
                  onConfirm={async () => {
                    await api(`/v1/events/${event.id}`, { method: 'DELETE' })
                    router.push('/prestations')
                  }}
                >
                  Supprimer cette prestation
                </ConfirmButton>
              </CardBody>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  )
}
