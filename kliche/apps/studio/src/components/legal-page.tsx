import type { ReactNode } from 'react'
import { Alert } from '@kliche/ui'

export function LegalPage({ title, version, children }: { title: string; version: string; children: ReactNode }) {
  return (
    <article className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight text-ink">{title}</h1>
        <p className="text-sm text-muted">Version du {version}</p>
      </header>
      <Alert tone="warning" title="Version provisoire">
        Ce document décrit le fonctionnement réel de Kliché mais doit être validé par un conseil juridique avant l’ouverture publique du service.
      </Alert>
      <div className="space-y-5 text-sm leading-relaxed text-ink-soft [&_h2]:mt-6 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-ink [&_li]:ml-5 [&_li]:list-disc">
        {children}
      </div>
    </article>
  )
}
