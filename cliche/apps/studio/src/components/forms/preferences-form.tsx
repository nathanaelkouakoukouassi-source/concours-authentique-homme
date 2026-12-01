'use client'

import { useRouter } from 'next/navigation'
import { useMemo, useState, type FormEvent } from 'react'
import type { Studio, StudioSettings } from '@cliche/contracts'
import { Checkbox, Field, Input, Select } from '@cliche/ui'
import { useCan, useSession } from '@/components/session-context'
import { api, errorMessage } from '@/lib/api'
import { SaveBar } from './save-bar'

function timeZones(): string[] {
  try {
    return Intl.supportedValuesOf('timeZone')
  } catch {
    return ['Africa/Abidjan', 'Europe/Paris', 'UTC']
  }
}

/**
 * Préférences personnelles (fuseau horaire) et réglages par défaut des
 * futures galeries du studio. Ces derniers sont enregistrés dès maintenant et
 * seront appliqués à la création des galeries (module Galeries, phase 2).
 */
export function PreferencesForm({ studio, onSaved, submitLabel }: { studio: Studio; onSaved?: () => void | Promise<void>; submitLabel?: string }) {
  const { user } = useSession()
  const canEditStudio = useCan('studio.update')
  const router = useRouter()
  const zones = useMemo(timeZones, [])
  const [timezone, setTimezone] = useState(user.preferences.timezone)
  const [settings, setSettings] = useState<StudioSettings>(studio.settings)
  const [expires, setExpires] = useState(studio.settings.defaultGalleryExpiryDays !== null)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [savedAt, setSavedAt] = useState<number | null>(null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setSubmitting(true)
    setFormError(null)
    try {
      await api('/v1/me', { method: 'PATCH', body: { preferences: { ...user.preferences, timezone } } })
      if (canEditStudio) {
        await api('/v1/studio', {
          method: 'PATCH',
          body: { settings: { ...settings, defaultGalleryExpiryDays: expires ? (settings.defaultGalleryExpiryDays ?? 90) : null } },
        })
      }
      setSavedAt(Date.now())
      router.refresh()
      await onSaved?.()
    } catch (error) {
      setFormError(errorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-8">
      <section className="space-y-4">
        <h3 className="text-sm font-semibold text-ink">Vos préférences</h3>
        <Field label="Fuseau horaire" hint="Utilisé pour afficher les dates et heures.">
          {(props) => (
            <Select {...props} value={timezone} onChange={(event) => setTimezone(event.target.value)}>
              {zones.map((zone) => (
                <option key={zone} value={zone}>
                  {zone.replaceAll('_', ' ')}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </section>

      <section className="space-y-4">
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-ink">Réglages par défaut de vos galeries</h3>
          <p className="text-xs text-muted">
            Enregistrés dès maintenant, ils seront proposés à chaque nouvelle galerie dès la livraison du module Galeries (phase 2). Vous
            pourrez les ajuster galerie par galerie.
          </p>
        </div>
        <fieldset disabled={!canEditStudio} className="space-y-4 disabled:opacity-60">
          <Checkbox
            checked={expires}
            onChange={(event) => setExpires(event.target.checked)}
            label="Les galeries expirent automatiquement"
            description="Le lien de la galerie cesse de fonctionner après le délai choisi."
          />
          {expires ? (
            <Field label="Durée de validité (jours)" className="max-w-48">
              {(props) => (
                <Input
                  {...props}
                  type="number"
                  min={1}
                  max={3650}
                  value={settings.defaultGalleryExpiryDays ?? 90}
                  onChange={(event) => setSettings({ ...settings, defaultGalleryExpiryDays: Math.max(1, Math.min(3650, Number(event.target.value) || 1)) })}
                />
              )}
            </Field>
          ) : null}
          <Checkbox checked={settings.defaultWatermark} onChange={(event) => setSettings({ ...settings, defaultWatermark: event.target.checked })} label="Filigrane activé" description="Recommandé pour les galeries de sélection." />
          <Checkbox checked={settings.defaultAllowDownload} onChange={(event) => setSettings({ ...settings, defaultAllowDownload: event.target.checked })} label="Téléchargement autorisé" />
          <Checkbox checked={settings.defaultAllowComments} onChange={(event) => setSettings({ ...settings, defaultAllowComments: event.target.checked })} label="Commentaires des clients autorisés" />
        </fieldset>
      </section>

      <SaveBar formError={formError} submitting={submitting} savedAt={savedAt} label={submitLabel} />
    </form>
  )
}
