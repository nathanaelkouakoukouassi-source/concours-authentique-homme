'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { ArrowRight, Building2, CircleDashed, Mail, Monitor, RotateCw, ShieldCheck, Smartphone, Sparkles, Trash2 } from 'lucide-react'
import type { DashboardResponse, DeviceSession } from '@kliche/contracts'
import { Alert, Badge, Button, Card, CardBody, CardHeader, Chip, IconButton, PillGauge, RadialGauge, Skeleton, buttonClasses } from '@kliche/ui'
import { PageHeader } from '@/components/app-shell'
import { useSession } from '@/components/session-context'
import { api, errorMessage } from '@/lib/api'
import { activityLabel, formatDate, formatDateTime, formatRelative } from '@/lib/format'

interface Data {
  dashboard: DashboardResponse
  devices: DeviceSession[]
  loadedAt: number
}

function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(timer)
  }, [intervalMs])
  return now
}

function DashboardSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12" aria-busy="true" aria-label="Chargement du tableau de bord">
      {['lg:col-span-4 h-72', 'lg:col-span-4 h-72', 'lg:col-span-4 h-72', 'lg:col-span-3 h-80', 'lg:col-span-5 h-80', 'lg:col-span-4 h-80'].map((classes, index) => (
        <Skeleton key={index} className={`rounded-[var(--radius-card)] ${classes}`} />
      ))}
    </div>
  )
}

function SetupCard({ onboarding }: { onboarding: DashboardResponse['onboarding'] }) {
  const next = onboarding.steps.find((step) => step.key === onboarding.nextStep)
  return (
    <Card className="flex h-full flex-col">
      <CardHeader icon={<Sparkles className="size-4" />} title="Configuration" description={onboarding.completed ? 'Votre espace est prêt.' : 'Préparez votre espace en quelques minutes.'} />
      <CardBody className="flex flex-1 flex-col items-center justify-between gap-4">
        <RadialGauge value={onboarding.percent} label="Progression de la configuration">
          <span className="block text-3xl font-semibold tracking-tight text-ink">{onboarding.percent}&#8239;%</span>
          <span className="text-xs text-muted">
            {onboarding.completedCount} / {onboarding.availableCount} étapes
          </span>
        </RadialGauge>
        {onboarding.completed ? (
          <p className="text-center text-sm text-success">Configuration terminée</p>
        ) : (
          <div className="flex w-full items-center justify-between gap-3 rounded-2xl bg-surface-muted px-4 py-3">
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider text-muted">Prochaine étape</p>
              <p className="text-sm font-medium leading-snug text-ink">{next?.title ?? '—'}</p>
            </div>
            <Link href="/bienvenue" className={buttonClasses('primary', 'sm', 'shrink-0')}>
              {onboarding.completedCount > 0 ? 'Reprendre' : 'Commencer'} <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        )}
      </CardBody>
    </Card>
  )
}

function EmailCard({ verified, email }: { verified: boolean; email: string }) {
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | { error: string }>('idle')
  const resend = async () => {
    setState('sending')
    try {
      await api('/v1/auth/email/resend', { body: {} })
      setState('sent')
    } catch (error) {
      setState({ error: errorMessage(error) })
    }
  }
  return (
    <Card>
      <CardHeader
        icon={<Mail className="size-4" />}
        title="Adresse email"
        action={verified ? <Badge tone="success">Confirmée</Badge> : <Badge tone="warning">À confirmer</Badge>}
      />
      <CardBody className="space-y-2">
        <p className="truncate text-sm text-ink">{email}</p>
        {verified ? (
          <p className="text-[13px] text-muted">Votre compte peut partager des galeries en toute sécurité.</p>
        ) : state === 'sent' ? (
          <p role="status" className="text-[13px] text-success">Nouveau lien envoyé, valable 48 heures.</p>
        ) : (
          <div className="space-y-1">
            <p className="text-[13px] text-muted">Ouvrez le lien reçu par email pour confirmer votre adresse.</p>
            {typeof state === 'object' ? <p role="alert" className="text-[13px] text-danger">{state.error}</p> : null}
            <Button variant="link" size="sm" onClick={resend} loading={state === 'sending'}>
              Renvoyer l’email
            </Button>
          </div>
        )}
      </CardBody>
    </Card>
  )
}

