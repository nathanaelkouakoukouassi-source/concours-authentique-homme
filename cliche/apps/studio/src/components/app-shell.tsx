'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState, type ReactNode } from 'react'
import { LogOut, Menu, X } from 'lucide-react'
import { Logo, cn } from '@cliche/ui'
import { api } from '@/lib/api'
import { NAV_ITEMS } from './navigation'
import { useSession } from './session-context'

function Navigation({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname()
  return (
    <nav aria-label="Navigation principale" className="flex-1 overflow-y-auto px-3 py-4">
      <ul className="space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          if (!item.href) {
            return (
              <li key={item.label}>
                <span
                  aria-disabled="true"
                  title={`Disponible en phase ${item.phase}`}
                  className="flex cursor-default items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted/70"
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  <span className="flex-1 truncate">{item.label}</span>
                  <span className="rounded-full bg-sand px-1.5 py-px text-[10px] font-medium text-muted">
                    <span className="sr-only">Disponible en </span>P{item.phase}
                  </span>
                </span>
              </li>
            )
          }
          const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href)
          return (
            <li key={item.label}>
              <Link
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  active ? 'bg-ink text-white' : 'text-ink-soft hover:bg-sand hover:text-ink',
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                {item.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

function Account() {
  const session = useSession()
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
  const initials = `${session.user.firstName[0] ?? ''}${session.user.lastName[0] ?? ''}`.toUpperCase()
  return (
    <div className="border-t border-line p-3">
      <div className="flex items-center gap-3 rounded-lg px-2 py-2">
        <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-semibold text-accent-strong">
          {initials}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-ink">
            {session.user.firstName} {session.user.lastName}
          </p>
          <p className="truncate text-xs text-muted">{session.studio ? `${session.studio.name} · ${session.studio.role.name}` : 'Aucun studio'}</p>
        </div>
        <button
          type="button"
          onClick={logout}
          disabled={pending}
          className="grid size-9 place-items-center rounded-lg text-muted hover:bg-sand hover:text-ink"
          aria-label="Se déconnecter"
          title="Se déconnecter"
        >
          <LogOut className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

export function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
      <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2 focus:text-sm">
        Aller au contenu
      </a>

      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface lg:flex">
        <div className="px-6 pb-2 pt-6">
          <Link href="/" aria-label="Cliché — tableau de bord">
            <Logo />
          </Link>
        </div>
        <Navigation />
        <Account />
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-surface/95 px-4 backdrop-blur lg:hidden">
        <Link href="/" aria-label="Cliché — tableau de bord">
          <Logo className="[&_span]:text-lg" />
        </Link>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="grid size-10 place-items-center rounded-lg text-ink hover:bg-sand"
          aria-label="Ouvrir le menu"
          aria-expanded={open}
          aria-controls="menu-mobile"
        >
          <Menu className="size-5" aria-hidden="true" />
        </button>
      </header>

      {open ? (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu" id="menu-mobile">
          <button type="button" className="absolute inset-0 bg-ink/40" aria-label="Fermer le menu" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-[min(86vw,320px)] flex-col bg-surface shadow-xl">
            <div className="flex h-14 items-center justify-between px-4">
              <Logo className="[&_span]:text-lg" />
              <button type="button" onClick={() => setOpen(false)} className="grid size-10 place-items-center rounded-lg hover:bg-sand" aria-label="Fermer le menu">
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
            <Navigation onNavigate={() => setOpen(false)} />
            <Account />
          </div>
        </div>
      ) : null}

      <main id="contenu" className="min-w-0 px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  )
}

export function PageHeader({ title, description, action }: { title: string; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="space-y-1.5">
        <h1 className="font-display text-3xl text-ink sm:text-[2.1rem]">{title}</h1>
        {description ? <p className="text-sm text-muted">{description}</p> : null}
      </div>
      {action}
    </div>
  )
}
