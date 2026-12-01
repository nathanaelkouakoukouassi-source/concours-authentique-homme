'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { updateAccountInputSchema } from '@kliche/contracts'
import { Badge, Field, Input } from '@kliche/ui'
import { CountrySelect } from '@/components/country-select'
import { useSession } from '@/components/session-context'
import { api } from '@/lib/api'
import { useForm } from '@/lib/use-form'
import { SaveBar } from './save-bar'

export function AccountForm() {
  const { user } = useSession()
  const router = useRouter()
  const [savedAt, setSavedAt] = useState<number | null>(null)
  const form = useForm({
    initial: { firstName: user.firstName, lastName: user.lastName, phone: user.phone ?? '', country: user.country ?? '', city: user.city ?? '' },
    schema: updateAccountInputSchema,
    onSubmit: async (values) => {
      await api('/v1/me', { method: 'PATCH', body: values })
      setSavedAt(Date.now())
      router.refresh()
    },
  })
  const bind = (key: 'firstName' | 'lastName' | 'phone' | 'city') => ({
    value: form.values[key],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => form.set(key, event.target.value),
  })
  return (
    <form onSubmit={form.handleSubmit} noValidate className="space-y-5">
      <div className="space-y-1.5">
        <p className="text-sm font-medium text-ink">Adresse email</p>
        <p className="flex flex-wrap items-center gap-2 text-sm text-ink-soft">
          {user.email}
          {user.emailVerified ? <Badge tone="success">Vérifiée</Badge> : <Badge tone="warning">À confirmer</Badge>}
        </p>
        <p className="text-xs text-muted">Le changement d’adresse email sera proposé dans une prochaine version.</p>
      </div>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field label="Prénom" error={form.errors.firstName} required>
          {(props) => <Input {...props} autoComplete="given-name" {...bind('firstName')} />}
        </Field>
        <Field label="Nom" error={form.errors.lastName} required>
          {(props) => <Input {...props} autoComplete="family-name" {...bind('lastName')} />}
        </Field>
        <Field label="Téléphone" error={form.errors.phone} required>
          {(props) => <Input {...props} type="tel" autoComplete="tel" {...bind('phone')} />}
        </Field>
        <Field label="Pays" error={form.errors.country} required>
          {(props) => <CountrySelect {...props} value={form.values.country} onChange={(event) => form.set('country', event.target.value)} />}
        </Field>
        <Field label="Ville" error={form.errors.city} required>
          {(props) => <Input {...props} autoComplete="address-level2" {...bind('city')} />}
        </Field>
      </div>
      <SaveBar formError={form.formError} submitting={form.submitting} savedAt={savedAt} />
    </form>
  )
}
