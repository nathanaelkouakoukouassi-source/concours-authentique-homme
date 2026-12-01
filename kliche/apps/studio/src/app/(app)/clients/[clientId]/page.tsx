import type { Metadata } from 'next'
import { ClientDetail } from './client-detail'

export const metadata: Metadata = { title: 'Fiche client' }

export default async function ClientPage({ params }: { params: Promise<{ clientId: string }> }) {
  const { clientId } = await params
  return <ClientDetail clientId={clientId} />
}
