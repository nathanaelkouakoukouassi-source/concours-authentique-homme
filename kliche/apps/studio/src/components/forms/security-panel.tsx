'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import { Monitor, Smartphone } from 'lucide-react'
import { changePasswordInputSchema, PASSWORD_MIN_LENGTH, type DeviceSession } from '@kliche/contracts'
import { Alert, Badge, Button, Card, CardBody, CardHeader, Field, Input, Spinner } from '@kliche/ui'
import { useSession } from '@/components/session-context'
import { api, errorMessage } from '@/lib/api'
import { formatDateTime, formatRelative } from '@/lib/format'
import { useForm } from '@/lib/use-form'
import { SaveBar } from './save-bar'

function ChangePasswordForm({ onChanged }: { onChanged: () => void }) {
  const [message, setMessage] = useState<string | null>(null)
  const form = useForm({
    initial: { currentPassword: '', newPassword: '', newPasswordConfirmation: '' },
    schema: changePasswordInputSchema,
    onSubmit: async (values) => {
      const result = await api<{ revokedSessions: number }>('/v1/auth/password/change', { body: values })
      form.setValues({ currentPassword: '', newPassword: '', newPasswordConfirmation: '' })
      setMessage(
        result.revokedSessions > 0
          ? `Mot de passe modifié. ${result.revokedSessions} autre(s) appareil(s) déconnecté(s).`
          : 'Mot de passe modifié.',
      )
      onChanged()
    },
  })
  const bind = (key: keyof typeof form.values) => ({
    value: form.values[key],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
      setMessage(null)
      form.set(key, event.target.value)
    },
  })
  return (
    <form onSubmit={form.handleSubmit} noValidate className="space-y-5">
      {message ? <Alert tone="success">{message}</Alert> : null}
      <Field label="Mot de passe actuel" error={form.errors.currentPassword}>
        {(props) => <Input {...props} type="password" autoComplete="current-password" {...bind('currentPassword')} />}
      </Field>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field label="Nouveau mot de passe" hint={`Au moins ${PASSWORD_MIN_LENGTH} caractères.`} error={form.errors.newPassword}>
          {(props) => <Input {...props} type="password" autoComplete="new-password" {...bind('newPassword')} />}
        </Field>
        <Field label="Confirmation" error={form.errors.newPasswordConfirmation}>
          {(props) => <Input {...props} type="password" autoComplete="new-password" {...bind('newPasswordConfirmation')} />}
        </Field>
      </div>
      <SaveBar formError={form.formError} submitting={form.submitting} savedAt={null} label="Modifier le mot de passe" />
    </form>
  )
}

function DeviceList() {
  const { user } = useSession()
  const router = useRouter()
  const [devices, setDevices] = useState<DeviceSession[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState<string | null>(null)

  const load = useCallback(() => {
    api<{ items: DeviceSession[] }>('/v1/auth/sessions')
      .then((result) => setDevices(result.items))
      .catch((reason: unknown) => setError(errorMessage(reason)))
  }, [])
  useEffect(load, [load])

  const run = async (key: string, action: () => Promise<unknown>, after?: () => void) => {
    setPending(key)
    setError(null)
    try {
      await action()
      after ? after() : load()
    } catch (reason) {
      setError(errorMessage(reason))
    } finally {
      setPending(null)
    }
  }
  const leave = () => {
    router.replace('/connexion')
    router.refresh()
  }

  return (
    <div className="space-y-4">
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {!devices ? (
        <div className="flex items-center gap-2 text-sm text-muted" role="status">
          <Spinner className="size-4" /> Chargement des appareils…
        </div>
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {devices.map((device) => {
            const Icon = /iPhone|Android|iPad/.test(device.device) ? Smartphone : Monitor
            return (
              <li key={device.id} className="flex flex-wrap items-center gap-4 px-4 py-3">
                <Icon className="size-5 text-muted" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink">
                    {device.device}
                    {device.current ? <Badge tone="success">Cet appareil</Badge> : null}
                  </p>
                  <p className="text-xs text-muted">
                    Connecté le {formatDateTime(device.createdAt, user.preferences.timezone)} · actif {formatRelative(device.lastSeenAt)}
                  </p>
                </div>
                {!device.current ? (
                  <Button size="sm" variant="secondary" loading={pending === device.id} onClick={() => run(device.id, () => api(`/v1/auth/sessions/${device.id}`, { method: 'DELETE' }))}>
                    Déconnecter
                  </Button>
                ) : null}
              </li>
            )
          })}
        </ul>
      )}
      <div className="flex flex-wrap justify-end gap-3">
        <Button
          variant="secondary"
          disabled={!devices || devices.length < 2}
          loading={pending === 'others'}
          onClick={() => run('others', () => api('/v1/auth/sessions/revoke-all', { body: { keepCurrent: true } }))}
        >
          Déconnecter les autres appareils
        </Button>
        <Button
          variant="danger"
          loading={pending === 'all'}
          onClick={() => run('all', () => api('/v1/auth/sessions/revoke-all', { body: { keepCurrent: false } }), leave)}
        >
          Se déconnecter partout
        </Button>
      </div>
    </div>
  )
}

export function SecurityPanel() {
  const [version, setVersion] = useState(0)
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Mot de passe" description="Modifier votre mot de passe déconnecte vos autres appareils." />
        <CardBody>
          <ChangePasswordForm onChanged={() => setVersion((value) => value + 1)} />
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Appareils connectés" description="Chaque connexion ouvre une session distincte, que vous pouvez fermer à tout moment." />
        <CardBody>
          <DeviceList key={version} />
        </CardBody>
      </Card>
    </div>
  )
}
