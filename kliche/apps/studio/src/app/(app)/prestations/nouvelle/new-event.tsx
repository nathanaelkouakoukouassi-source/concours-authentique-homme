'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import type { Client } from '@kliche/contracts'
import { Skeleton } from '@kliche/ui'
import type { PickedClient } from '@/components/client-picker'
import { EventForm } from '@/components/event-form'
import { api } from '@/lib/api'

export function NewEvent() {
  const router = useRouter()
  const params = useSearchParams()
  const clientId = params.get('client')
  const [initialClients, setInitialClients] = useState<PickedClient[] | null>(clientId ? null : [])

  // Depuis une fiche client : le client est déjà ajouté.
  useEffect(() => {
    if (!clientId) return
    api<{ client: Client }>(`/v1/clients/${clientId}`)
      .then(({ client }) => setInitialClients([{ id: client.id, displayName: client.displayName, detail: client.email ?? client.phone, role: '' }]))
      .catch(() => setInitialClients([]))
  }, [clientId])

  if (!initialClients) return <Skeleton className="h-96" />
  return (
    <div className="max-w-3xl">
      <EventForm initialClients={initialClients} onSaved={(event) => router.push(`/prestations/${event.id}`)} onCancel={() => router.back()} />
    </div>
  )
}
