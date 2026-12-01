'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { ChevronRight, Mail, Phone, Plus, Users } from 'lucide-react'
import type { ClientSummary } from '@kliche/contracts'
import { Alert, Avatar, Button, Card, SegmentedControl, Skeleton, buttonClasses } from '@kliche/ui'
import { PageHeader } from '@/components/app-shell'
import { SearchField } from '@/components/search-field'
import { useCan } from '@/components/session-context'
import { api, errorMessage } from '@/lib/api'
import { formatEventDate } from '@/lib/dates'
import { useDebounced } from '@/lib/use-debounced'

interface Page {
  items: ClientSummary[]
  nextCursor: string | null
  total: number
}

export function ClientsList() {
  const canWrite = useCan('clients.write')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<'name' | 'recent'>('name')
  const debounced = useDebounced(query.trim())
  const [data, setData] = useState<Page | null>(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchPage = useCallback(
    (cursor?: string) => {
      const params = new URLSearchParams({ sort, limit: '30' })
      if (debounced) params.set('q', debounced)
      if (cursor) params.set('cursor', cursor)
      return api<Page>(`/v1/clients?${params}`)
    },
    [debounced, sort],
  )

  useEffect(() => {
    let cancelled = false
    setError(null)
    fetchPage()
      .then((page) => !cancelled && setData(page))
      .catch((reason: unknown) => !cancelled && setError(errorMessage(reason)))
    return () => {
      cancelled = true
    }
  }, [fetchPage])

  const more = async () => {
    if (!data?.nextCursor) return
    setLoadingMore(true)
    try {
      const page = await fetchPage(data.nextCursor)
      setData({ ...page, items: [...data.items, ...page.items] })
    } catch (reason) {
      setError(errorMessage(reason))
    } finally {
      setLoadingMore(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Clients"
        description={data ? `${data.total} client${data.total > 1 ? 's' : ''}${debounced ? ' correspondant à la recherche' : ''}` : 'Votre base clients'}
        action={
          canWrite ? (
            <Link href="/clients/nouveau" className={buttonClasses('primary', 'md')}>
              <Plus className="size-4" aria-hidden="true" /> Nouveau client
            </Link>
          ) : null
        }
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <SearchField value={query} onChange={setQuery} label="Rechercher un client" placeholder="Nom, email ou téléphone…" />
          <SegmentedControl
            label="Trier les clients"
            value={sort}
            onChange={setSort}
            className="w-full sm:w-56"
            options={[
              { value: 'name', label: 'Par nom' },
              { value: 'recent', label: 'Plus récents' },
            ]}
          />
        </div>
      </PageHeader>

      {error ? <Alert tone="danger">{error}</Alert> : null}

      {!data && !error ? (
        <div className="space-y-2" aria-busy="true" aria-label="Chargement des clients">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-[72px]" />
          ))}
        </div>
      ) : null}

      {data && data.items.length === 0 ? (
        <Card dashed className="grid place-items-center gap-3 px-6 py-14 text-center">
          <span aria-hidden="true" className="grid size-12 place-items-center rounded-2xl bg-surface-muted text-muted">
            <Users className="size-5" />
          </span>
          <p className="font-medium text-ink">{debounced ? 'Aucun client ne correspond à cette recherche.' : 'Aucun client pour le moment.'}</p>
          {!debounced && canWrite ? (
            <Link href="/clients/nouveau" className={buttonClasses('primary', 'sm')}>
              Ajouter mon premier client
            </Link>
          ) : null}
        </Card>
      ) : null}

      {data && data.items.length > 0 ? (
        <Card className="animate-fade-in overflow-hidden">
          <ul className="divide-y divide-line">
            {data.items.map((client) => (
              <li key={client.id}>
                <Link href={`/clients/${client.id}`} className="flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-surface-muted sm:px-5">
                  <Avatar name={client.displayName} className="size-10" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{client.displayName}</p>
                    <p className="flex flex-wrap gap-x-4 gap-y-0.5 text-[13px] text-muted">
                      {client.email ? (
                        <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                          <Mail className="size-3.5 shrink-0" aria-hidden="true" />
                          {client.email}
                        </span>
                      ) : null}
                      {client.phone ? (
                        <span className="inline-flex items-center gap-1.5">
                          <Phone className="size-3.5 shrink-0" aria-hidden="true" />
                          {client.phone}
                        </span>
                      ) : null}
                      {!client.email && !client.phone ? <span>Aucun contact renseigné</span> : null}
                    </p>
                  </div>
                  <div className="hidden text-right text-[13px] sm:block">
                    <p className="font-medium text-ink">
                      {client.eventCount} prestation{client.eventCount > 1 ? 's' : ''}
                    </p>
                    <p className="text-muted">{client.lastEventDate ? `Dernière : ${formatEventDate(client.lastEventDate, 'short')}` : client.city ?? '—'}</p>
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
          {data.nextCursor ? (
            <div className="border-t border-line p-3 text-center">
              <Button variant="soft" size="sm" onClick={more} loading={loadingMore}>
                Afficher plus de clients
              </Button>
            </div>
          ) : null}
        </Card>
      ) : null}
    </>
  )
}
