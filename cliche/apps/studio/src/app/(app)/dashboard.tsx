'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { ArrowRight, CircleDashed, Clock, ShieldCheck, Sparkles } from 'lucide-react'
import type { DashboardResponse } from '@cliche/contracts'
import { Alert, Badge, Button, Card, CardBody, CardHeader, ProgressBar, Spinner, buttonClasses } from '@cliche/ui'
import { PageHeader } from '@/components/app-shell'
import { EmailVerificationBanner } from '@/components/email-verification-banner'
import { useSession } from '@/components/session-context'
import { api, errorMessage } from '@/lib/api'
import { activityLabel, formatDate, formatDateTime, formatRelative } from '@/lib/format'

export function Dashboard() {
  const session = useSession()
  const timeZone = session.user.preferences.timezone
  const [data, setData] = useState<DashboardResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    setError(null)
    api<DashboardResponse>('/v1/dashboard')
      .then(setData)
      .catch((reason: unknown) => setError(errorMessage(reason)))
  }, [])
  useEffect(load, [load])

  if (error) {
    return (
      <Alert tone="danger" title="Tableau de bord indisponible" action={<Button size="sm" variant="secondary" onClick={load}>Réessayer</Button>}>
        {error}
      </Alert>
    )
  }
  if (!data) {
    return (
      <div className="flex items-center gap-3 py-20 text-muted" role="status">
        <Spinner className="size-5" /> Chargement du tableau de bord…
      </div>
    )
  }

  const { onboarding } = data
  return (
    <>
      <PageHeader
        title={`Bonjour ${data.account.firstName}`}
        description={`${data.studio.name} · ${new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full', timeZone }).format(new Date())}`}
      />

      <div className="space-y-6">
        {!data.account.emailVerified ? <EmailVerificationBanner email={session.user.email} /> : null}

        {!onboarding.completed ? (
          <Card className="overflow-hidden">
            <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
              <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                <Sparkles className="size-5" />
              </span>
              <div className="min-w-0 flex-1 space-y-2">
                <p className="font-semibold text-ink">Terminez la configuration de votre espace</p>
                <p className="text-sm text-muted">
                  {onboarding.completedCount} étape{onboarding.completedCount > 1 ? 's' : ''} sur {onboarding.availableCount} · prochaine étape :{' '}
                  {onboarding.steps.find((step) => step.key === onboarding.nextStep)?.title ?? '—'}
                </p>
                <ProgressBar value={onboarding.percent} label="Progression de la configuration" className="max-w-md" />
              </div>
              <Link href="/bienvenue" className={buttonClasses('primary', 'md', 'shrink-0')}>
                {onboarding.completedCount > 0 ? 'Reprendre' : 'Commencer'} <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </Card>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader
              title="Indicateurs d’activité"
              description="Ils apparaîtront ici au fur et à mesure de la livraison des modules. Aucun chiffre n’est affiché tant qu’il ne repose pas sur vos données réelles."
            />
            <CardBody>
              <ul className="grid gap-3 sm:grid-cols-2">
                {data.modules.map((module) => (
                  <li key={module.key} className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-line-strong px-4 py-3">
                    <span className="flex items-center gap-2.5 text-sm text-ink-soft">
                      <CircleDashed className="size-4 text-muted" aria-hidden="true" />
                      {module.label}
                    </span>
                    <Badge tone="neutral">Phase {module.phase}</Badge>
                  </li>
                ))}
              </ul>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Profil public" description="Ce que vos clients verront sur leurs galeries." />
            <CardBody className="space-y-4">
              <div className="flex items-baseline justify-between">
                <span className="font-display text-4xl text-ink">{data.profile.completeness}%</span>
                <span className="text-sm text-muted">complété</span>
              </div>
              <ProgressBar value={data.profile.completeness} label="Complétude du profil" />
              {data.profile.missing.length > 0 ? (
                <ul className="space-y-1.5 text-sm text-ink-soft">
                  {data.profile.missing.map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <span aria-hidden="true" className="size-1.5 rounded-full bg-line-strong" />
                      {item}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-success">Votre profil est complet.</p>
              )}
              <Link href="/parametres" className={buttonClasses('secondary', 'sm')}>
                Compléter mon profil
              </Link>
            </CardBody>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader title="Activités récentes" />
            <CardBody>
              {data.activity.length === 0 ? (
                <p className="text-sm text-muted">Aucune activité pour le moment.</p>
              ) : (
                <ol className="relative space-y-5 border-l border-line pl-6">
                  {data.activity.map((item) => (
                    <li key={item.id} className="relative">
                      <span aria-hidden="true" className="absolute -left-[29px] top-1.5 size-2.5 rounded-full border-2 border-surface bg-accent" />
                      <p className="text-sm font-medium text-ink">{activityLabel(item.action, item.metadata)}</p>
                      <p className="text-xs text-muted">
                        <time dateTime={item.occurredAt} title={formatDateTime(item.occurredAt, timeZone)}>
                          {formatRelative(item.occurredAt)}
                        </time>
                        {item.actorName ? ` · ${item.actorName}` : null}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Compte et sécurité" />
            <CardBody className="space-y-4 text-sm">
              <dl className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-2 text-muted"><ShieldCheck className="size-4" aria-hidden="true" /> Appareils connectés</dt>
                  <dd className="font-medium text-ink">{data.account.activeSessions}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-2 text-muted"><Clock className="size-4" aria-hidden="true" /> Dernière connexion</dt>
                  <dd className="text-right font-medium text-ink">{data.account.lastLoginAt ? formatDateTime(data.account.lastLoginAt, timeZone) : '—'}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted">Membre depuis</dt>
                  <dd className="font-medium text-ink">{formatDate(data.account.memberSince, timeZone)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted">Membres du studio</dt>
                  <dd className="font-medium text-ink">{data.team.activeMembers}</dd>
                </div>
              </dl>
              <Link href="/parametres?onglet=securite" className={buttonClasses('secondary', 'sm')}>
                Gérer la sécurité
              </Link>
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  )
}
