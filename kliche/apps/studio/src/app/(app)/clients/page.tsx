import type { Metadata } from 'next'
import { ClientsList } from './clients-list'

export const metadata: Metadata = { title: 'Clients' }

export default function ClientsPage() {
  return <ClientsList />
}
