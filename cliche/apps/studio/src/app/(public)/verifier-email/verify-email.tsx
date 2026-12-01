'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Alert, Spinner, buttonClasses } from '@cliche/ui'
import { AuthHeading } from '@/components/auth-frame'
import { ApiError, api } from '@/lib/api'
import { once, useHashToken } from '@/lib/use-hash-token'

type State = { status: 'pending' } | { status: 'success'; email: string } | { status: 'error'; code: string; message: string }

export function VerifyEmail() {
  const token = useHashToken()
  const [state, setState] = useState<State>({ status: 'pending' })

  useEffect(() => {
    if (token === undefined) return
    if (token === null) {
      setState({ status: 'error', code: 'TOKEN_INVALID', message: 'Ce lien est incomplet. Ouvrez le lien reçu par email.' })
      return
    }
    once(`verify:${token}`, () => api<{ ok: true; email: string }>('/v1/auth/email/verify', { body: { token } }))
      .then((result) => setState({ status: 'success', email: result.email }))
      .catch((error: unknown) =>
        setState({
          status: 'error',
          code: error instanceof ApiError ? error.code : 'INTERNAL_ERROR',
          message: error instanceof ApiError ? error.message : 'Une erreur inattendue est survenue.',
        }),
      )
  }, [token])

  if (state.status === 'pending') {
    return (
      <div className="flex items-center gap-3 text-muted" role="status">
        <Spinner className="size-5" /> Confirmation de votre adresse…
      </div>
    )
  }

  if (state.status === 'success') {
    return (
      <>
        <AuthHeading title="Adresse confirmée" />
        <div className="space-y-6">
          <Alert tone="success">
            L’adresse <strong>{state.email}</strong> est confirmée. Votre compte est sécurisé.
          </Alert>
          <Link href="/" className={buttonClasses('primary', 'lg', 'w-full')}>
            Accéder à mon espace
          </Link>
        </div>
      </>
    )
  }

  return (
    <>
      <AuthHeading title="Lien non valide" />
      <div className="space-y-6">
        <Alert tone="warning">{state.message}</Alert>
        <p className="text-sm text-muted">
          {state.code === 'TOKEN_USED'
            ? 'Si votre adresse est déjà confirmée, vous pouvez accéder directement à votre espace.'
            : 'Depuis votre tableau de bord, vous pouvez demander un nouvel email de confirmation.'}
        </p>
        <Link href="/" className={buttonClasses('primary', 'lg', 'w-full')}>
          Accéder à mon espace
        </Link>
      </div>
    </>
  )
}
