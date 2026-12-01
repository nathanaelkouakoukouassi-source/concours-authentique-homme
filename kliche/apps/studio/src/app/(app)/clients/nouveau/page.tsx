import type { Metadata } from 'next'
import { PageHeader } from '@/components/app-shell'
import { NewClient } from './new-client'

export const metadata: Metadata = { title: 'Nouveau client' }

export default function NewClientPage() {
  return (
    <>
      <PageHeader title="Nouveau client" description="Les doublons possibles vous seront signalés avant la création." />
      <NewClient />
    </>
  )
}
