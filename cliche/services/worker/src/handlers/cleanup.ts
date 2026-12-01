import { lt, or, and, isNotNull } from 'drizzle-orm'
import { authTokens, rateLimitBuckets, sessions, type Database } from '@cliche/database'

const DAY = 24 * 3600 * 1000

/**
 * Nettoyage quotidien des données techniques expirées (minimisation des
 * données) : compteurs de limitation, jetons, sessions terminées.
 */
export async function handleCleanup(db: Database, now = new Date()) {
  const buckets = await db.delete(rateLimitBuckets).where(lt(rateLimitBuckets.resetAt, now)).returning({ key: rateLimitBuckets.key })
  const tokens = await db
    .delete(authTokens)
    .where(lt(authTokens.expiresAt, new Date(now.getTime() - 7 * DAY)))
    .returning({ id: authTokens.id })
  const oldSessions = await db
    .delete(sessions)
    .where(
      or(
        lt(sessions.expiresAt, new Date(now.getTime() - 30 * DAY)),
        and(isNotNull(sessions.revokedAt), lt(sessions.revokedAt, new Date(now.getTime() - 30 * DAY))),
      ),
    )
    .returning({ id: sessions.id })
  return { rateLimitBuckets: buckets.length, authTokens: tokens.length, sessions: oldSessions.length }
}
