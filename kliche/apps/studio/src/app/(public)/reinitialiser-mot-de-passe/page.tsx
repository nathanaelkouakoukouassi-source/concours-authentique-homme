import type { Metadata } from 'next'
import { AuthHeading } from '@/components/auth-frame'
import { ResetPasswordForm } from './reset-form'

export const metadata: Metadata = { title: 'Nouveau mot de passe' }

export default function ResetPasswordPage() {
  return (
    <>
      <AuthHeading title="Nouveau mot de passe" subtitle="Choisissez un mot de passe que vous n’utilisez nulle part ailleurs. Tous vos appareils seront déconnectés." />
      <ResetPasswordForm />
    </>
  )
}
