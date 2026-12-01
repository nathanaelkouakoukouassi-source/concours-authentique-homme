import type { Metadata } from 'next'
import { Suspense } from 'react'
import { PageHeader } from '@/components/app-shell'
import { Settings } from './settings'

export const metadata: Metadata = { title: 'Paramètres' }

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Paramètres" description="Votre compte, votre profil professionnel, votre studio et votre sécurité." />
      <Suspense>
        <Settings />
      </Suspense>
    </>
  )
}
