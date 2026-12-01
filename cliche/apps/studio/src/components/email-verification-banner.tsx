'use client'

import { useState } from 'react'
import { Alert, Button } from '@cliche/ui'
import { api, errorMessage } from '@/lib/api'

export function EmailVerificationBanner({ email }: { email: string }) {
  const [state, setState] = useState<{ status: 'idle' | 'sending' | 'sent' } | { status: 'error'; message: string }>({ status: 'idle' })
  const resend = async () => {
    setState({ status: 'sending' })
    try {
      await api('/v1/auth/email/resend', { body: {} })
      setState({ status: 'sent' })
    } catch (error) {
      setState({ status: 'error', message: errorMessage(error) })
    }
  }
  return (
    <Alert
      tone={state.status === 'error' ? 'danger' : 'warning'}
      title="Confirmez votre adresse email"
      action={
        state.status === 'sent' ? null : (
          <Button size="sm" variant="secondary" onClick={resend} loading={state.status === 'sending'}>
            Renvoyer l’email
          </Button>
        )
      }
    >
      {state.status === 'sent'
        ? `Un nouveau lien vient d’être envoyé à ${email}. Il est valable 48 heures.`
        : state.status === 'error'
          ? state.message
          : `Un lien de confirmation a été envoyé à ${email}. Confirmer votre adresse sécurise votre compte.`}
    </Alert>
  )
}