function StudioCard({ dashboard }: { dashboard: DashboardResponse }) {
  return (
    <Card>
      <CardHeader
        icon={<Building2 className="size-4" />}
        title={dashboard.studio.name}
        description={dashboard.studio.kind === 'solo' ? 'Photographe indépendant' : 'Studio en équipe'}
        action={
          <Link href="/parametres?onglet=studio" className="text-[13px] font-medium text-link hover:underline">
            Modifier
          </Link>
        }
      />
      <CardBody>
        <dl className="grid grid-cols-2 gap-2 text-[13px]">
          <div className="rounded-xl bg-surface-muted px-3 py-2">
            <dt className="text-muted">Membres</dt>
            <dd className="text-base font-semibold text-ink">{dashboard.team.activeMembers}</dd>
          </div>
          <div className="rounded-xl bg-surface-muted px-3 py-2">
            <dt className="text-muted">Depuis</dt>
            <dd className="font-semibold text-ink">{formatDate(dashboard.account.memberSince)}</dd>
          </div>
        </dl>
      </CardBody>
    </Card>
  )
}

function DevicesCard({ devices, lastLoginAt, timeZone, onChanged }: { devices: DeviceSession[]; lastLoginAt: string | null; timeZone: string; onChanged: () => void }) {
  const [pending, setPending] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const revoke = async (id: string) => {
    setPending(id)
    setError(null)
    try {
      await api(`/v1/auth/sessions/${id}`, { method: 'DELETE' })
      onChanged()
    } catch (reason) {
      setError(errorMessage(reason))
    } finally {
      setPending(null)
    }
  }
  return (
    <Card className="flex h-full flex-col">
      <CardHeader
        icon={<ShieldCheck className="size-4" />}
        title="Appareils connectés"
        description={`${devices.length} appareil${devices.length > 1 ? 's' : ''} actif${devices.length > 1 ? 's' : ''}`}
      />
      <CardBody className="flex flex-1 flex-col gap-3">
        {error ? <p role="alert" className="text-[13px] text-danger">{error}</p> : null}
        <ul className="space-y-2">
          {devices.slice(0, 4).map((device) => {
            const Icon = /iPhone|Android|iPad/.test(device.device) ? Smartphone : Monitor
            return (
              <li key={device.id} className="flex items-center gap-3 rounded-2xl border border-line px-3 py-2.5">
                <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-muted text-ink-soft">
                  <Icon className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium text-ink">{device.device}</p>
                  <p className="truncate text-xs text-muted" title={formatDateTime(device.lastSeenAt, timeZone)}>
                    {device.current ? 'Cet appareil' : `Actif ${formatRelative(device.lastSeenAt)}`}
                  </p>
                </div>
                {device.current ? (
                  <Badge tone="success">Actuel</Badge>
                ) : (
                  <IconButton label={`Déconnecter ${device.device}`} onClick={() => revoke(device.id)} disabled={pending === device.id} className="hover:text-danger">
                    <Trash2 className="size-4" aria-hidden="true" />
                  </IconButton>
                )}
              </li>
            )
          })}
        </ul>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-[13px]">
          <span className="text-muted">
            Dernière connexion : <span className="text-ink">{lastLoginAt ? formatDateTime(lastLoginAt, timeZone) : '—'}</span>
          </span>
          <Link href="/parametres?onglet=securite" className="font-medium text-link hover:underline">
            Gérer la sécurité
          </Link>
        </div>
      </CardBody>
    </Card>
  )
}

function ProfileCard({ profile }: { profile: DashboardResponse['profile'] }) {
  return (
    <Card className="flex h-full flex-col">
      <CardHeader title="Profil public" description="Ce que vos clients verront." />
      <CardBody className="flex flex-1 flex-col gap-4">
        <div className="flex items-center gap-5">
          <PillGauge value={profile.completeness} label="Complétude du profil public" />
          <div>
            <p className="text-3xl font-semibold tracking-tight text-ink">{profile.completeness}&#8239;%</p>
            <p className="text-xs text-muted">{profile.missing.length === 0 ? 'Profil complet' : `${profile.missing.length} élément${profile.missing.length > 1 ? 's' : ''} à compléter`}</p>
          </div>
        </div>
        {profile.missing.length > 0 ? (
          <ul className="space-y-1 text-[13px] text-ink-soft">
            {profile.missing.slice(0, 4).map((item) => (
              <li key={item} className="flex items-center gap-2">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-line-strong" />
                {item}
              </li>
            ))}
          </ul>
        ) : null}
        <Link href="/parametres?onglet=profil" className="mt-auto text-[13px] font-medium text-link hover:underline">
          Compléter mon profil
        </Link>
      </CardBody>
    </Card>
  )
}

function ActivityCard({ activity, timeZone }: { activity: DashboardResponse['activity']; timeZone: string }) {
  return (
    <Card className="h-full">
      <CardHeader title="Activités récentes" description="Ce qui s’est passé sur votre compte." />
      <CardBody>
        {activity.length === 0 ? (
          <p className="text-sm text-muted">Aucune activité pour le moment.</p>
        ) : (
          <ol className="space-y-1">
            {activity.slice(0, 7).map((item) => (
              <li key={item.id} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-surface-muted">
                <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-accent" />
                <span className="min-w-0 flex-1 truncate text-[13px] text-ink">{activityLabel(item.action, item.metadata)}</span>
                <time dateTime={item.occurredAt} title={formatDateTime(item.occurredAt, timeZone)} className="shrink-0 text-xs text-muted">
                  {formatRelative(item.occurredAt)}
                </time>
              </li>
            ))}
          </ol>
        )}
      </CardBody>
    </Card>
  )
}

