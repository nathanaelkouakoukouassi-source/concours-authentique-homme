import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'
import { SessionProvider } from '@/components/session-context'
import { getServerSession } from '@/lib/server-session'

export default async function OnboardingLayout({ children }: { children: ReactNode }) {
  const session = await getServerSession()
  if (!session) redirect('/connexion?suite=/bienvenue')
  if (!session.studio) redirect('/')
  return <SessionProvider session={session}>{children}</SessionProvider>
}
