'use client'

import { useState, type FormEvent, type ReactNode } from 'react'
import {
  CURRENCIES,
  EVENT_STATUSES,
  PHOTOGRAPHY_TYPES,
  createEventInputSchema,
  defaultCurrency,
  eventFinanceInputSchema,
  type Event,
} from '@kliche/contracts'
import { Alert, Button, Card, CardBody, CardHeader, Field, Input, Select, Textarea } from '@kliche/ui'
import { ApiError, api, errorMessage } from '@/lib/api'
import { minorToInput, parseMoney } from '@/lib/money'
import { ClientPicker, type PickedClient } from './client-picker'
import { useCan, useSession } from './session-context'

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader title={title} description={description} />
      <CardBody className="space-y-5">{children}</CardBody>
    </Card>
  )
}

/**
 * Création ou modification d'une prestation : informations, date et lieu,
 * clients, notes internes, et informations commerciales (si le rôle y a accès).
 */
export function EventForm({
  initial,
  initialClients = [],
  studioCountry,
  onSaved,
  onCancel,
}: {
  initial?: Event
  initialClients?: PickedClient[]
  studioCountry?: string | null
  onSaved: (event: Event) => void
  onCancel?: () => void
}) {
  const session = useSession()
  const canFinance = useCan('events.finance.read')
  const [values, setValues] = useState({
    title: initial?.title ?? '',
    type: initial?.type ?? (PHOTOGRAPHY_TYPES[0].key as string),
    customType: initial?.customType ?? '',
    description: initial?.description ?? '',
    eventDate: initial?.eventDate ?? '',
    startTime: initial?.startTime ?? '',
    locationName: initial?.locationName ?? '',
    address: initial?.address ?? '',
    internalNotes: initial?.internalNotes ?? '',
    status: initial?.status ?? 'planned',
  })
  const [clients, setClients] = useState<PickedClient[]>(
    initial ? initial.clients.map((client) => ({ id: client.id, displayName: client.displayName, detail: client.email ?? client.phone, role: client.role ?? '' })) : initialClients,
  )
  const currencyDefault = initial?.finance?.currency ?? defaultCurrency(studioCountry ?? session.user.country)
  const [finance, setFinance] = useState({
    currency: currencyDefault,
    budget: minorToInput(initial?.finance?.budgetMinor, currencyDefault),
    amount: minorToInput(initial?.finance?.amountMinor, currencyDefault),
    deposit: minorToInput(initial?.finance?.depositMinor, currencyDefault),
    notes: initial?.finance?.notes ?? '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const set = (key: keyof typeof values, value: string) => {
    setValues((current) => ({ ...current, [key]: value }))
    setErrors((current) => {
      const next = { ...current }
      delete next[key]
      return next
    })
  }
  const bind = (key: keyof typeof values) => ({
    value: values[key],
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => set(key, event.target.value),
  })

  const financeTouched = canFinance && (finance.budget || finance.amount || finance.deposit || finance.notes || initial?.finance)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setFormError(null)
    const payload = { ...values, clients: clients.map((client) => ({ clientId: client.id, role: client.role })) }
    const parsed = createEventInputSchema.safeParse(payload)
    const financePayload = {
      currency: finance.currency,
      budgetMinor: parseMoney(finance.budget, finance.currency),
      amountMinor: parseMoney(finance.amount, finance.currency),
      depositMinor: parseMoney(finance.deposit, finance.currency),
      notes: finance.notes,
    }
    const financeParsed = financeTouched ? eventFinanceInputSchema.safeParse(financePayload) : null
    const fieldErrors: Record<string, string> = {}
    if (!parsed.success) for (const issue of parsed.error.issues) fieldErrors[issue.path.join('.')] ??= issue.message
    if (financeParsed && !financeParsed.success) for (const issue of financeParsed.error.issues) fieldErrors[`finance.${issue.path.join('.')}`] ??= issue.message
    for (const key of ['budgetMinor', 'amountMinor', 'depositMinor'] as const) {
      if (Number.isNaN(financePayload[key])) fieldErrors[`finance.${key}`] = 'Montant invalide'
    }
    setErrors(fieldErrors)
    if (!parsed.success || Object.keys(fieldErrors).length > 0) {
      setFormError('Vérifiez les champs signalés.')
      return
    }
    setSubmitting(true)
    try {
      let saved: Event
      if (initial) {
        const { clients: links, ...fields } = parsed.data
        await api<Event>(`/v1/events/${initial.id}`, { method: 'PATCH', body: fields })
        saved = await api<Event>(`/v1/events/${initial.id}/clients`, { method: 'PUT', body: { clients: links } })
      } else {
        saved = await api<Event>('/v1/events', { body: parsed.data })
      }
      if (financeParsed?.success) {
        const savedFinance = await api<Event['finance']>(`/v1/events/${saved.id}/finance`, { method: 'PUT', body: financeParsed.data })
        saved = { ...saved, finance: savedFinance }
      }
      onSaved(saved)
    } catch (error) {
      if (error instanceof ApiError && error.details.length > 0) setErrors(error.fieldErrors())
      setFormError(errorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Section title="Informations">
        <Field label="Nom de la prestation" error={errors.title} required>
          {(props) => <Input {...props} placeholder="Ex. Mariage de Mariam et Yao" {...bind('title')} />}
        </Field>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Type" error={errors.type} required>
            {(props) => (
              <Select {...props} {...bind('type')}>
                {PHOTOGRAPHY_TYPES.map((type) => (
                  <option key={type.key} value={type.key}>
                    {type.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Libellé personnalisé" hint="Facultatif : remplace le nom du type (ex. « Séminaire »)." error={errors.customType}>
            {(props) => <Input {...props} {...bind('customType')} />}
          </Field>
        </div>
        <Field label="Description" error={errors.description}>
          {(props) => <Textarea {...props} rows={3} {...bind('description')} />}
        </Field>
        <Field label="Statut" error={errors.status} className="sm:max-w-xs">
          {(props) => (
            <Select {...props} {...bind('status')}>
              {EVENT_STATUSES.map((status) => (
                <option key={status.key} value={status.key}>
                  {status.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </Section>

      <Section title="Date et lieu">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Date" error={errors.eventDate} required>
            {(props) => <Input {...props} type="date" {...bind('eventDate')} />}
          </Field>
          <Field label="Heure" error={errors.startTime}>
            {(props) => <Input {...props} type="time" {...bind('startTime')} />}
          </Field>
          <Field label="Lieu" error={errors.locationName}>
            {(props) => <Input {...props} placeholder="Ex. Hôtel Ivoire" {...bind('locationName')} />}
          </Field>
          <Field label="Adresse" error={errors.address}>
            {(props) => <Input {...props} {...bind('address')} />}
          </Field>
        </div>
      </Section>

      <Section title="Clients" description="Une prestation peut réunir plusieurs clients, chacun avec son rôle.">
        <ClientPicker value={clients} onChange={setClients} />
        {errors.clients ? <p className="text-xs font-medium text-danger">{errors.clients}</p> : null}
      </Section>

      <Section title="Notes internes" description="Visibles uniquement par votre studio.">
        <Field label="Notes" error={errors.internalNotes}>
          {(props) => <Textarea {...props} rows={3} {...bind('internalNotes')} />}
        </Field>
      </Section>

      {canFinance ? (
        <Section title="Informations commerciales" description="Facultatif. Jamais visibles par vos clients.">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Field label="Devise">
              {(props) => (
                <Select {...props} value={finance.currency} onChange={(event) => setFinance({ ...finance, currency: event.target.value })}>
                  {CURRENCIES.map((currency) => (
                    <option key={currency.code} value={currency.code}>
                      {currency.code} — {currency.label}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Budget du client" error={errors['finance.budgetMinor']}>
              {(props) => <Input {...props} inputMode="decimal" value={finance.budget} onChange={(event) => setFinance({ ...finance, budget: event.target.value })} />}
            </Field>
            <Field label="Montant facturé" error={errors['finance.amountMinor']}>
              {(props) => <Input {...props} inputMode="decimal" value={finance.amount} onChange={(event) => setFinance({ ...finance, amount: event.target.value })} />}
            </Field>
            <Field label="Acompte reçu" error={errors['finance.depositMinor']}>
              {(props) => <Input {...props} inputMode="decimal" value={finance.deposit} onChange={(event) => setFinance({ ...finance, deposit: event.target.value })} />}
            </Field>
          </div>
          <Field label="Notes financières" error={errors['finance.notes']}>
            {(props) => <Textarea {...props} rows={2} value={finance.notes} onChange={(event) => setFinance({ ...finance, notes: event.target.value })} />}
          </Field>
        </Section>
      ) : null}

      {formError ? <Alert tone="danger">{formError}</Alert> : null}
      <div className="flex flex-wrap justify-end gap-3">
        {onCancel ? (
          <Button variant="ghost" onClick={onCancel}>
            Annuler
          </Button>
        ) : null}
        <Button type="submit" size="lg" loading={submitting}>
          {initial ? 'Enregistrer les modifications' : 'Créer la prestation'}
        </Button>
      </div>
    </form>
  )
}
