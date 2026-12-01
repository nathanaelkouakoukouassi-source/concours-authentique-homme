'use client'

import { useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { clientInputSchema, type Client, type DuplicateCandidate } from '@kliche/contracts'
import { Button, Field, Input, Textarea } from '@kliche/ui'
import { ApiError, api } from '@/lib/api'
import { useForm } from '@/lib/use-form'
import { CountrySelect } from './country-select'
import { SaveBar } from './forms/save-bar'

const reasonLabels = { email: 'même email', phone: 'même téléphone', name: 'nom très proche' } as const

/**
 * Création ou modification d'un client. À la création, si l'API signale des
 * doublons possibles, ils sont présentés : utiliser la fiche existante ou
 * créer quand même (jamais de fusion automatique).
 */
export function ClientForm({
  initial,
  onSaved,
  onUseExisting,
  submitLabel,
  compact = false,
}: {
  /** Mode compact : formulaire imbriqué dans un autre (prestation), sans balise <form>. */
  initial?: Client
  onSaved: (client: Client) => void | Promise<void>
  onUseExisting?: (candidate: DuplicateCandidate) => void
  submitLabel?: string
  compact?: boolean
}) {
  const [candidates, setCandidates] = useState<DuplicateCandidate[] | null>(null)
  const [savedAt, setSavedAt] = useState<number | null>(null)
  const [forcing, setForcing] = useState(false)

  const submit = async (values: Record<string, unknown>, force = false) => {
    try {
      const client = initial
        ? await api<Client>(`/v1/clients/${initial.id}`, { method: 'PATCH', body: values })
        : await api<Client>('/v1/clients', { body: { ...values, force } })
      setCandidates(null)
      setSavedAt(Date.now())
      await onSaved(client)
    } catch (error) {
      if (error instanceof ApiError && error.code === 'DUPLICATE_SUSPECTED') {
        setCandidates((error.raw.candidates as DuplicateCandidate[]) ?? [])
        return
      }
      throw error
    }
  }

  const form = useForm({
    initial: {
      firstName: initial?.firstName ?? '',
      lastName: initial?.lastName ?? '',
      email: initial?.email ?? '',
      phone: initial?.phone ?? '',
      address: initial?.address ?? '',
      city: initial?.city ?? '',
      country: initial?.country ?? '',
      notes: initial?.notes ?? '',
    },
    schema: clientInputSchema,
    onSubmit: (values) => submit(values),
  })
  const bind = (key: 'firstName' | 'lastName' | 'email' | 'phone' | 'address' | 'city' | 'notes') => ({
    value: form.values[key],
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setCandidates(null)
      form.set(key, event.target.value)
    },
  })

  const forceCreate = async () => {
    const parsed = clientInputSchema.safeParse(form.values)
    if (!parsed.success) return
    setForcing(true)
    try {
      await submit(parsed.data, true)
    } catch (error) {
      form.setFormError(error instanceof Error ? error.message : 'Erreur inattendue.')
    } finally {
      setForcing(false)
    }
  }

  const Container = compact ? 'div' : 'form'
  return (
    <Container
      {...(compact
        ? {
            // Entrée valide ce formulaire, pas celui de la prestation qui l'englobe.
            onKeyDown: (event: React.KeyboardEvent) => {
              if (event.key === 'Enter' && (event.target as HTMLElement).tagName === 'INPUT') {
                event.preventDefault()
                void form.handleSubmit()
              }
            },
          }
        : { onSubmit: form.handleSubmit, noValidate: true })}
      className="space-y-5"
    >
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field label="Prénom" error={form.errors.firstName} required>
          {(props) => <Input {...props} autoComplete="off" {...bind('firstName')} />}
        </Field>
        <Field label="Nom" error={form.errors.lastName}>
          {(props) => <Input {...props} autoComplete="off" {...bind('lastName')} />}
        </Field>
        <Field label="Email" error={form.errors.email}>
          {(props) => <Input {...props} type="email" autoComplete="off" {...bind('email')} />}
        </Field>
        <Field label="Téléphone" error={form.errors.phone}>
          {(props) => <Input {...props} type="tel" autoComplete="off" {...bind('phone')} />}
        </Field>
        {!compact ? (
          <>
            <Field label="Adresse" error={form.errors.address} className="sm:col-span-2">
              {(props) => <Input {...props} autoComplete="off" {...bind('address')} />}
            </Field>
            <Field label="Ville" error={form.errors.city}>
              {(props) => <Input {...props} autoComplete="off" {...bind('city')} />}
            </Field>
            <Field label="Pays" error={form.errors.country}>
              {(props) => <CountrySelect {...props} value={form.values.country} onChange={(event) => form.set('country', event.target.value)} />}
            </Field>
          </>
        ) : null}
      </div>
      {!compact ? (
        <Field label="Notes" hint="Visibles uniquement par votre studio." error={form.errors.notes}>
          {(props) => <Textarea {...props} rows={4} {...bind('notes')} />}
        </Field>
      ) : null}

      {candidates ? (
        <div role="alert" className="space-y-3 rounded-2xl border border-warning/25 bg-warning-soft p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-warning">
            <AlertTriangle className="size-4" aria-hidden="true" /> Ce client existe peut-être déjà
          </p>
          <ul className="space-y-2">
            {candidates.map((candidate) => (
              <li key={candidate.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface px-3 py-2.5">
                <div className="min-w-0 text-sm">
                  <p className="font-medium text-ink">{candidate.displayName}</p>
                  <p className="text-xs text-muted">
                    {[candidate.email, candidate.phone].filter(Boolean).join(' · ') || 'Aucun contact'} — {candidate.reasons.map((reason) => reasonLabels[reason]).join(', ')}
                  </p>
                </div>
                {onUseExisting ? (
                  <Button size="sm" variant="secondary" onClick={() => onUseExisting(candidate)}>
                    Utiliser ce client
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
          <div className="flex justify-end">
            <Button size="sm" variant="ghost" onClick={forceCreate} loading={forcing}>
              Créer quand même un nouveau client
            </Button>
          </div>
        </div>
      ) : null}

      <SaveBar
        formError={form.formError}
        submitting={form.submitting}
        savedAt={initial ? savedAt : null}
        label={submitLabel ?? (initial ? 'Enregistrer' : 'Créer le client')}
        onSubmit={compact ? () => void form.handleSubmit() : undefined}
      />
    </Container>
  )
}
