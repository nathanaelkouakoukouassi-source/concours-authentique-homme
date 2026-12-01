'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Code2, LogOut, Menu, Pencil, Search, X } from 'lucide-react'
import { Avatar, IconButton, Logo, Panel, cn } from '@kliche/ui'
import { api } from '@/lib/api'
import type { Theme } from '@/lib/theme'
import { CommandPalette } from './command-palette'
import { NAV_ITEMS } from './navigation'
import { useCan, useSession } from './session-context'
import { ThemeSwitcher } from './theme-switcher'

function useLogout() {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const logout = async () => {
    setPending(true)
    try {
      await api('/v1/auth/logout', { body: {} })
    } finally {
      router.replace('/connexion')
      router.refresh()
    }
  }
  return { logout, pending }
}

function Navigation({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname()
  return (
    <nav aria-label="Navigation principale" className="flex-1 overflow-y-auto py-2">
      <ul className="space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          if (!item.href) {
            return (
              <li key={item.label}>
                <span
                  aria-disabled="true"
                  title={`Disponible en phase ${item.phase}`}
                  className="flex cursor-default items-center gap-3 px-6 py-[6px] text-[13px] text-muted"
                >
                  <Icon className="size-[18px] shrink-0 opacity-70" aria-hidden="true" />
                  <span className="flex-1 truncate">{item.label}</span>
                  <span className="rounded-md bg-surface-muted px-1.5 py-px text-[10px] font-semibold text-muted">
                    <span className="sr-only">Disponible en </span>P{item.phase}
                  </span>
                </span>
              </li>
            )
          }
          const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href)
          return (
            <li key={item.label} className="relative">
              {active ? <span aria-hidden="true" className="absolute inset-y-1.5 left-0 w-[3px] rounded-r-full bg-ink" /> : null}
              <Link
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-3 px-6 py-[6px] text-[13px] transition-colors',
                  active ? 'font-semibold text-ink' : 'text-ink-soft hover:text-ink',
                )}
              >
                <Icon className="size-[18px] shrink-0" aria-hidden="true" />
                {item.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

function Sidebar({ theme, sourceUrl, onNavigate }: { theme: Theme; sourceUrl: string; onNavigate?: () => void }) {
  const session = useSession()
  const canEditStudio = useCan('studio.update')
  const { logout, pending } = useLogout()
  const fullName = `${session.user.firstName} ${session.user.lastName}`
  return (
    <div className="flex h-full flex-col">
      <div className="px-6 pb-3 pt-5">
        <Link href="/" onClick={onNavigate} aria-label="Kliché — tableau de bord" className="inline-flex">
          <Logo className="h-8" />
        </Link>
      </div>

      {session.studio ? (
        <div className="mx-3 mb-1 rounded-2xl bg-surface-muted px-4 py-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted">Studio</p>
              <p className="truncate text-base font-semibold tracking-tight text-ink">{session.studio.name}</p>
            </div>
            {canEditStudio ? (
              <Link href="/parametres?onglet=studio" onClick={onNavigate} aria-label="Modifier le studio" title="Modifier le studio" className="mt-1 grid size-7 place-items-center rounded-lg text-muted hover:bg-surface hover:text-ink">
                <Pencil className="size-3.5" aria-hidden="true" />
              </Link>
            ) : null}
          </div>
          <div className="mt-2.5 flex items-center gap-2">
            <Avatar name={fullName} className="size-7 text-[11px]" />
            <span className="rounded-full bg-surface px-2.5 py-1 text-[11px] font-medium text-ink-soft">{session.studio.role.name}</span>
          </div>
        </div>
      ) : null}

      <Navigation onNavigate={onNavigate} />

      <div className="space-y-2 border-t border-line px-3 pb-3 pt-3">
        <ThemeSwitcher initial={theme} />
        <div className="flex items-center gap-3 rounded-2xl px-2 py-1.5">
          <Avatar name={fullName} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-ink">{fullName}</p>
            <p className="truncate text-xs text-muted">{session.user.email}</p>
          </div>
          <IconButton label="Se déconnecter" onClick={logout} disabled={pending}>
            <LogOut className="size-4" aria-hidden="true" />
          </IconButton>
        </div>
        <a href={sourceUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 px-2 text-[11px] text-muted hover:text-ink">
          <Code2 className="size-3.5" aria-hidden="true" />
          Code source · logiciel libre AGPL
        </a>
      </div>
    </div>
  )
}

export function AppShell({ theme, sourceUrl, children }: { theme: Theme; sourceUrl: string; children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const searchTrigger = useRef<HTMLButtonElement>(null)
  const pathname = usePathname()
  const session = useSession()
  const pageTitle =
    NAV_ITEMS.find((item) => item.href && (item.href === '/' ? pathname === '/' : pathname.startsWith(item.href)))?.label ?? 'Kliché'

  useEffect(() => setMenuOpen(false), [pathname])
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearchOpen(true)
      }
      if (event.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const setSearch = useCallback((open: boolean) => {
    setSearchOpen(open)
    if (!open) searchTrigger.current?.focus()
  }, [])

  return (
    <div className="min-h-dvh p-2.5 sm:p-4 lg:grid lg:grid-cols-[268px_minmax(0,1fr)] lg:gap-4 lg:p-5">
      <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-xl focus:bg-surface focus:px-3 focus:py-2 focus:text-sm">
        Aller au contenu
      </a>

      <aside className="sticky top-5 hidden h-[calc(100dvh-40px)] lg:block">
        <Panel className="h-full overflow-hidden">
          <Sidebar theme={theme} sourceUrl={sourceUrl} />
        </Panel>
      </aside>

      <Panel className="min-h-[calc(100dvh-20px)] min-w-0 sm:min-h-[calc(100dvh-32px)] lg:min-h-[calc(100dvh-40px)]">
        <header className="flex h-16 items-center gap-3 border-b border-line px-3 sm:px-5 lg:px-7">
          <IconButton label="Ouvrir le menu" className="lg:hidden" aria-expanded={menuOpen} aria-controls="menu-mobile" onClick={() => setMenuOpen(true)}>
            <Menu className="size-5" aria-hidden="true" />
          </IconButton>
          <Link href="/" aria-label="Kliché — tableau de bord" className="lg:hidden">
            <Logo className="h-7" withIcon={false} />
          </Link>
          <p className="hidden min-w-0 shrink-0 text-[13px] text-muted lg:block lg:w-48">
            <span className="text-muted">Studio</span>
            <span aria-hidden="true" className="mx-1.5 text-line-strong">/</span>
            <span className="font-medium text-ink">{pageTitle}</span>
          </p>
          <div className="flex flex-1 justify-end md:justify-center">
            <button
              ref={searchTrigger}
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-haspopup="dialog"
              aria-label="Rechercher (Ctrl + K)"
              className="flex h-10 items-center gap-2.5 rounded-full bg-surface-muted px-3 text-sm text-muted transition-colors hover:text-ink md:w-full md:max-w-md md:px-4"
            >
              <Search className="size-4 shrink-0" aria-hidden="true" />
              <span className="hidden flex-1 text-left md:inline">Rechercher une page, un réglage…</span>
              <kbd className="hidden rounded-md border border-line-strong bg-surface px-1.5 text-[11px] md:inline">Ctrl K</kbd>
            </button>
          </div>
          <div className="hidden justify-end lg:flex lg:w-48">
            <Link href="/parametres?onglet=profil" aria-label="Mon profil" title="Mon profil" className="rounded-full">
              <Avatar name={`${session.user.firstName} ${session.user.lastName}`} />
            </Link>
          </div>
        </header>
        <main id="contenu" tabIndex={-1} className="px-4 pb-10 pt-6 outline-none sm:px-6 lg:px-8 lg:pt-8">
          {children}
        </main>
      </Panel>

      {menuOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu" id="menu-mobile">
          <button type="button" className="absolute inset-0 animate-fade-in bg-ink/30" aria-label="Fermer le menu" onClick={() => setMenuOpen(false)} />
          <div className="absolute inset-y-2 left-2 w-[min(86vw,300px)] animate-rise-in overflow-hidden rounded-[var(--radius-panel)] bg-surface shadow-[var(--shadow-float)]">
            <IconButton label="Fermer le menu" className="absolute right-3 top-5 z-10" onClick={() => setMenuOpen(false)}>
              <X className="size-5" aria-hidden="true" />
            </IconButton>
            <Sidebar theme={theme} sourceUrl={sourceUrl} onNavigate={() => setMenuOpen(false)} />
          </div>
        </div>
      ) : null}

      <CommandPalette open={searchOpen} onOpenChange={setSearch} />
    </div>
  )
}

/** En-tête de page : titre, description, actions, puis puces d'état et onglets. */
export function PageHeader({ title, description, action, children }: { title: string; description?: ReactNode; action?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-7 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-[28px]">{title}</h1>
          {description ? <p className="text-sm text-muted">{description}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </div>
  )
}
