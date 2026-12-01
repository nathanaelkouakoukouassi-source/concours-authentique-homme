'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import { CalendarRange, ChevronRight, Plus } from 'lucide-react'
import { PHOTOGRAPHY_TYPES, type EventSummary } from '@kliche/contracts'
import { Alert, Avatar, Button, Card, Select, Skeleton, buttonClasses, cn } from '@kliche/ui'
import { PageHeader } from '@/components/app-shell'
import { DateBlock, StatusBadge, eventSubtitle } from '@/components/event-bits'
import { SearchField } from '@/components/search-field'
import { useCan } from '@/components/session-context'
import { api, errorMessage } from '@/lib/api'
import { useDebounced } from '@/lib/use-debounced'

type Period = 'upcoming' | 'in_progress' | 'completed' | 'cancelled' | 'all'
interface Page {
  items: EventSummary[]
  nextCursor: string | null
  counts: Record<Period, number>
}

const TABS: { key: Period; label: string }[] = [
  { key: 'upcoming', label: 'À venir' },
  { key: 'in_progress', label: 'En cours' },
  { key: 'completed', label: 'Terminées' },
  { key: 'cancelled', label: 'Annulées' },
  { key: 'all', label: 'Toutes' },
]

export function EventsList() {
  const router = useRouter()
  const params = useSearchParams()
  const canWrite = useCan('events.write')
  const period = (TABS.find((tab) => tab.key === params.get('periode'))?.key ?? 'upcoming') as Period
  const [type, setType] = useState('')
  const [query, setQuery] = useState('')
  const debounced = useDebounced(query.trim())
  const [data, setData] = useState<Page | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loadingMore, setLoadingMore] = useState(false)

  const fetchPage = useCallback(
    (cursor?: string) => {
      const search = new URLSearchParams({ period, limit: '30' })
      if (type) search.set('type', type)
      if (debounced) search.set('q', debounced)
      if (cursor) search.set('cursor', cursor)
      return api<Page>(`/v1/events?${search}`)
    },
    [period, type, debounced],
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
        title="Prestations"
        description="Vos séances, événements et commandes, du premier contact à la livraison."
        action={
          canWrite ? (
            <Link href="/prestations/nouvelle" className={buttonClasses('primary', 'md')}>
              <Plus className="size-4" aria-hidden="true" /> Nouvelle prestation
            </Link>
          ) : null
        }
      >
        <nav aria-label="Périodes" className="-mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
          <ul className="flex min-w-max items-center gap-1.5">
            {TABS.map((tab) => (
              <li key={tab.key}>
                <button
                  type="button"
                  onClick={() => router.replace(`/prestations?periode=${tab.key}`)}
                  aria-current={period === tab.key ? 'page' : undefined}
                  className={cn(
                    'inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition-colors',
                    period === tab.key ? 'border-line-strong bg-surface font-medium text-ink shadow-[var(--shadow-card)]' : 'border-transparent text-muted hover:bg-surface-muted hover:text-ink',
                  )}
                >
                  {period === tab.key ? <span aria-hidden="true" className="size-2 rounded-full bg-success-vivid" /> : null}
                  {tab.label}
                  {data ? <span className="rounded-full bg-surface-muted px-1.5 text-xs text-muted">{data.counts[tab.key]}</span> : null}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <SearchField value={query} onChange={setQuery} label="Rechercher une prestation" placeholder="Rechercher par nom…" />
          <Select aria-label="Filtrer par type" value={type} onChange={(event) => setType(event.target.value)} className="sm:w-56">
            <option value="">Tous les types</option>
            {PHOTOGRAPHY_TYPES.map((item) => (
              <option key={item.key} value={item.key}>
                {item.label}
              </option>
            ))}
          </Select>
        </div>
      </PageHeader>

      {error ? <Alert tone="danger">{error}</Alert> : null}
      {!data && !error ? (
        <div className="space-y-2" aria-busy="true" aria-label="Chargement des prestations">
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton key={index} className="h-[84px]" />
          ))}
        </div>
      ) : null}

      {data && data.items.length === 0 ? (
        <Card dashed className="grid place-items-center gap-3 px-6 py-14 text-center">
          <span aria-hidden="true" className="grid size-12 place-items-center rounded-2xl bg-surface-muted text-muted">
            <CalendarRange className="size-5" />
          </span>
          <p className="font-medium text-ink">{debounced || type ? 'Aucune prestation ne correspond à ces critères.' : 'Aucune prestation dans cette catégorie.'}</p>
          {canWrite && !debounced && !type ? (
            <Link href="/prestations/nouvelle" className={buttonClasses('primary', 'sm')}>
              Créer une prestation
            </Link>
          ) : null}
        </Card>
      ) : null}

      {data && data.items.length > 0 ? (
        <Card className="animate-fade-in overflow-hidden">
          <ul className="divide-y divide-line">
            {data.items.map((event) => (
              <li key={event.id}>
                <Link href={`/prestations/${event.id}`} className="flex items-center gap-4 px-3 py-3 transition-colors hover:bg-surface-muted sm:px-4">
                  <DateBlock date={event.eventDate} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{event.title}</p>
                    <p className="truncate text-[13px] text-muted">{eventSubtitle(event)}</p>
                  </div>
                  <div className="hidden -space-x-2 md:flex" aria-label={`${event.clients.length} client(s)`}>
                    {event.clients.slice(0, 3).map((client) => (
                      <Avatar key={client.id} name={client.displayName} className="size-8 text-[11px]" />
                    ))}
                  </div>
                  <StatusBadge status={event.status} />
                  <ChevronRight className="hidden size-4 shrink-0 text-muted sm:block" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
          {data.nextCursor ? (
            <div className="border-t border-line p-3 text-center">
              <Button variant="soft" size="sm" onClick={more} loading={loadingMore}>
                Afficher plus
              </Button>
            </div>
          ) : null}
        </Card>
      ) : null}
    </>
  )
}
