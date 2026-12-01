import { and, eq, isNull, sql, type SQL } from 'drizzle-orm'
import { eventMembers, events } from '@kliche/database'
import { hasPermission } from '@kliche/permissions'
import type { AuthContext, Membership } from '../../plugins/session'

type StudioAuth = AuthContext & { membership: Membership }

export function canSeeAllEvents(auth: StudioAuth): boolean {
  return hasPermission(auth.membership.permissions, 'events.read.all')
}

export function canSeeFinance(auth: StudioAuth): boolean {
  return hasPermission(auth.membership.permissions, 'events.finance.read')
}

/**
 * Prestations visibles : toutes celles du studio avec `events.read.all`,
 * sinon uniquement celles attribuées au membre. Toujours hors prestations supprimées.
 */
export function visibleEvents(auth: StudioAuth): SQL {
  const base = and(eq(events.studioId, auth.membership.studio.id), isNull(events.deletedAt))!
  if (canSeeAllEvents(auth)) return base
  return and(
    base,
    sql`exists (select 1 from ${eventMembers} where ${eventMembers.eventId} = ${events.id} and ${eventMembers.userId} = ${auth.user.id})`,
  )!
}
