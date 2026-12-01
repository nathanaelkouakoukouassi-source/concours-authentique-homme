'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { PASSWORD_MIN_LENGTH, newPasswordFormSchema } from '@cliche/contracts'
import { Alert, Button, Field, Input, Spinner, buttonClasses } from '@cliche/ui'
import { api } from '@/lib/api'
import { useHashToken } from '@/lib/use-hash-token'
import { useForm } from '@/lib/use-form'

export function ResetPasswordForm() {
  const token = useHashToken()
  const router = useRouter()
  const form = useForm({
    initial: { password: '', passwordConfirmation: '' },
    schema: newPasswordFormSchema,
    onSubmit: async (values) => {
      await api('/v1/auth/password/reset', { body: { ...values, token } })
      router.replace('/connexion?reinitialise=1')
    },
  })

  if (token === undefined) {
    return (
      <div className="flex items-center gap-3 text-muted" role="status">
        <Spinner className="size-5" /> Chargement…
      </div>
    )
  }
  if (token === null) {
    return (
      <div className="space-y-6">
        <Alert tone="warning">Ce lien est incomplet ou a déjà été ouvert. Demandez un nouveau lien de réinitialisation.</Alert>
        <Link href="/mot-de-passe-oublie" className={buttonClasses('primary', 'lg', 'w-full')}>
          Demander un nouveau lien
        </Link>
      </div>
    )
  }

  return (
    <form onSubmit={form.handleSubmit} noValidate className="space-y-5">
      {form.formError ? (
        <Alert
          tone="danger"
          action={
            <Link href="/mot-de-passe-oublie" className={buttonClasses('secondary', 'sm')}>
              Nouveau lien
            </Link>
          }
        >
          {form.formError}
        </Alert>
      ) : null}
      <Field label="Nouveau mot de passe" hint={`Au moins ${PASSWORD_MIN_LENGTH} caractères.`} error={form.errors.password}>
        {(props) => <Input {...props} type="password" autoComplete="new-password" value={form.values.password} onChange={(event) => form.set('password', event.target.value)} />}
      </Field>
      <Field label="Confirmation" error={form.errors.passwordConfirmation}>
        {(props) => (
          <Input {...props} type="password" autoComplete="new-password" value={form.values.passwordConfirmation} onChange={(event) => form.set('passwordConfirmation', event.target.value)} />
        )}
      </Field>
      <Button type="submit" size="lg" className="w-full" loading={form.submitting}>
        Enregistrer le nouveau mot de passe
      </Button>
    </form>
  )
}
