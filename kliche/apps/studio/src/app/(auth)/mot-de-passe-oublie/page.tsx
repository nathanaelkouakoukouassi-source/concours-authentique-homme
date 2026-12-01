import type { Metadata } from 'next'
import { AuthHeading } from '@/components/auth-frame'
import { ForgotPasswordForm } from './forgot-form'

export const metadata: Metadata = { title: 'Mot de passe oublié' }

export default function ForgotPasswordPage() {
  return (
    <>
      <AuthHeading title="Mot de passe oublié" subtitle="Indiquez l’adresse de votre compte : nous vous enverrons un lien pour choisir un nouveau mot de passe." />
      <ForgotPasswordForm />
    </>
  )
}
