import type { Metadata } from 'next'
import { EventDetail } from './event-detail'

export const metadata: Metadata = { title: 'Prestation' }

export default async function EventPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params
  return <EventDetail eventId={eventId} />
}
