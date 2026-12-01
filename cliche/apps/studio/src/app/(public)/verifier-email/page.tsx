import type { Metadata } from 'next'
import { VerifyEmail } from './verify-email'

export const metadata: Metadata = { title: 'Confirmation de l’adresse email' }

export default function VerifyEmailPage() {
  return <VerifyEmail />
}
