'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { ArrowLeft, CalendarPlus, Mail, MapPin, Pencil, Phone } from 'lucide-react'
import type { Client, EventSummary } from '@kliche/contracts'
import { Alert, Avatar, Button, Card, CardBody, CardHeader, Skeleton, buttonClasses } from '@kliche/ui'
import { ClientForm } from '@/components/client-form'
import { ConfirmButton } from '@/components/confirm-button'
import { DateBlock, StatusBadge, eventSubtitle } from '@/components/event-bits'
import { HistoryList } from '@/components/history-list'
import { useCan } from '@/components/session-context'
import { api } from '@/lib/api'
import { useResource } from '@/lib/use-resource'

interface Detail {
  client: Client
  events: (EventSummary & { role: string | null })[]
}

export function ClientDetail({ clientId }: { clientId: string }) {
  const router = useRouter()
  const canWrite = useCan('clients.write')
  const canCreateEvent = useCan('events.write')
  const { data, error, setData } = useResource<Detail>(`/v1/clients/${clientId}`)
  const [editing, setEditing] = useState(false)

  if (error) {
    return (
      <Alert tone="danger" title="Fiche indisponible" action={<Link href="/clients" className={buttonClasses('secondary', 'sm')}>Retour aux clients</Link>}>
        {error}
      </Alert>
    )
  }
  if (!data) return <Skeleton className="h-96 rounded-[var(--radius-card)]" />
  const { client } = data
  const country = client.country ? new Intl.DisplayNames(['fr'], { type: 'region' }).of(client.country) : null

  return (
    <div className="space-y-6">
      <Link href="/clients" className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink">
        <ArrowLeft className="size-3.5" aria-hidden="true" /> Clients
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Avatar name={client.displayName} className="size-14 text-lg" />
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-[28px]">{client.displayName}</h1>
            <p className="text-sm text-muted">
              {client.eventCount} prestation{client.eventCount > 1 ? 's' : ''} · client depuis {new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(new Date(client.createdAt))}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {canCreateEvent ? (
            <Link href={`/prestations/nouvelle?client=${client.id}`} className={buttonClasses('primary', 'md')}>
              <CalendarPlus className="size-4" aria-hidden="true" /> Nouvelle prestation
            </Link>
          ) : null}
          {canWrite && !editing ? (
            <Button variant="secondary" onClick={() => setEditing(true)} icon={<Pencil className="size-4" aria-hidden="true" />}>
              Modifier
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          {editing ? (
            <Card>
              <CardHeader title="Modifier la fiche" action={<Button variant="ghost" size="sm" onClick={() => setEditing(false)}>Fermer</Button>} />
              <CardBody>
                <ClientForm
                  initial={client}
                  onSaved={(updated) => {
                    setData({ ...data, client: updated })
                    setEditing(false)
                  }}
                />
              </CardBody>
            </Card>
          ) : (
            <Card>
              <CardHeader title="Coordonnées" />
              <CardBody className="space-y-3 text-sm">
                <p className="flex items-center gap-3 text-ink"><Mail className="size-4 text-muted" aria-hidden="true" />{client.email ?? <span className="text-muted">Pas d’email</span>}</p>
                <p className="flex items-center gap-3 text-ink"><Phone className="size-4 text-muted" aria-hidden="true" />{client.phone ?? <span className="text-muted">Pas de téléphone</span>}</p>
                <p className="flex items-center gap-3 text-ink">
                  <MapPin className="size-4 text-muted" aria-hidden="true" />
                  {[client.address, client.city, country].filter(Boolean).join(', ') || <span className="text-muted">Pas d’adresse</span>}
                </p>
                {client.notes ? <p className="whitespace-pre-line rounded-xl bg-surface-muted p-3 text-[13px] text-ink-soft">{client.notes}</p> : null}
              </CardBody>
            </Card>
          )}

          <Card>
            <CardHeader title="Prestations" description="Les prestations auxquelles ce client est rattaché." />
            <CardBody>
              {data.events.length === 0 ? (
                <p className="text-sm text-muted">Aucune prestation pour ce client.</p>
              ) : (
                <ul className="space-y-2">
                  {data.events.map((event) => (
                    <li key={event.id}>
                      <Link href={`/prestations/${event.id}`} className="flex items-center gap-3 rounded-2xl border border-line p-2.5 pr-4 transition-colors hover:bg-surface-muted">
                        <DateBlock date={event.eventDate} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-ink">{event.title}</p>
                          <p className="truncate text-xs text-muted">
                            {event.role ? `${event.role} · ` : ''}
                            {eventSubtitle(event)}
                          </p>
                        </div>
                        <StatusBadge status={event.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </div>

        <div className="space-y-4 lg:col-span-5">
          <Card>
            <CardHeader title="Historique" />
            <CardBody>
              <HistoryList path={`/v1/clients/${client.id}/history`} />
            </CardBody>
          </Card>
          {canWrite ? (
            <Card>
              <CardHeader title="Supprimer le client" description="La fiche disparaît des listes ; les prestations passées restent intactes." />
              <CardBody>
                <ConfirmButton
                  confirmLabel="Confirmer la suppression"
                  onConfirm={async () => {
                    await api(`/v1/clients/${client.id}`, { method: 'DELETE' })
                    router.push('/clients')
                  }}
                >
                  Supprimer ce client
                </ConfirmButton>
              </CardBody>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  )
}