function ModulesCard({ modules }: { modules: DashboardResponse['modules'] }) {
  return (
    <Card dashed className="flex h-full flex-col">
      <CardHeader title="Bientôt dans Kliché" description="Les indicateurs apparaîtront ici avec vos vraies données." />
      <CardBody>
        <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-1">
          {modules.map((module) => (
            <li key={module.key} className="flex items-center justify-between gap-2 rounded-xl bg-surface-muted px-3 py-2 text-[13px] text-ink-soft">
              <span className="flex min-w-0 items-center gap-2">
                <CircleDashed className="size-3.5 shrink-0 text-muted" aria-hidden="true" />
                <span className="truncate">{module.label}</span>
              </span>
              <span className="shrink-0 text-[11px] font-semibold text-muted">P{module.phase}</span>
            </li>
          ))}
        </ul>
      </CardBody>
    </Card>
  )
}

export function Dashboard() {
  const session = useSession()
  const timeZone = session.user.preferences.timezone
  const now = useNow()
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)

  const load = useCallback(async () => {
    setRefreshing(true)
    setError(null)
    try {
      const [dashboard, sessions] = await Promise.all([
        api<DashboardResponse>('/v1/dashboard'),
        api<{ items: DeviceSession[] }>('/v1/auth/sessions'),
      ])
      setData({ dashboard, devices: sessions.items, loadedAt: Date.now() })
    } catch (reason) {
      setError(errorMessage(reason))
    } finally {
      setRefreshing(false)
    }
  }, [])
  useEffect(() => {
    void load()
  }, [load])

  const today = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone }).format(new Date(now))

  return (
    <>
      <PageHeader
        title={`Bonjour ${session.user.firstName}`}
        description={`Aujourd’hui, ${today}`}
        action={
          <div className="flex items-center gap-2 text-[13px] text-muted">
            {data ? <span role="status">Mis à jour {formatRelative(new Date(data.loadedAt).toISOString(), now)}</span> : null}
            <Button variant="soft" size="sm" onClick={() => void load()} loading={refreshing} icon={<RotateCw className="size-3.5" aria-hidden="true" />}>
              Actualiser
            </Button>
          </div>
        }
      >
        {data ? (
          <div className="-mx-1 flex flex-wrap gap-2 px-1">
            <Chip dot="success">{data.dashboard.studio.name}</Chip>
            <Chip>Profil {data.dashboard.profile.completeness}&#8239;%</Chip>
            <Chip dot={data.dashboard.onboarding.completed ? 'success' : 'warning'}>
              Configuration {data.dashboard.onboarding.completedCount}/{data.dashboard.onboarding.availableCount}
            </Chip>
            <Chip dot={data.dashboard.account.emailVerified ? 'success' : 'warning'}>
              {data.dashboard.account.emailVerified ? 'Email confirmé' : 'Email à confirmer'}
            </Chip>
          </div>
        ) : null}
      </PageHeader>

      {error && !data ? (
        <Alert tone="danger" title="Tableau de bord indisponible" action={<Button size="sm" variant="secondary" onClick={() => void load()}>Réessayer</Button>}>
          {error}
        </Alert>
      ) : !data ? (
        <DashboardSkeleton />
      ) : (
        <div className="grid animate-fade-in grid-cols-1 gap-4 lg:grid-cols-12">
          {error ? <Alert tone="danger" className="lg:col-span-12">{error}</Alert> : null}
          <div className="lg:col-span-4">
            <SetupCard onboarding={data.dashboard.onboarding} />
          </div>
          <div className="flex flex-col gap-4 lg:col-span-4">
            <EmailCard verified={data.dashboard.account.emailVerified} email={session.user.email} />
            <StudioCard dashboard={data.dashboard} />
          </div>
          <div className="lg:col-span-4">
            <DevicesCard devices={data.devices} lastLoginAt={data.dashboard.account.lastLoginAt} timeZone={timeZone} onChanged={() => void load()} />
          </div>
          <div className="lg:col-span-3">
            <ProfileCard profile={data.dashboard.profile} />
          </div>
          <div className="lg:col-span-5">
            <ActivityCard activity={data.dashboard.activity} timeZone={timeZone} />
          </div>
          <div className="lg:col-span-4">
            <ModulesCard modules={data.dashboard.modules} />
          </div>
        </div>
      )}
    </>
  )
}
