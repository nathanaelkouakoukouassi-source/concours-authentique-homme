'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { ArrowRight, Search } from 'lucide-react'
import { cn } from '@kliche/ui'
import { api } from '@/lib/api'
import { applyTheme } from '@/lib/theme-client'
import { NAV_ITEMS } from './navigation'

interface Command {
  id: string
  group: 'Pages' | 'Paramètres' | 'Actions'
  label: string
  hint?: string
  keywords?: string
  run: () => void | Promise<void>
}

const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

/**
 * Recherche globale (Ctrl/⌘ + K) : pages, réglages et actions disponibles.
 * Seules des destinations et actions réellement disponibles y figurent ; les
 * modules suivants (clients, galeries…) y seront ajoutés à leur livraison.
 */
export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const listId = useId()

  const go = useCallback((href: string) => () => router.push(href), [router])
  const commands = useMemo<Command[]>(
    () => [
      ...NAV_ITEMS.filter((item) => item.href).map((item) => ({ id: `page-${item.href}`, group: 'Pages' as const, label: item.label, run: go(item.href!) })),
      { id: 'onboarding', group: 'Pages', label: 'Configuration de l’espace', keywords: 'onboarding bienvenue', run: go('/bienvenue') },
      { id: 'new-event', group: 'Actions', label: 'Nouvelle prestation', keywords: 'creer seance evenement mariage', run: go('/prestations/nouvelle') },
      { id: 'new-client', group: 'Actions', label: 'Ajouter un client', keywords: 'creer nouveau contact', run: go('/clients/nouveau') },
      { id: 'profil', group: 'Paramètres', label: 'Profil professionnel', hint: 'Paramètres', keywords: 'bio instagram site', run: go('/parametres?onglet=profil') },
      { id: 'studio', group: 'Paramètres', label: 'Informations du studio', hint: 'Paramètres', keywords: 'adresse ville pays', run: go('/parametres?onglet=studio') },
      { id: 'prefs', group: 'Paramètres', label: 'Préférences et réglages des galeries', hint: 'Paramètres', keywords: 'fuseau horaire filigrane expiration', run: go('/parametres?onglet=preferences') },
      { id: 'secu', group: 'Paramètres', label: 'Sécurité et appareils connectés', hint: 'Paramètres', keywords: 'session appareil', run: go('/parametres?onglet=securite') },
      { id: 'password', group: 'Actions', label: 'Changer mon mot de passe', keywords: 'securite', run: go('/parametres?onglet=securite') },
      { id: 'light', group: 'Actions', label: 'Thème clair', keywords: 'apparence couleur', run: () => applyTheme('light') },
      { id: 'dark', group: 'Actions', label: 'Thème sombre', keywords: 'apparence nuit', run: () => applyTheme('dark') },
      { id: 'system', group: 'Actions', label: 'Thème automatique (appareil)', keywords: 'apparence systeme', run: () => applyTheme('system') },
      {
        id: 'logout',
        group: 'Actions',
        label: 'Se déconnecter',
        keywords: 'deconnexion quitter',
        run: async () => {
          await api('/v1/auth/logout', { body: {} }).catch(() => undefined)
          router.replace('/connexion')
          router.refresh()
        },
      },
    ],
    [go, router],
  )

  const results = useMemo(() => {
    const order = ['Pages', 'Paramètres', 'Actions']
    const needle = normalize(query.trim())
    const matching = needle ? commands.filter((command) => normalize(`${command.label} ${command.keywords ?? ''} ${command.hint ?? ''}`).includes(needle)) : commands
    return [...matching].sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group))
  }, [commands, query])

  useEffect(() => {
    if (open) {
      setQuery('')
      setActive(0)
      requestAnimationFrame(() => input.current?.focus())
    }
  }, [open])
  useEffect(() => setActive(0), [query])

  if (!open) return null

  const close = () => onOpenChange(false)
  const runAt = async (index: number) => {
    const command = results[index]
    if (!command) return
    close()
    await command.run()
  }
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((value) => Math.min(value + 1, results.length - 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((value) => Math.max(value - 1, 0))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      void runAt(active)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      close()
    } else if (event.key === 'Tab') {
      // Le focus reste dans la recherche tant qu'elle est ouverte.
      event.preventDefault()
    }
  }

  let lastGroup: string | null = null
  return (
    <div className="fixed inset-0 z-50 grid items-start justify-items-center px-4 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Recherche">
      <button type="button" aria-label="Fermer la recherche" className="absolute inset-0 animate-fade-in bg-ink/25 backdrop-blur-[2px]" onClick={close} />
      <div className="relative w-full max-w-xl animate-rise-in overflow-hidden rounded-3xl border border-line bg-surface shadow-[var(--shadow-float)]">
        <div className="flex items-center gap-3 border-b border-line px-5">
          <Search className="size-4 text-muted" aria-hidden="true" />
          <input
            ref={input}
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={results[active] ? `${listId}-${results[active].id}` : undefined}
            aria-autocomplete="list"
            aria-label="Rechercher une page, un réglage ou une action"
            placeholder="Rechercher une page, un réglage ou une action…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onKeyDown}
            className="h-14 flex-1 bg-transparent text-[15px] text-ink placeholder:text-muted focus:outline-none"
          />
          <kbd className="rounded-md border border-line px-1.5 py-0.5 text-[11px] text-muted">Échap</kbd>
        </div>
        <ul id={listId} role="listbox" aria-label="Résultats" className="max-h-[50vh] overflow-y-auto p-2">
          {results.length === 0 ? <li className="px-3 py-6 text-center text-sm text-muted">Aucun résultat pour « {query} »</li> : null}
          {results.map((command, index) => {
            const header = command.group !== lastGroup ? command.group : null
            lastGroup = command.group
            return (
              <li key={command.id} role="presentation">
                {header ? <p className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wider text-muted">{header}</p> : null}
                <div
                  id={`${listId}-${command.id}`}
                  role="option"
                  aria-selected={index === active}
                  onMouseMove={() => setActive(index)}
                  onClick={() => void runAt(index)}
                  className={cn(
                    'flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm',
                    index === active ? 'bg-surface-muted text-ink' : 'text-ink-soft',
                  )}
                >
                  <span>{command.label}</span>
                  <span className="flex items-center gap-2 text-xs text-muted">
                    {command.hint}
                    {index === active ? <ArrowRight className="size-3.5" aria-hidden="true" /> : null}
                  </span>
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
