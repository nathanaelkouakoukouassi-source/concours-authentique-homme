import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { AuthHeading } from '@/components/auth-frame'
import { LoginForm } from './login-form'

export const metadata: Metadata = { title: 'Connexion' }

export default function LoginPage() {
  return (
    <>
      <AuthHeading
        title="Bon retour"
        subtitle={
          <>
            Pas encore de compte ?{' '}
            <Link href="/inscription" className="font-medium text-accent hover:underline">
              Créer mon espace photographe
            </Link>
          </>
        }
      />
      <Suspense>
        <LoginForm />
      </Suspense>
    </>
  )
}
