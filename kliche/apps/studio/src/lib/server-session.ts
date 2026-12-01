import 'server-only'
import { cookies } from 'next/headers'
import type { SessionResponse } from '@kliche/contracts'

const apiUrl = (process.env.API_INTERNAL_URL ?? 'http://localhost:4000').replace(/\/$/, '')

/**
 * Lit la session côté serveur (rendu des pages protégées). La décision
 * d'autorisation reste celle de l'API : ici on ne fait que rediriger.
 */
export async function getServerSession(): Promise<SessionResponse | null> {
  const cookieHeader = (await cookies()).toString()
  if (!cookieHeader) return null
  const response = await fetch(`${apiUrl}/v1/auth/session`, {
    headers: { cookie: cookieHeader, accept: 'application/json' },
    cache: 'no-store',
  })
  if (response.status === 401) return null
  if (!response.ok) throw new Error(`API indisponible (${response.status})`)
  return (await response.json()) as SessionResponse
}
