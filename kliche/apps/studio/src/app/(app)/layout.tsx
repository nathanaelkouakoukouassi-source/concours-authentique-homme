import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'
import { AppShell } from '@/components/app-shell'
import { SessionProvider } from '@/components/session-context'
import { sourceCodeUrl } from '@/lib/runtime-config'
import { getServerSession } from '@/lib/server-session'
import { THEME_COOKIE, parseTheme } from '@/lib/theme'

export default async function AppLayout({ children }: { children: ReactNode }) {
  const session = await getServerSession()
  if (!session) redirect('/connexion')
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value)
  return (
    <SessionProvider session={session}>
      <AppShell theme={theme} sourceUrl={sourceCodeUrl()}>
        {children}
      </AppShell>
    </SessionProvider>
  )
}
