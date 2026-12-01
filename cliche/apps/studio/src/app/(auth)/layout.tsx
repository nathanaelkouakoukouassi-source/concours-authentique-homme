import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'
import { AuthFrame } from '@/components/auth-frame'
import { getServerSession } from '@/lib/server-session'

export default async function AuthLayout({ children }: { children: ReactNode }) {
  if (await getServerSession()) redirect('/')
  return <AuthFrame>{children}</AuthFrame>
}
