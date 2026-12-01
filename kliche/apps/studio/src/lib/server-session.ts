import 'server-only'
import { cookies } from 'next/headers'
import type { SessionResponse } from '@kliche/contracts'
import { apiBaseUrl } from './runtime-config'


/**
 * Lit la session côté serveur (rendu des pages protégées). La décision
 * d'autorisation reste celle de l'API : ici on ne fait que rediriger.
 */
export async function getServerSession(): Promise<SessionResponse | null> {
  const cookieHeader = (await cookies()).toString()
  if (!cookieHeader) return null
  const response = await fetch(`${apiBaseUrl()}/v1/auth/session`, {
    headers: { cookie: cookieHeader, accept: 'application/json' },
    cache: 'no-store',
  })
  if (response.status === 401) return null
  if (!response.ok) throw new Error(`API indisponible (${response.status})`)
  return (await response.json()) as SessionResponse
}
