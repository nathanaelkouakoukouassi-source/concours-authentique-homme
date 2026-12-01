'use client'

import Link from 'next/link'
import { useState } from 'react'
import { forgotPasswordInputSchema } from '@cliche/contracts'
import { Alert, Button, Field, Input, buttonClasses } from '@cliche/ui'
import { api } from '@/lib/api'
import { useForm } from '@/lib/use-form'

export function ForgotPasswordForm() {
  const [sentTo, setSentTo] = useState<string | null>(null)
  const form = useForm({
    initial: { email: '' },
    schema: forgotPasswordInputSchema,
    onSubmit: async (values) => {
      await api('/v1/auth/password/forgot', { body: values })
      setSentTo(values.email)
    },
  })

  if (sentTo) {
    return (
      <div className="space-y-6">
        <Alert tone="success" title="Vérifiez votre boîte de réception">
          Si un compte existe pour <strong>{sentTo}</strong>, un email contenant un lien de réinitialisation vient d’être envoyé. Le lien est valable une heure.
        </Alert>
        <Link href="/connexion" className={buttonClasses('secondary', 'lg', 'w-full')}>
          Retour à la connexion
        </Link>
      </div>
    )
  }

  return (
    <form onSubmit={form.handleSubmit} noValidate className="space-y-5">
      {form.formError ? <Alert tone="danger">{form.formError}</Alert> : null}
      <Field label="Adresse email" error={form.errors.email}>
        {(props) => <Input {...props} type="email" autoComplete="email" inputMode="email" value={form.values.email} onChange={(event) => form.set('email', event.target.value)} />}
      </Field>
      <Button type="submit" size="lg" className="w-full" loading={form.submitting}>
        Envoyer le lien
      </Button>
      <p className="text-center text-sm">
        <Link href="/connexion" className="font-medium text-ink-soft hover:text-ink hover:underline">
          Retour à la connexion
        </Link>
      </p>
    </form>
  )
}
