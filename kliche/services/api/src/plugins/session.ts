import { and, asc, desc, eq, isNull } from 'drizzle-orm'
import type { FastifyReply, FastifyRequest } from 'fastify'
import { generateToken, hashToken, keyedHash } from '@kliche/auth'
import {
  sessions,
  studioMembers,
  studioRoles,
  studios,
  users,
  type Executor,
} from '@kliche/database'
import { hasPermission, type StudioPermission } from '@kliche/permissions'
import type { App, AppDeps } from '../context'
import { errors } from '../lib/errors'

export type User = typeof users.$inferSelect

export interface Membership {
  id: string
  studio: { id: string; name: string; slug: string; kind: 'solo' | 'team'; ownerId: string }
  role: { id: string; key: string; name: string }
  permissions: string[]
}

export interface AuthContext {
  sessionId: string
  sessionExpiresAt: Date
  scope: 'studio' | 'admin'
  user: User
  membership: Membership | null
}

declare module 'fastify' {
  interface FastifyRequest {
    auth: AuthContext | null
    /** Empreinte HMAC de l'adresse IP (jamais l'IP en clair dans la base). */
    ipHash: string
  }
}

const LAST_SEEN_RESOLUTION_MS = 5 * 60 * 1000

export async function loadMemberships(db: Executor, userId: string): Promise<Membership[]> {
  const rows = await db
    .select({
      id: studioMembers.id,
      studioId: studios.id,
      studioName: studios.name,
      studioSlug: studios.slug,
      studioKind: studios.kind,
      ownerId: studios.ownerId,
      roleId: studioRoles.id,
      roleKey: studioRoles.key,
      roleName: studioRoles.name,
      permissions: studioRoles.permissions,
    })
    .from(studioMembers)
    .innerJoin(studios, eq(studios.id, studioMembers.studioId))
    .innerJoin(studioRoles, eq(studioRoles.id, studioMembers.roleId))
    .where(and(eq(studioMembers.userId, userId), eq(studioMembers.status, 'active'), isNull(studios.deletedAt)))
    .orderBy(desc(eq(studios.ownerId, userId)), asc(studioMembers.createdAt))
  return rows.map((row) => ({
    id: row.id,
    studio: { id: row.studioId, name: row.studioName, slug: row.studioSlug, kind: row.studioKind, ownerId: row.ownerId },
    role: { id: row.roleId, key: row.roleKey, name: row.roleName },
    permissions: row.permissions,
  }))
}

export async function createSession(
  db: Executor,
  deps: Pick<AppDeps, 'config'>,
  input: { userId: string; scope: 'studio' | 'admin'; activeStudioId: string | null; userAgent: string | null; ipHash: string },
) {
  const token = generateToken()
  const expiresAt = new Date(Date.now() + deps.config.session.ttlDays * 24 * 3600 * 1000)
  const [session] = await db
    .insert(sessions)
    .values({
      userId: input.userId,
      tokenHash: hashToken(token),
      scope: input.scope,
      activeStudioId: input.activeStudioId,
      userAgent: input.userAgent?.slice(0, 512) ?? null,
      ipHash: input.ipHash,
      expiresAt,
    })
    .returning({ id: sessions.id })
  return { id: session!.id, token, expiresAt }
}

export function setSessionCookie(reply: FastifyReply, deps: Pick<AppDeps, 'config'>, token: string, expiresAt: Date) {
  reply.setCookie(deps.config.session.cookieName, token, {
    httpOnly: true,
    secure: deps.config.session.secure,
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
  })
}

export function clearSessionCookie(reply: FastifyReply, deps: Pick<AppDeps, 'config'>) {
  reply.clearCookie(deps.config.session.cookieName, {
    httpOnly: true,
    secure: deps.config.session.secure,
    sameSite: 'lax',
    path: '/',
  })
}

/**
 * Résout la session à chaque requête : cookie → empreinte → session valide
 * (non révoquée, non expirée, compte actif) → studio actif et permissions.
 */
export function registerSession(app: App, deps: AppDeps) {
  app.decorateRequest('auth', null)
  app.decorateRequest('ipHash', '')

  app.addHook('onRequest', async (request, reply) => {
    request.ipHash = keyedHash(deps.config.secretKey, request.ip, 'ip')
    const token = request.cookies[deps.config.session.cookieName]
    if (!token) return
    const now = new Date()
    const [row] = await deps.db
      .select({ session: sessions, user: users })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(eq(sessions.tokenHash, hashToken(token)))
      .limit(1)
    if (!row || row.session.revokedAt || row.session.expiresAt <= now || row.user.status !== 'active') {
      clearSessionCookie(reply, deps)
      return
    }
    const { session, user } = row

    const memberships = session.scope === 'studio' ? await loadMemberships(deps.db, user.id) : []
    const membership =
      memberships.find((candidate) => candidate.studio.id === session.activeStudioId) ?? memberships[0] ?? null

    const updates: Partial<typeof sessions.$inferInsert> = {}
    if (now.getTime() - session.lastSeenAt.getTime() > LAST_SEEN_RESOLUTION_MS) updates.lastSeenAt = now
    if ((membership?.studio.id ?? null) !== session.activeStudioId) updates.activeStudioId = membership?.studio.id ?? null
    // Session glissante : prolongée quand plus de la moitié de sa durée est écoulée.
    const ttlMs = deps.config.session.ttlDays * 24 * 3600 * 1000
    let expiresAt = session.expiresAt
    if (session.expiresAt.getTime() - now.getTime() < ttlMs / 2) {
      expiresAt = new Date(now.getTime() + ttlMs)
      updates.expiresAt = expiresAt
      setSessionCookie(reply, deps, token, expiresAt)
    }
    if (Object.keys(updates).length > 0) {
      await deps.db.update(sessions).set(updates).where(eq(sessions.id, session.id))
    }

    request.auth = {
      sessionId: session.id,
      sessionExpiresAt: expiresAt,
      scope: session.scope,
      user,
      membership,
    }
  })
}

/** Exige une session de l'application Studio. */
export function requireAuth(request: FastifyRequest): AuthContext {
  if (!request.auth || request.auth.scope !== 'studio') throw errors.unauthenticated()
  return request.auth
}

/**
 * Exige un studio actif et, le cas échéant, une permission. La vérification
 * est faite ici, côté serveur, pour chaque requête : masquer un bouton dans
 * l'interface ne suffit jamais.
 */
export function requireStudio(
  request: FastifyRequest,
  permission?: StudioPermission,
): AuthContext & { membership: Membership } {
  const auth = requireAuth(request)
  if (!auth.membership) throw errors.forbidden('Aucun studio actif pour ce compte.')
  if (permission && !hasPermission(auth.membership.permissions, permission)) throw errors.forbidden()
  return auth as AuthContext & { membership: Membership }
}
