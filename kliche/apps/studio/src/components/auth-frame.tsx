import Link from 'next/link'
import type { ReactNode } from 'react'
import { KlicheIcon, KlicheWordmark, Logo, Panel } from '@kliche/ui'
import { sourceCodeUrl } from '@/lib/runtime-config'

const pillars = [
  { title: 'Importer et organiser', text: 'Prestations, clients et photos réunis dans un seul espace.' },
  { title: 'Faire sélectionner', text: 'Vos clients choisissent leurs photos depuis leur téléphone, sans compte.' },
  { title: 'Retoucher et livrer', text: 'Suivi des retouches et galeries finales élégantes et sécurisées.' },
]

/** Écrans d'accès : un panneau flottant sur le fond Kliché, marque à gauche, formulaire à droite. */
export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh place-items-center p-2.5 sm:p-6">
      <Panel className="grid w-full max-w-[1120px] overflow-hidden lg:min-h-[680px] lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <aside className="relative m-2.5 hidden flex-col justify-between overflow-hidden rounded-[22px] bg-[#151715] p-10 text-white lg:flex">
          <div aria-hidden="true" className="pointer-events-none absolute -right-28 -top-28 size-[380px] rounded-full bg-[#e1252f]/25 blur-3xl" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 -left-20 size-[340px] rounded-full bg-[#b8daad]/12 blur-3xl" />
          <Link href="/" className="relative flex w-fit items-center gap-3" aria-label="Kliché">
            <KlicheIcon className="size-11" />
            <KlicheWordmark className="h-8 w-auto text-white" title="" />
          </Link>
          <div className="relative space-y-9">
            <p className="max-w-sm text-[32px] font-semibold leading-[1.15] tracking-tight">Du déclenchement à la livraison, chaque image trouve sa place.</p>
            <ul className="space-y-4">
              {pillars.map((pillar) => (
                <li key={pillar.title} className="flex gap-3.5 rounded-2xl bg-white/[0.06] p-4">
                  <span aria-hidden="true" className="mt-1.5 size-2 shrink-0 rounded-full bg-[#ff4b53]" />
                  <span>
                    <span className="block text-sm font-semibold">{pillar.title}</span>
                    <span className="text-[13px] text-white/65">{pillar.text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <p className="relative text-xs text-white/50">
            une solution <span className="font-semibold tracking-wider text-white/80">DANAEL SOLUTIONS</span>
          </p>
        </aside>
        <main className="flex flex-col px-5 py-7 sm:px-10 lg:px-14 lg:py-10">
          <Link href="/" className="mb-8 w-fit lg:hidden" aria-label="Kliché">
            <Logo className="h-9" />
          </Link>
          <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center">{children}</div>
          <footer className="mx-auto mt-8 flex w-full max-w-[420px] flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
            <Link href="/conditions" className="hover:text-ink">Conditions d’utilisation</Link>
            <Link href="/confidentialite" className="hover:text-ink">Confidentialité</Link>
            <a href={sourceCodeUrl()} target="_blank" rel="noreferrer" className="hover:text-ink">Code source (AGPL)</a>
            <span className="lg:hidden">une solution Danael Solutions</span>
          </footer>
        </main>
      </Panel>
    </div>
  )
}

export function AuthHeading({ title, subtitle }: { title: string; subtitle?: ReactNode }) {
  return (
    <div className="mb-8 space-y-2">
      <h1 className="text-[28px] font-semibold tracking-tight text-ink">{title}</h1>
      {subtitle ? <p className="text-sm text-muted">{subtitle}</p> : null}
    </div>
  )
}
