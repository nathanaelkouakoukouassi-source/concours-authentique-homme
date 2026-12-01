import Link from 'next/link'
import type { ReactNode } from 'react'
import { Logo } from '@cliche/ui'

const pillars = [
  { title: 'Importer et organiser', text: 'Vos prestations, vos clients et vos photos réunis dans un seul espace.' },
  { title: 'Faire sélectionner', text: 'Vos clients choisissent leurs photos depuis leur téléphone, sans créer de compte.' },
  { title: 'Retoucher et livrer', text: 'Suivez chaque retouche et livrez des galeries élégantes et sécurisées.' },
]

/** Mise en page des écrans d'accès : panneau de marque + formulaire. */
export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-start">
      <aside className="relative hidden overflow-hidden bg-ink text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:justify-between lg:p-14">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="absolute -right-24 top-24 size-[420px] rounded-full bg-accent/25 blur-3xl" />
          <div className="absolute -left-10 bottom-10 size-[300px] rounded-full bg-[#e8d9c4]/10 blur-3xl" />
          <div className="absolute inset-6 rounded-[28px] border border-white/10" />
        </div>
        <Link href="/" className="relative w-fit">
          <Logo tone="light" />
        </Link>
        <div className="relative max-w-md space-y-10">
          <p className="font-display text-4xl leading-tight">
            Du déclenchement à la livraison, chaque image trouve sa place.
          </p>
          <ul className="space-y-5">
            {pillars.map((pillar) => (
              <li key={pillar.title} className="flex gap-4">
                <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" />
                <span>
                  <span className="block font-medium">{pillar.title}</span>
                  <span className="text-sm text-white/65">{pillar.text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-white/45">Cliché Studio — l’espace de travail des photographes.</p>
      </aside>
      <main className="flex min-h-dvh flex-col px-4 py-8 sm:px-8 lg:px-16">
        <Link href="/" className="mb-10 w-fit lg:hidden">
          <Logo />
        </Link>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center pb-10">{children}</div>
        <footer className="mx-auto flex w-full max-w-md flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
          <Link href="/conditions" className="hover:text-ink">Conditions d’utilisation</Link>
          <Link href="/confidentialite" className="hover:text-ink">Confidentialité</Link>
        </footer>
      </main>
    </div>
  )
}

export function AuthHeading({ title, subtitle }: { title: string; subtitle?: ReactNode }) {
  return (
    <div className="mb-8 space-y-2">
      <h1 className="font-display text-3xl text-ink">{title}</h1>
      {subtitle ? <p className="text-sm text-muted">{subtitle}</p> : null}
    </div>
  )
}
