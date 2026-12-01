'use client'

import { useRouter } from 'next/navigation'
import { Card, CardBody } from '@kliche/ui'
import { ClientForm } from '@/components/client-form'

export function NewClient() {
  const router = useRouter()
  return (
    <Card className="max-w-3xl">
      <CardBody className="pt-6">
        <ClientForm onSaved={(client) => router.push(`/clients/${client.id}`)} onUseExisting={(candidate) => router.push(`/clients/${candidate.id}`)} />
      </CardBody>
    </Card>
  )
}
