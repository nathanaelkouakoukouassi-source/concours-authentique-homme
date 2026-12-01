'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, Lock } from 'lucide-react'
import { PHOTOGRAPHY_TYPES, type OnboardingState, type OnboardingStepKey, type PhotographerProfile, type PhotographyType, type Studio } from '@kliche/contracts'
import { Alert, Button, Field, Input, Logo, Panel, ProgressBar, Select, Spinner, buttonClasses, cn } from '@kliche/ui'
import { PreferencesForm } from '@/components/forms/preferences-form'
import { ProfileForm } from '@/components/forms/profile-form'
import { SpecialtiesPicker } from '@/components/forms/specialties-picker'
import { StudioForm } from '@/components/forms/studio-form'
import { useCan, useSession } from '@/components/session-context'
import { api, errorMessage } from '@/lib/api'

interface Data {
  state: OnboardingState
  profile: PhotographerProfile
  studio: Studio
}

function nextAfter(state: OnboardingState, current: OnboardingStepKey): OnboardingStepKey | null {
  const index = state.steps.findIndex((step) => step.key === current)
  const after = state.steps.slice(index + 1).find((step) => step.status === 'pending')
  return after?.key ?? state.nextStep
}

function StepFrame({ eyebrow, title, intro, children }: { eyebrow: string; title: string; intro?: ReactNode; children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null)
  // Déplace le focus sur le titre à chaque étape (lecteurs d'écran, clavier).
  useEffect(() => heading.current?.focus(), [title])
  return (
    <section aria-labelledby="titre-etape" className="space-y-8">
      <header className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-accent-strong">{eyebrow}</p>
        <h1 id="titre-etape" ref={heading} tabIndex={-1} className="text-[28px] font-semibold tracking-tight text-ink outline-none sm:text-[32px]">
          {title}
        </h1>
        {intro ? <p className="max-w-xl text-sm leading-relaxed text-muted">{intro}</p> : null}
      </header>
      {children}
    </section>
  )
}

