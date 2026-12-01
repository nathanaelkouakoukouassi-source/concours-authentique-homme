'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { loginInputSchema, type SessionResponse } from '@cliche/contracts'
import { Alert, Button, Field, Input } from '@cliche/ui'
import { api } from '@/lib/api'
import { useForm } from '@/lib/use-form'

/** N'accepte que des chemins internes comme destination après connexion. */
function safeNext(value: string | null): string | null {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : null
}

export function LoginForm() {
  const router = useRouter()
  const params = useSearchParams()
  const form = useForm({
    initial: { email: '', password: '' },
    schema: loginInputSchema,
    onSubmit: async (values) => {
      const session = await api<SessionResponse>('/v1/auth/login', { body: values })
      const next = safeNext(params.get('suite'))
      const onboardingPending = !session.onboarding.completed && !session.onboarding.dismissed
      router.replace(next ?? (onboardingPending ? '/bienvenue' : '/'))
      router.refresh()
    },
  })

  return (
    <form onSubmit={form.handleSubmit} noValidate className="space-y-5">
      {params.get('reinitialise') ? (
        <Alert tone="success" title="Mot de passe modifié">Connectez-vous avec votre nouveau mot de passe.</Alert>
      ) : null}
      {form.formError ? <Alert tone="danger">{form.formError}</Alert> : null}
      <Field label="Adresse email" error={form.errors.email}>
        {(props) => (
          <Input {...props} type="email" autoComplete="email" inputMode="email" value={form.values.email} onChange={(event) => form.set('email', event.target.value)} />
        )}
      </Field>
      <Field label="Mot de passe" error={form.errors.password}>
        {(props) => (
          <Input {...props} type="password" autoComplete="current-password" value={form.values.password} onChange={(event) => form.set('password', event.target.value)} />
        )}
      </Field>
      <div className="flex justify-end">
        <Link href="/mot-de-passe-oublie" className="text-sm font-medium text-ink-soft hover:text-ink hover:underline">
          Mot de passe oublié ?
        </Link>
      </div>
      <Button type="submit" size="lg" className="w-full" loading={form.submitting}>
        Se connecter
      </Button>
    </form>
  )
}
