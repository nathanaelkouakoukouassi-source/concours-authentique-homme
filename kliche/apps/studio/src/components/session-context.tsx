'use client'

import { createContext, useContext, type ReactNode } from 'react'
import type { SessionResponse } from '@kliche/contracts'
import { hasPermission, type StudioPermission } from '@kliche/permissions'

const SessionContext = createContext<SessionResponse | null>(null)

export function SessionProvider({ session, children }: { session: SessionResponse; children: ReactNode }) {
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>
}

export function useSession(): SessionResponse {
  const session = useContext(SessionContext)
  if (!session) throw new Error('useSession doit être utilisé sous SessionProvider')
  return session
}

/** Pour adapter l'interface uniquement : l'API vérifie elle-même chaque permission. */
export function useCan(permission: StudioPermission): boolean {
  return hasPermission(useSession().permissions, permission)
}
