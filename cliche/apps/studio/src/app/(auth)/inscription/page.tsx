import type { Metadata } from 'next'
import Link from 'next/link'
import { AuthHeading } from '@/components/auth-frame'
import { RegisterForm } from './register-form'

export const metadata: Metadata = { title: 'Créer un compte' }

export default function RegisterPage() {
  return (
    <>
      <AuthHeading
        title="Créer votre espace"
        subtitle={
          <>
            Déjà inscrit ?{' '}
            <Link href="/connexion" className="font-medium text-accent hover:underline">
              Se connecter
            </Link>
          </>
        }
      />
      <RegisterForm />
    </>
  )
}
