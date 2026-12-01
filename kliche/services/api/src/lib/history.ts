import { and, desc, eq } from 'drizzle-orm'
import { auditLogs, users, type Executor } from '@kliche/database'

/** Historique d'une ressource (journal d'audit filtré), du plus récent au plus ancien. */
export async function loadHistory(db: Executor, studioId: string, entityType: string, entityId: string, limit = 50) {
  const rows = await db
    .select({
      id: auditLogs.id,
      action: auditLogs.action,
      createdAt: auditLogs.createdAt,
      metadata: auditLogs.metadata,
      firstName: users.firstName,
      lastName: users.lastName,
    })
    .from(auditLogs)
    .leftJoin(users, eq(users.id, auditLogs.actorUserId))
    .where(and(eq(auditLogs.studioId, studioId), eq(auditLogs.entityType, entityType), eq(auditLogs.entityId, entityId)))
    .orderBy(desc(auditLogs.createdAt))
    .limit(limit)
  return rows.map((row) => ({
    id: row.id,
    action: row.action,
    occurredAt: row.createdAt.toISOString(),
    actorName: row.firstName ? `${row.firstName} ${row.lastName ?? ''}`.trim() : null,
    metadata: row.metadata,
  }))
}
