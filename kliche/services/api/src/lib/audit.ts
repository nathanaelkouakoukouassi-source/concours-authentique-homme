import { auditLogs, type Executor } from '@kliche/database'

/**
 * Vocabulaire des actions journalisées. Le journal sert à la sécurité
 * (§22.6, §27) et alimente la chronologie du tableau de bord.
 */
export type AuditAction =
  | 'account.created'
  | 'account.updated'
  | 'auth.login'
  | 'auth.login_failed'
  | 'auth.logout'
  | 'auth.email_verified'
  | 'auth.email_verification_requested'
  | 'auth.password_reset_requested'
  | 'auth.password_reset'
  | 'auth.password_changed'
  | 'auth.session_revoked'
  | 'auth.sessions_revoked'
  | 'profile.updated'
  | 'studio.updated'
  | 'onboarding.step_completed'
  | 'onboarding.step_skipped'
  | 'onboarding.completed'
  | 'onboarding.dismissed'
  | 'onboarding.resumed'
  | 'client.created'
  | 'client.updated'
  | 'client.deleted'
  | 'event.created'
  | 'event.updated'
  | 'event.status_changed'
  | 'event.clients_updated'
  | 'event.finance_updated'
  | 'event.deleted'

export interface AuditEntry {
  action: AuditAction
  actorUserId?: string | null
  actorType?: 'user' | 'platform_admin' | 'client' | 'system'
  studioId?: string | null
  entityType?: string
  entityId?: string
  metadata?: Record<string, unknown>
  ipHash?: string | null
}

export async function audit(db: Executor, entry: AuditEntry): Promise<void> {
  await db.insert(auditLogs).values({
    action: entry.action,
    actorType: entry.actorType ?? 'user',
    actorUserId: entry.actorUserId ?? null,
    studioId: entry.studioId ?? null,
    entityType: entry.entityType ?? null,
    entityId: entry.entityId ?? null,
    metadata: entry.metadata ?? {},
    ipHash: entry.ipHash ?? null,
  })
}

/** Actions affichées dans la chronologie « Activités récentes » du photographe. */
export const DASHBOARD_ACTIVITY_ACTIONS: AuditAction[] = [
  'account.created',
  'auth.email_verified',
  'auth.password_changed',
  'auth.password_reset',
  'auth.sessions_revoked',
  'profile.updated',
  'studio.updated',
  'onboarding.completed',
  'client.created',
  'event.created',
  'event.status_changed',
]
