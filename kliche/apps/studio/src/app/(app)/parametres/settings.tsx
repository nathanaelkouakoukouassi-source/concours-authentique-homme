'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import type { PhotographerProfile, Studio } from '@kliche/contracts'
import { Alert, Card, CardBody, CardHeader, Spinner, cn } from '@kliche/ui'
import { EmailVerificationBanner } from '@/components/email-verification-banner'
import { AccountForm } from '@/components/forms/account-form'
import { PreferencesForm } from '@/components/forms/preferences-form'
import { ProfileForm } from '@/components/forms/profile-form'
import { SecurityPanel } from '@/components/forms/security-panel'
import { SpecialtiesPicker } from '@/components/forms/specialties-picker'
import { StudioForm } from '@/components/forms/studio-form'
import { useCan, useSession } from '@/components/session-context'
import { api, errorMessage } from '@/lib/api'
import { useResource } from '@/lib/use-resource'
import { useState } from 'react'

const TABS = [
  { key: 'profil', label: 'Profil' },
  { key: 'studio', label: 'Studio' },
  { key: 'preferences', label: 'Préférences' },
  { key: 'securite', label: 'Sécurité' },
] as const
type TabKey = (typeof TABS)[number]['key']

function Loading() {
  return (
    <div className="flex items-center gap-2 py-10 text-sm text-muted" role="status">
      <Spinner className="size-4" /> Chargement…
    </div>
  )
}

function SpecialtiesCard({ profile, onSaved }: { profile: PhotographerProfile; onSaved: (profile: PhotographerProfile) => void }) {
  const [value, setValue] = useState(profile.specialties)
  const [state, setState] = useState<{ saving: boolean; error: string | null }>({ saving: false, error: null })
  const save = async (next: string[]) => {
    setValue(next)
    setState({ saving: true, error: null })
    try {
      onSaved(await api<PhotographerProfile>('/v1/me/profile', { method: 'PATCH', body: { specialties: next } }))
      setState({ saving: false, error: null })
    } catch (error) {
      setState({ saving: false, error: errorMessage(error) })
    }
  }
  return (
    <Card>
      <CardHeader title={<span id="specialites">Types de photographie</span>} description="Enregistré automatiquement à chaque sélection." action={state.saving ? <Spinner className="size-4 text-muted" /> : null} />
      <CardBody className="space-y-3">
        {state.error ? <Alert tone="danger">{state.error}</Alert> : null}
        <SpecialtiesPicker value={value} onChange={save} labelledBy="specialites" />
      </CardBody>
    </Card>
  )
}

export function Settings() {
  const params = useSearchParams()
  const session = useSession()
  const canEditStudio = useCan('studio.update')
  const requested = params.get('onglet')
  const tab: TabKey = TABS.some((item) => item.key === requested) ? (requested as TabKey) : 'profil'
  const profile = useResource<PhotographerProfile>('/v1/me/profile')
  const studio = useResource<Studio>('/v1/studio')

  return (
    <div className="space-y-6">
      <nav aria-label="Sections des paramètres" className="-mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        <ul className="flex min-w-max items-center gap-1.5">
          {TABS.map((item) => (
            <li key={item.key}>
              <Link
                href={`/parametres?onglet=${item.key}`}
                aria-current={tab === item.key ? 'page' : undefined}
                className={cn(
                  'inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition-colors',
                  tab === item.key ? 'border-line-strong bg-surface font-medium text-ink shadow-[var(--shadow-card)]' : 'border-transparent text-muted hover:bg-surface-muted hover:text-ink',
                )}
              >
                {tab === item.key ? <span aria-hidden="true" className="size-2 rounded-full bg-success-vivid" /> : null}
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {tab === 'profil' ? (
        <div className="space-y-6">
          {!session.user.emailVerified ? <EmailVerificationBanner email={session.user.email} /> : null}
          <Card>
            <CardHeader title="Informations personnelles" description="Visibles uniquement par vous et l’équipe Kliché." />
            <CardBody>
              <AccountForm />
            </CardBody>
          </Card>
          {profile.error ? <Alert tone="danger">{profile.error}</Alert> : null}
          {profile.data ? (
            <>
              <Card>
                <CardHeader title="Profil professionnel" description="Présenté à vos clients sur leurs galeries." />
                <CardBody>
                  <ProfileForm initial={profile.data} onSaved={profile.setData} />
                </CardBody>
              </Card>
              <SpecialtiesCard profile={profile.data} onSaved={profile.setData} />
            </>
          ) : !profile.error ? (
            <Loading />
          ) : null}
        </div>
      ) : null}

      {tab === 'studio' ? (
        studio.error ? (
          <Alert tone="danger">{studio.error}</Alert>
        ) : studio.data ? (
          <Card>
            <CardHeader title="Informations du studio" description="Le studio regroupe vos prestations, vos clients et, plus tard, votre équipe." />
            <CardBody>
              <StudioForm initial={studio.data} canEdit={canEditStudio} onSaved={studio.setData} />
            </CardBody>
          </Card>
        ) : (
          <Loading />
        )
      ) : null}

      {tab === 'preferences' ? (
        studio.error ? (
          <Alert tone="danger">{studio.error}</Alert>
        ) : studio.data ? (
          <Card>
            <CardHeader title="Préférences" />
            <CardBody>
              <PreferencesForm studio={studio.data} onSaved={studio.reload} />
            </CardBody>
          </Card>
        ) : (
          <Loading />
        )
      ) : null}

      {tab === 'securite' ? <SecurityPanel /> : null}
    </div>
  )
}
