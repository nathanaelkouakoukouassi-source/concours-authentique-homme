'use client'

import { useState } from 'react'
import { updateStudioInputSchema, type Studio } from '@kliche/contracts'
import { Alert, Field, Input, Textarea, cn } from '@kliche/ui'
import { CountrySelect } from '@/components/country-select'
import { api } from '@/lib/api'
import { useForm } from '@/lib/use-form'
import { SaveBar } from './save-bar'

const kinds = [
  { value: 'solo', title: 'Je travaille seul', text: 'Photographe indépendant.' },
  { value: 'team', title: 'Nous sommes une équipe', text: 'Studio avec plusieurs membres.' },
] as const

export function StudioForm({ initial, canEdit, onSaved, submitLabel }: { initial: Studio; canEdit: boolean; onSaved?: (studio: Studio) => void | Promise<void>; submitLabel?: string }) {
  const [savedAt, setSavedAt] = useState<number | null>(null)
  const form = useForm({
    initial: {
      name: initial.name,
      kind: initial.kind,
      description: initial.description ?? '',
      country: initial.country ?? '',
      city: initial.city ?? '',
      website: initial.website ?? '',
      contactEmail: initial.contactEmail ?? '',
      contactPhone: initial.contactPhone ?? '',
    },
    schema: updateStudioInputSchema,
    onSubmit: async (values) => {
      const studio = await api<Studio>('/v1/studio', { method: 'PATCH', body: values })
      setSavedAt(Date.now())
      await onSaved?.(studio)
    },
  })
  const bind = (key: 'name' | 'description' | 'city' | 'website' | 'contactEmail' | 'contactPhone') => ({
    value: form.values[key],
    disabled: !canEdit,
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => form.set(key, event.target.value),
  })

  return (
    <form onSubmit={form.handleSubmit} noValidate className="space-y-5">
      {!canEdit ? <Alert tone="neutral">Votre rôle permet de consulter ces informations, pas de les modifier.</Alert> : null}
      <Field label="Nom du studio" error={form.errors.name} required>
        {(props) => <Input {...props} {...bind('name')} />}
      </Field>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-ink">Organisation</legend>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {kinds.map((kind) => (
            <label
              key={kind.value}
              className={cn(
                'flex cursor-pointer gap-3 rounded-xl border p-4 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent',
                form.values.kind === kind.value ? 'border-ink bg-sand/60' : 'border-line-strong hover:border-ink',
                !canEdit && 'cursor-not-allowed opacity-60',
              )}
            >
              <input
                type="radio"
                name="kind"
                value={kind.value}
                checked={form.values.kind === kind.value}
                disabled={!canEdit}
                onChange={() => form.set('kind', kind.value)}
                className="mt-1 accent-[var(--color-accent)]"
              />
              <span>
                <span className="block text-sm font-medium text-ink">{kind.title}</span>
                <span className="text-xs text-muted">{kind.text}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="Description" error={form.errors.description}>
        {(props) => <Textarea {...props} rows={3} {...bind('description')} />}
      </Field>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field label="Pays" error={form.errors.country} required>
          {(props) => <CountrySelect {...props} value={form.values.country} disabled={!canEdit} onChange={(event) => form.set('country', event.target.value)} />}
        </Field>
        <Field label="Ville" error={form.errors.city} required>
          {(props) => <Input {...props} {...bind('city')} />}
        </Field>
        <Field label="Site web du studio" error={form.errors.website}>
          {(props) => <Input {...props} type="url" placeholder="https://" {...bind('website')} />}
        </Field>
        <Field label="Email du studio" error={form.errors.contactEmail}>
          {(props) => <Input {...props} type="email" {...bind('contactEmail')} />}
        </Field>
        <Field label="Téléphone du studio" error={form.errors.contactPhone}>
          {(props) => <Input {...props} type="tel" {...bind('contactPhone')} />}
        </Field>
      </div>
      {canEdit ? <SaveBar formError={form.formError} submitting={form.submitting} savedAt={savedAt} label={submitLabel} /> : null}
    </form>
  )
}
