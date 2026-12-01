import type { Metadata } from 'next'
import { Suspense } from 'react'
import { EventsList } from './events-list'

export const metadata: Metadata = { title: 'Prestations' }

export default function EventsPage() {
  return (
    <Suspense>
      <EventsList />
    </Suspense>
  )
}
