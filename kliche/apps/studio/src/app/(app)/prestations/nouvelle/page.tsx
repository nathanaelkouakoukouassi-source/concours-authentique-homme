import type { Metadata } from 'next'
import { Suspense } from 'react'
import { PageHeader } from '@/components/app-shell'
import { NewEvent } from './new-event'

export const metadata: Metadata = { title: 'Nouvelle prestation' }

export default function NewEventPage() {
  return (
    <>
      <PageHeader title="Nouvelle prestation" description="Seuls le nom, le type et la date sont obligatoires." />
      <Suspense>
        <NewEvent />
      </Suspense>
    </>
  )
}
