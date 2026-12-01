import { and, count, eq, gt, isNull, ne } from 'drizzle-orm'
import type { SessionResponse } from '@cliche/contracts'
import { userPreferencesSchema } from '@cliche/contracts'
import { sessions, users, type Executor } from '@cliche/database'
import { effectivePermissions } from '@cliche/permissions'
import type { AuthContext, User } from '../../plugins/session'
import { computeOnboardingState, loadOnboarding } from '../onboarding/service'

export function serializeUser(user: User) {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    phone: user.phone,
    country: user.country,
    city: user.city,
    emailVerified: user.emailVerifiedAt !== null,
    preferences: userPreferencesSchema.parse(user.preferences ?? {}),
    createdAt: user.createdAt.toISOString(),
  }
}

export async function buildSessionResponse(db: Executor, auth: AuthContext): Promise<SessionResponse> {
  const onboarding = computeOnboardingState(await loadOnboarding(db, auth.user.id))
  return {
    user: serializeUser(auth.user),
    studio: auth.membership
      ? {
          id: auth.membership.studio.id,
          name: auth.membership.studio.name,
          slug: auth.membership.studio.slug,
          kind: auth.membership.studio.kind,
          role: { key: auth.membership.role.key, name: auth.membership.role.name },
        }
      : null,
    permissions: auth.membership ? effectivePermissions(auth.membership.permissions) : [],
    session: { id: auth.sessionId, expiresAt: auth.sessionExpiresAt.toISOString() },
    onboarding: { completed: onboarding.completed, dismissed: onboarding.dismissed },
  }
}

export async function findUserByEmail(db: Executor, email: string): Promise<User | null> {
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1)
  return user ?? null
}

export async function findUserById(db: Executor, id: string): Promise<User | null> {
  const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1)
  return user ?? null
}

/** Révoque les sessions actives d'un utilisateur, sauf éventuellement une. */
export async function revokeUserSessions(
  db: Executor,
  input: { userId: string; exceptSessionId?: string; reason: string },
): Promise<number> {
  const conditions = [eq(sessions.userId, input.userId), isNull(sessions.revokedAt)]
  if (input.exceptSessionId) conditions.push(ne(sessions.id, input.exceptSessionId))
  const revoked = await db
    .update(sessions)
    .set({ revokedAt: new Date(), revokedReason: input.reason })
    .where(and(...conditions))
    .returning({ id: sessions.id })
  return revoked.length
}

export async function countActiveSessions(db: Executor, userId: string): Promise<number> {
  const [row] = await db
    .select({ value: count() })
    .from(sessions)
    .where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt), gt(sessions.expiresAt, new Date())))
  return row?.value ?? 0
}
