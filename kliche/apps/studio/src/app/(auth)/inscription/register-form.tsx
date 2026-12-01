'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { PASSWORD_MIN_LENGTH, registerInputSchema } from '@kliche/contracts'
import { Alert, Button, Checkbox, Field, Input } from '@kliche/ui'
import { CountrySelect, guessCountry } from '@/components/country-select'
import { api } from '@/lib/api'
import { useForm } from '@/lib/use-form'

export function RegisterForm() {
  const router = useRouter()
  const form = useForm({
    initial: {
      firstName: '',
      lastName: '',
      professionalName: '',
      email: '',
      phone: '',
      country: '',
      city: '',
      password: '',
      passwordConfirmation: '',
      acceptTerms: false as boolean,
      acceptPrivacy: false as boolean,
    },
    schema: registerInputSchema,
    onSubmit: async (values) => {
      await api('/v1/auth/register', { body: values })
      router.replace('/bienvenue')
      router.refresh()
    },
  })
  const { set } = form

  useEffect(() => {
    const country = guessCountry()
    if (country) set('country', country)
  }, [set])

  const text = (key: 'firstName' | 'lastName' | 'professionalName' | 'email' | 'phone' | 'city' | 'password' | 'passwordConfirmation') => ({
    value: form.values[key],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => form.set(key, event.target.value),
  })

  return (
    <form onSubmit={form.handleSubmit} noValidate className="space-y-8">
      {form.formError ? <Alert tone="danger">{form.formError}</Alert> : null}

      <fieldset className="space-y-4">
        <legend className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">Vous</legend>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Prénom" error={form.errors.firstName} required>
            {(props) => <Input {...props} autoComplete="given-name" {...text('firstName')} />}
          </Field>
          <Field label="Nom" error={form.errors.lastName} required>
            {(props) => <Input {...props} autoComplete="family-name" {...text('lastName')} />}
          </Field>
        </div>
        <Field label="Nom professionnel" hint="Le nom affiché à vos clients sur leurs galeries." error={form.errors.professionalName} required>
          {(props) => <Input {...props} autoComplete="organization" placeholder="Ex. Studio Lumière" {...text('professionalName')} />}
        </Field>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">Contact et localisation</legend>
        <Field label="Adresse email" hint="Un lien de confirmation vous sera envoyé." error={form.errors.email} required>
          {(props) => <Input {...props} type="email" autoComplete="email" inputMode="email" {...text('email')} />}
        </Field>
        <Field label="Téléphone" error={form.errors.phone} required>
          {(props) => <Input {...props} type="tel" autoComplete="tel" placeholder="+225 07 00 00 00 00" {...text('phone')} />}
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Pays" error={form.errors.country} required>
            {(props) => <CountrySelect {...props} autoComplete="country" value={form.values.country} onChange={(event) => form.set('country', event.target.value)} />}
          </Field>
          <Field label="Ville" error={form.errors.city} required>
            {(props) => <Input {...props} autoComplete="address-level2" {...text('city')} />}
          </Field>
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">Sécurité</legend>
        <Field label="Mot de passe" hint={`Au moins ${PASSWORD_MIN_LENGTH} caractères. Une courte phrase est idéale.`} error={form.errors.password} required>
          {(props) => <Input {...props} type="password" autoComplete="new-password" {...text('password')} />}
        </Field>
        <Field label="Confirmation du mot de passe" error={form.errors.passwordConfirmation} required>
          {(props) => <Input {...props} type="password" autoComplete="new-password" {...text('passwordConfirmation')} />}
        </Field>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="sr-only">Consentements</legend>
        <Checkbox
          checked={form.values.acceptTerms}
          onChange={(event) => form.set('acceptTerms', event.target.checked)}
          aria-invalid={form.errors.acceptTerms ? true : undefined}
          label={
            <>
              J’accepte les{' '}
              <Link href="/conditions" target="_blank" className="font-medium text-link underline-offset-2 hover:underline">
                conditions d’utilisation
              </Link>
            </>
          }
        />
        {form.errors.acceptTerms ? <p className="pl-7 text-xs font-medium text-danger">{form.errors.acceptTerms}</p> : null}
        <Checkbox
          checked={form.values.acceptPrivacy}
          onChange={(event) => form.set('acceptPrivacy', event.target.checked)}
          aria-invalid={form.errors.acceptPrivacy ? true : undefined}
          label={
            <>
              J’accepte la{' '}
              <Link href="/confidentialite" target="_blank" className="font-medium text-link underline-offset-2 hover:underline">
                politique de confidentialité
              </Link>
            </>
          }
        />
        {form.errors.acceptPrivacy ? <p className="pl-7 text-xs font-medium text-danger">{form.errors.acceptPrivacy}</p> : null}
      </fieldset>

      <Button type="submit" size="lg" className="w-full" loading={form.submitting}>
        Créer mon compte
      </Button>
    </form>
  )
}
