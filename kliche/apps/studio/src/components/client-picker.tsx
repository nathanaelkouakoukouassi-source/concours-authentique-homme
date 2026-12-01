'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { Plus, Search, UserPlus, X } from 'lucide-react'
import type { ClientSummary } from '@kliche/contracts'
import { Avatar, Button, IconButton, Input, cn } from '@kliche/ui'
import { api } from '@/lib/api'
import { useDebounced } from '@/lib/use-debounced'
import { ClientForm } from './client-form'
import { useCan } from './session-context'

export interface PickedClient {
  id: string
  displayName: string
  detail: string | null
  role: string
}

/** Sélection des clients d'une prestation : recherche, création à la volée, rôle de chacun. */
export function ClientPicker({ value, onChange }: { value: PickedClient[]; onChange: (value: PickedClient[]) => void }) {
  const canCreate = useCan('clients.write')
  const [query, setQuery] = useState('')
  const debounced = useDebounced(query.trim())
  const [results, setResults] = useState<ClientSummary[]>([])
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [creating, setCreating] = useState(false)
  const listId = useId()
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    const params = new URLSearchParams({ limit: '8' })
    if (debounced) params.set('q', debounced)
    api<{ items: ClientSummary[] }>(`/v1/clients?${params}`)
      .then((page) => !cancelled && setResults(page.items.filter((item) => !value.some((picked) => picked.id === item.id))))
      .catch(() => !cancelled && setResults([]))
    return () => {
      cancelled = true
    }
  }, [debounced, open, value])
  useEffect(() => setActive(0), [results])
  useEffect(() => {
    const onDown = (event: MouseEvent) => {
      if (box.current && !box.current.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [])

  const add = (client: { id: string; displayName: string; email?: string | null; phone?: string | null }) => {
    if (value.some((picked) => picked.id === client.id)) return
    onChange([...value, { id: client.id, displayName: client.displayName, detail: client.email ?? client.phone ?? null, role: '' }])
    setQuery('')
    setOpen(false)
  }

  return (
    <div className="space-y-3">
      {value.length > 0 ? (
        <ul className="space-y-2">
          {value.map((picked, index) => (
            <li key={picked.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-line p-2.5 sm:flex-nowrap">
              <Avatar name={picked.displayName} className="size-9" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">{picked.displayName}</p>
                {picked.detail ? <p className="truncate text-xs text-muted">{picked.detail}</p> : null}
              </div>
              <Input
                aria-label={`Rôle de ${picked.displayName}`}
                placeholder="Rôle (ex. Mariée)"
                value={picked.role}
                maxLength={60}
                onChange={(event) => onChange(value.map((item, position) => (position === index ? { ...item, role: event.target.value } : item)))}
                className="h-9 w-full sm:w-44"
              />
              <IconButton label={`Retirer ${picked.displayName}`} onClick={() => onChange(value.filter((_, position) => position !== index))}>
                <X className="size-4" aria-hidden="true" />
              </IconButton>
            </li>
          ))}
        </ul>
      ) : null}

      {creating ? (
        <div className="rounded-2xl border border-line bg-surface-muted/60 p-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm font-semibold text-ink">Nouveau client</p>
            <Button variant="ghost" size="sm" onClick={() => setCreating(false)}>
              Fermer
            </Button>
          </div>
          <ClientForm
            compact
            submitLabel="Créer et ajouter"
            onSaved={(client) => {
              add(client)
              setCreating(false)
            }}
            onUseExisting={(candidate) => {
              add(candidate)
              setCreating(false)
            }}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-2 sm:flex-row" ref={box}>
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input
              role="combobox"
              aria-expanded={open}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={open && results[active] ? `${listId}-${results[active].id}` : undefined}
              aria-label="Rechercher un client existant"
              placeholder="Rechercher un client existant…"
              value={query}
              onFocus={() => setOpen(true)}
              onChange={(event) => {
                setQuery(event.target.value)
                setOpen(true)
              }}
              onKeyDown={(event) => {
                if (event.key === 'ArrowDown') {
                  event.preventDefault()
                  setActive((index) => Math.min(index + 1, results.length - 1))
                } else if (event.key === 'ArrowUp') {
                  event.preventDefault()
                  setActive((index) => Math.max(index - 1, 0))
                } else if (event.key === 'Enter' && open && results[active]) {
                  event.preventDefault()
                  add(results[active])
                } else if (event.key === 'Escape') {
                  setOpen(false)
                }
              }}
              className="h-11 w-full rounded-xl border border-line-strong bg-surface pl-10 pr-3 text-sm text-ink placeholder:text-muted focus:border-link focus:outline-none focus:ring-4 focus:ring-link/15"
            />
            {open ? (
              <ul id={listId} role="listbox" aria-label="Clients" className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-2xl border border-line bg-surface p-1.5 shadow-[var(--shadow-float)]">
                {results.length === 0 ? (
                  <li className="px-3 py-3 text-sm text-muted">{debounced ? 'Aucun client trouvé.' : 'Aucun autre client.'}</li>
                ) : (
                  results.map((client, index) => (
                    <li
                      key={client.id}
                      id={`${listId}-${client.id}`}
                      role="option"
                      aria-selected={index === active}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => add(client)}
                      onMouseMove={() => setActive(index)}
                      className={cn('flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2', index === active && 'bg-surface-muted')}
                    >
                      <Avatar name={client.displayName} className="size-8 text-[11px]" />
                      <span className="min-w-0">
                        <span className="block truncate text-sm text-ink">{client.displayName}</span>
                        <span className="block truncate text-xs text-muted">{client.email ?? client.phone ?? '—'}</span>
                      </span>
                      <Plus className="ml-auto size-4 text-muted" aria-hidden="true" />
                    </li>
                  ))
                )}
              </ul>
            ) : null}
          </div>
          {canCreate ? (
            <Button variant="secondary" onClick={() => setCreating(true)} icon={<UserPlus className="size-4" aria-hidden="true" />}>
              Nouveau client
            </Button>
          ) : null}
        </div>
      )}
    </div>
  )
}
