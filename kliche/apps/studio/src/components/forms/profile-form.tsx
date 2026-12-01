'use client'

import { useState } from 'react'
import { updatePhotographerProfileInputSchema, type PhotographerProfile } from '@kliche/contracts'
import { Field, Input, Textarea } from '@kliche/ui'
import { api } from '@/lib/api'
import { useForm } from '@/lib/use-form'
import { SaveBar } from './save-bar'

export function ProfileForm({ initial, onSaved, submitLabel }: { initial: PhotographerProfile; onSaved?: (profile: PhotographerProfile) => void | Promise<void>; submitLabel?: string }) {
  const [savedAt, setSavedAt] = useState<number | null>(null)
  const form = useForm({
    initial: {
      professionalName: initial.professionalName,
      bio: initial.bio ?? '',
      website: initial.website ?? '',
      instagram: initial.instagram ?? '',
      publicEmail: initial.publicEmail ?? '',
      publicPhone: initial.publicPhone ?? '',
    },
    schema: updatePhotographerProfileInputSchema,
    onSubmit: async (values) => {
      const profile = await api<PhotographerProfile>('/v1/me/profile', { method: 'PATCH', body: values })
      setSavedAt(Date.now())
      await onSaved?.(profile)
    },
  })
  const bind = (key: keyof typeof form.values) => ({
    value: form.values[key],
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => form.set(key, event.target.value),
  })
  return (
    <form onSubmit={form.handleSubmit} noValidate className="space-y-5">
      <Field label="Nom professionnel" hint="Affiché sur vos galeries." error={form.errors.professionalName} required>
        {(props) => <Input {...props} {...bind('professionalName')} />}
      </Field>
      <Field label="Présentation" hint="Quelques lignes sur votre approche (1 500 caractères max.)." error={form.errors.bio}>
        {(props) => <Textarea {...props} rows={4} {...bind('bio')} />}
      </Field>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field label="Site web" error={form.errors.website}>
          {(props) => <Input {...props} type="url" placeholder="https://" {...bind('website')} />}
        </Field>
        <Field label="Instagram" error={form.errors.instagram}>
          {(props) => <Input {...props} placeholder="@votre.compte" {...bind('instagram')} />}
        </Field>
        <Field label="Email de contact public" error={form.errors.publicEmail}>
          {(props) => <Input {...props} type="email" {...bind('publicEmail')} />}
        </Field>
        <Field label="Téléphone public" error={form.errors.publicPhone}>
          {(props) => <Input {...props} type="tel" {...bind('publicPhone')} />}
        </Field>
      </div>
      <SaveBar formError={form.formError} submitting={form.submitting} savedAt={savedAt} label={submitLabel} />
    </form>
  )
}