function StepActions({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line pt-6">{children}</div>
}

/** Création rapide de la première prestation (nom, type, date) depuis l'onboarding. */
function FirstEventForm({ onCreated, defaultType }: { onCreated: () => Promise<void>; defaultType: string }) {
  const [values, setValues] = useState({ title: '', type: defaultType, eventDate: '' })
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    if (values.title.trim().length < 2 || !values.eventDate) {
      setError('Indiquez un nom (2 caractères minimum) et une date.')
      return
    }
    setPending(true)
    try {
      await api('/v1/events', { body: { ...values, title: values.title.trim() } })
      await onCreated()
    } catch (reason) {
      setError(errorMessage(reason))
    } finally {
      setPending(false)
    }
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-5 rounded-2xl bg-surface-muted p-5">
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <Field label="Nom de la prestation" required>
        {(props) => <Input {...props} placeholder="Ex. Portrait de famille Kouamé" value={values.title} onChange={(event) => setValues({ ...values, title: event.target.value })} />}
      </Field>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field label="Type" required>
          {(props) => (
            <Select {...props} value={values.type} onChange={(event) => setValues({ ...values, type: event.target.value })}>
              {PHOTOGRAPHY_TYPES.map((type) => (
                <option key={type.key} value={type.key}>
                  {type.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Date" required>
          {(props) => <Input {...props} type="date" value={values.eventDate} onChange={(event) => setValues({ ...values, eventDate: event.target.value })} />}
        </Field>
      </div>
      <p className="text-xs text-muted">Vous compléterez les clients, le lieu et les informations commerciales depuis la fiche de la prestation.</p>
      <div className="flex justify-end">
        <Button type="submit" size="lg" loading={pending}>
          Créer ma première prestation
        </Button>
      </div>
    </form>
  )
}

export function Onboarding() {
  const router = useRouter()
  const session = useSession()
  const canEditStudio = useCan('studio.update')
  const [data, setData] = useState<Data | null>(null)
  const [current, setCurrent] = useState<OnboardingStepKey | 'done' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [specialties, setSpecialties] = useState<PhotographyType[]>([])

  useEffect(() => {
    Promise.all([
      api<OnboardingState>('/v1/onboarding'),
      api<PhotographerProfile>('/v1/me/profile'),
      api<Studio>('/v1/studio'),
    ])
      .then(async ([state, profile, studio]) => {
        const resumed = state.dismissed ? await api<OnboardingState>('/v1/onboarding/resume', { body: {} }) : state
        setData({ state: resumed, profile, studio })
        setSpecialties(profile.specialties as PhotographyType[])
        setCurrent(resumed.nextStep ?? 'done')
      })
      .catch((reason: unknown) => setError(errorMessage(reason)))
  }, [])

  const mark = async (step: OnboardingStepKey, mode: 'complete' | 'skip') => {
    setBusy(`${mode}:${step}`)
    setError(null)
    try {
      const state = await api<OnboardingState>(`/v1/onboarding/steps/${step}/${mode}`, { body: {} })
      setData((previous) => (previous ? { ...previous, state } : previous))
      setCurrent(state.completed ? 'done' : (nextAfter(state, step) ?? 'done'))
      window.scrollTo({ top: 0 })
    } catch (reason) {
      setError(errorMessage(reason))
    } finally {
      setBusy(null)
    }
  }

  const later = async () => {
    setBusy('dismiss')
    try {
      await api('/v1/onboarding/dismiss', { body: {} })
    } finally {
      router.push('/')
      router.refresh()
    }
  }

  if (!data || !current) {
    return (
      <div className="grid min-h-dvh place-items-center px-4">
        {error ? <Alert tone="danger">{error}</Alert> : <Spinner className="size-6 text-muted" />}
      </div>
    )
  }

  const { state } = data
  // Numérotation sur les seules étapes disponibles (cohérente avec « x / y étapes »).
  const availableSteps = state.steps.filter((step) => step.status !== 'unavailable')
  const position = availableSteps.findIndex((step) => step.key === current) + 1
  const total = availableSteps.length

  return (
    <div className="min-h-dvh space-y-2.5 p-2.5 sm:p-4 lg:grid lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-4 lg:space-y-0 lg:p-5">
      <Panel className="px-5 py-5 lg:sticky lg:top-5 lg:h-[calc(100dvh-40px)] lg:overflow-y-auto lg:px-6 lg:py-7">
        <div className="flex items-center justify-between lg:block">
          <Logo />
          <Button variant="ghost" size="sm" className="lg:hidden" onClick={later} loading={busy === 'dismiss'}>
            Terminer plus tard
          </Button>
        </div>
        <div className="mt-6 space-y-2 lg:mt-10">
          <p className="text-sm font-medium text-ink">Configuration de votre espace</p>
          <ProgressBar value={state.percent} label="Progression de la configuration" />
          <p className="text-xs text-muted">
            {state.completedCount} / {state.availableCount} étapes
          </p>
        </div>
        <ol className="mt-8 hidden space-y-1 lg:block">
          {state.steps.map((step) => {
            const number = availableSteps.findIndex((candidate) => candidate.key === step.key) + 1
            const done = step.status === 'completed' || step.status === 'skipped'
            const unavailable = step.status === 'unavailable'
            const active = step.key === current
            return (
              <li key={step.key}>
                <button
                  type="button"
                  disabled={unavailable}
                  onClick={() => setCurrent(step.key)}
                  aria-current={active ? 'step' : undefined}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm transition-colors',
                    active ? 'bg-surface-muted font-medium text-ink' : 'text-ink-soft hover:bg-surface-muted',
                    unavailable && 'cursor-not-allowed text-muted/70 hover:bg-transparent',
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'grid size-6 shrink-0 place-items-center rounded-full border text-xs',
                      done ? 'border-success-vivid bg-success-vivid text-white' : active ? 'border-ink text-ink' : 'border-line-strong text-muted',
                    )}
                  >
                    {done ? <Check className="size-3.5" /> : unavailable ? <Lock className="size-3" /> : number}
                  </span>
                  <span className="flex-1">
                    {step.title}
                    {unavailable ? (
                      <span className="block text-xs text-muted">
                        <span className="sr-only">Disponible avec : </span>
                        {step.availableIn}
                      </span>
                    ) : null}
                  </span>
                  {done ? <span className="sr-only">(terminée)</span> : null}
                </button>
              </li>
            )
          })}
        </ol>
        <div className="mt-8 hidden lg:block">
          <Button variant="ghost" size="sm" onClick={later} loading={busy === 'dismiss'}>
            Terminer plus tard
          </Button>
        </div>
      </Panel>

      <Panel role="main" className="px-4 py-8 sm:px-8 lg:min-h-[calc(100dvh-40px)] lg:px-16 lg:py-14">
        <div className="mx-auto max-w-2xl space-y-6">
          {error ? <Alert tone="danger">{error}</Alert> : null}

          {current === 'done' ? (
            <StepFrame eyebrow="C’est prêt" title="Votre espace est configuré" intro="Vous pourrez modifier toutes ces informations à tout moment depuis les paramètres.">
              <div className="space-y-4 rounded-2xl border border-line bg-surface p-6 text-sm text-ink-soft">
                <p>Prochaines étapes de Kliché :</p>
                <ul className="space-y-2">
                  {state.steps
                    .filter((step) => step.status === 'unavailable')
                    .map((step) => (
                      <li key={step.key} className="flex items-center gap-2">
                        <Lock className="size-3.5 text-muted" aria-hidden="true" />
                        {step.title} — {step.availableIn}
                      </li>
                    ))}
                </ul>
              </div>
              <StepActions>
                <Link href="/" className={buttonClasses('primary', 'lg')} onClick={() => router.refresh()}>
                  Accéder au tableau de bord
                </Link>
              </StepActions>
            </StepFrame>
          ) : null}

          {current === 'welcome' ? (
            <StepFrame eyebrow={`Étape ${position} sur ${total}`} title={`Bienvenue, ${session.user.firstName}`} intro="Kliché réunit en un seul espace tout ce qui se passe entre la séance photo et la livraison.">
              <ul className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                {[
                  ['Organiser', 'Prestations, clients et photos rangés au même endroit.'],
                  ['Faire choisir', 'Vos clients sélectionnent leurs photos depuis leur téléphone.'],
                  ['Livrer', 'Retouches suivies, galeries finales élégantes et sécurisées.'],
                ].map(([title, text]) => (
                  <li key={title} className="rounded-2xl bg-surface-muted p-5">
                    <p className="text-lg font-semibold tracking-tight text-ink">{title}</p>
                    <p className="mt-2 text-sm text-muted">{text}</p>
                  </li>
                ))}
              </ul>
              <p className="text-sm text-muted">Quelques minutes suffisent pour préparer votre espace. Vous pouvez vous arrêter et reprendre plus tard.</p>
              <StepActions>
                <Button size="lg" onClick={() => mark('welcome', 'complete')} loading={busy === 'complete:welcome'}>
                  Commencer
                </Button>
              </StepActions>
            </StepFrame>
          ) : null}

          {current === 'profile' ? (
            <StepFrame eyebrow={`Étape ${position} sur ${total}`} title="Votre profil professionnel" intro="Ces informations accompagneront vos galeries : c’est ce que vos clients verront de vous.">
              <ProfileForm
                initial={data.profile}
                submitLabel="Enregistrer et continuer"
                onSaved={async (profile) => {
                  setData((previous) => (previous ? { ...previous, profile } : previous))
                  await mark('profile', 'complete')
                }}
              />
            </StepFrame>
          ) : null}

          {current === 'photography_types' ? (
            <StepFrame eyebrow={`Étape ${position} sur ${total}`} title="Que photographiez-vous ?" intro="Choisissez une ou plusieurs catégories. Elles serviront à organiser vos prestations.">
              <SpecialtiesPicker value={specialties} onChange={setSpecialties} />
              <StepActions>
                <Button
                  size="lg"
                  disabled={specialties.length === 0}
                  loading={busy === 'complete:photography_types' || busy === 'save:types'}
                  onClick={async () => {
                    setBusy('save:types')
                    try {
                      const profile = await api<PhotographerProfile>('/v1/me/profile', { method: 'PATCH', body: { specialties } })
                      if (canEditStudio) await api('/v1/studio', { method: 'PATCH', body: { photographyTypes: specialties } })
                      setData((previous) => (previous ? { ...previous, profile } : previous))
                      await mark('photography_types', 'complete')
                    } catch (reason) {
                      setError(errorMessage(reason))
                      setBusy(null)
                    }
                  }}
                >
                  Continuer
                </Button>
              </StepActions>
            </StepFrame>
          ) : null}

          {current === 'studio' ? (
            <StepFrame eyebrow={`Étape ${position} sur ${total}`} title="Votre studio" intro="Le studio regroupe votre activité. Si vous travaillez en équipe, vous pourrez inviter vos collaborateurs lorsque le module Équipe sera livré.">
              {canEditStudio ? (
                <StudioForm
                  initial={data.studio}
                  canEdit
                  submitLabel="Enregistrer et continuer"
                  onSaved={async (studio) => {
                    setData((previous) => (previous ? { ...previous, studio } : previous))
                    await mark('studio', 'complete')
                  }}
                />
              ) : (
                <>
                  <StudioForm initial={data.studio} canEdit={false} />
                  <StepActions>
                    <Button size="lg" onClick={() => mark('studio', 'complete')} loading={busy === 'complete:studio'}>
                      Continuer
                    </Button>
                  </StepActions>
                </>
              )}
            </StepFrame>
          ) : null}

          {current === 'first_event' ? (
            <StepFrame eyebrow={`Étape ${position} sur ${total}`} title="Votre première prestation" intro="Une prestation regroupe une séance ou un événement : ses clients, son lieu, puis bientôt ses galeries et ses livraisons.">
              <FirstEventForm
                defaultType={specialties[0] ?? 'wedding'}
                onCreated={async () => {
                  const state = await api<OnboardingState>('/v1/onboarding')
                  setData((previous) => (previous ? { ...previous, state } : previous))
                  setCurrent(state.completed ? 'done' : (nextAfter(state, 'first_event') ?? 'done'))
                }}
              />
              <div className="flex justify-end">
                <Button variant="ghost" onClick={() => mark('first_event', 'skip')} loading={busy === 'skip:first_event'}>
                  Plus tard
                </Button>
              </div>
            </StepFrame>
          ) : null}

          {current === 'preferences' ? (
            <StepFrame eyebrow={`Étape ${position} sur ${total}`} title="Vos préférences" intro="Fuseau horaire et réglages proposés par défaut pour vos futures galeries.">
              <PreferencesForm studio={data.studio} submitLabel="Enregistrer et continuer" onSaved={() => mark('preferences', 'complete')} />
              <div className="flex justify-end">
                <Button variant="ghost" onClick={() => mark('preferences', 'skip')} loading={busy === 'skip:preferences'}>
                  Passer cette étape
                </Button>
              </div>
            </StepFrame>
          ) : null}

          {current === 'dashboard_tour' ? (
            <StepFrame eyebrow={`Étape ${position} sur ${total}`} title="Votre tableau de bord" intro="Votre point de départ chaque jour.">
              <ul className="space-y-3">
                {[
                  ['Navigation', 'Le menu de gauche (ou le bouton menu sur mobile) donne accès à chaque module. Les modules à venir y sont signalés avec leur phase de livraison.'],
                  ['Indicateurs', 'Prestations, galeries, sélections, téléchargements : chaque chiffre provient de vos données réelles et apparaît dès que le module correspondant est disponible.'],
                  ['Activités récentes', 'La chronologie de ce qui s’est passé sur votre compte et, bientôt, sur vos galeries.'],
                  ['Sécurité', 'Vos appareils connectés et votre mot de passe, gérables depuis Paramètres → Sécurité.'],
                ].map(([title, text]) => (
                  <li key={title} className="rounded-2xl bg-surface-muted p-5">
                    <p className="font-medium text-ink">{title}</p>
                    <p className="mt-1 text-sm text-muted">{text}</p>
                  </li>
                ))}
              </ul>
              <StepActions>
                <Button variant="ghost" onClick={() => mark('dashboard_tour', 'skip')} loading={busy === 'skip:dashboard_tour'}>
                  Passer
                </Button>
                <Button size="lg" onClick={() => mark('dashboard_tour', 'complete')} loading={busy === 'complete:dashboard_tour'}>
                  J’ai compris
                </Button>
              </StepActions>
            </StepFrame>
          ) : null}
        </div>
      </Panel>
    </div>
  )
}
