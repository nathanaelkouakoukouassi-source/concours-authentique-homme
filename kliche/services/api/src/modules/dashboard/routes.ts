import { and, asc, count, desc, eq, gte, inArray, isNull, sql } from 'drizzle-orm'
import { DASHBOARD_MODULES, EVENT_STATUSES, dashboardResponseSchema, errorResponseSchema, statusesInGroup } from '@kliche/contracts'
import { auditLogs, clients, events, photographerProfiles, studioMembers, studios, users } from '@kliche/database'
import { hasPermission } from '@kliche/permissions'
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import type { AppDeps } from '../../context'
import { DASHBOARD_ACTIVITY_ACTIONS } from '../../lib/audit'
import { errors } from '../../lib/errors'
import { requireStudio } from '../../plugins/session'
import { countActiveSessions } from '../auth/service'
import { visibleEvents } from '../events/access'
import { loadEventClients, summarize } from '../events/service'
import { computeOnboardingState, loadOnboarding } from '../onboarding/service'

/** Modules livrés : leurs indicateurs proviennent des données réelles. Les autres sont « planned ». */
const DELIVERED_MODULES = new Set(['events', 'clients'])

export function dashboardRoutes(deps: AppDeps): FastifyPluginAsyncZod {
  const { db } = deps
  return async (app) => {
    app.get(
      '/',
      {
        schema: {
          tags: ['Tableau de bord'],
          summary: 'Données du tableau de bord du studio actif',
          description:
            'Toutes les valeurs proviennent des données enregistrées. Les modules pas encore livrés sont signalés `planned` et ne renvoient aucun chiffre.',
          response: { 200: dashboardResponseSchema, 401: errorResponseSchema, 403: errorResponseSchema },
        },
      },
      async (request) => {
        const auth = requireStudio(request, 'dashboard.read')
        const studioId = auth.membership.studio.id

        const [[studio], [profile], [members], activeSessions, onboardingRow, activityRows] = await Promise.all([
          db.select().from(studios).where(eq(studios.id, studioId)).limit(1),
          db.select().from(photographerProfiles).where(eq(photographerProfiles.userId, auth.user.id)).limit(1),
          db
            .select({ value: count() })
            .from(studioMembers)
            .where(and(eq(studioMembers.studioId, studioId), eq(studioMembers.status, 'active'))),
          countActiveSessions(db, auth.user.id),
          loadOnboarding(db, auth.user.id),
          db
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
            .where(and(eq(auditLogs.studioId, studioId), inArray(auditLogs.action, DASHBOARD_ACTIVITY_ACTIONS)))
            .orderBy(desc(auditLogs.createdAt))
            .limit(15),
        ])
        if (!studio) throw errors.notFound('Studio introuvable.')

        // Indicateurs réels, dans la limite de ce que le rôle permet de voir.
        const permissions = auth.membership.permissions
        const monthStart = new Date()
        monthStart.setUTCDate(1)
        monthStart.setUTCHours(0, 0, 0, 0)
        const today = new Date().toISOString().slice(0, 10)
        let eventIndicators = null
        let upcomingEvents: ReturnType<typeof summarize>[] = []
        if (hasPermission(permissions, 'events.read')) {
          const visible = visibleEvents(auth)
          const grouped = await db.select({ status: events.status, value: count() }).from(events).where(visible).groupBy(events.status)
          const tally = { upcoming: 0, in_progress: 0, completed: 0, cancelled: 0 }
          for (const row of grouped) tally[EVENT_STATUSES.find((status) => status.key === row.status)!.group] += row.value
          const [{ value: thisMonth } = { value: 0 }] = await db
            .select({ value: count() })
            .from(events)
            .where(and(visible, gte(events.eventDate, monthStart.toISOString().slice(0, 10)), sql`${events.eventDate} < (${monthStart.toISOString().slice(0, 10)}::date + interval '1 month')`))
          eventIndicators = {
            total: tally.upcoming + tally.in_progress + tally.completed + tally.cancelled,
            upcoming: tally.upcoming,
            inProgress: tally.in_progress,
            completed: tally.completed,
            thisMonth,
          }
          const next = await db
            .select()
            .from(events)
            .where(and(visible, inArray(events.status, statusesInGroup('upcoming')), gte(events.eventDate, today)))
            .orderBy(asc(events.eventDate), asc(events.id))
            .limit(4)
          const linked = await loadEventClients(db, next.map((row) => row.id))
          upcomingEvents = next.map((row) => summarize(row, linked.get(row.id)))
        }
        let clientIndicators = null
        if (hasPermission(permissions, 'clients.read')) {
          const scope = and(eq(clients.studioId, studioId), isNull(clients.deletedAt))
          const [{ value: total } = { value: 0 }] = await db.select({ value: count() }).from(clients).where(scope)
          const [{ value: newThisMonth } = { value: 0 }] = await db
            .select({ value: count() })
            .from(clients)
            .where(and(scope, gte(clients.createdAt, monthStart)))
          clientIndicators = { total, newThisMonth }
        }

        // Complétude du profil public : uniquement des champs réellement modifiables aujourd'hui.
        const checks: [boolean, string][] = [
          [Boolean(profile?.professionalName), 'Nom professionnel'],
          [Boolean(profile?.bio), 'Présentation'],
          [(profile?.specialties.length ?? 0) > 0, 'Types de photographie'],
          [Boolean(profile?.website || profile?.instagram), 'Site web ou Instagram'],
          [Boolean(profile?.publicEmail || profile?.publicPhone), 'Contact public'],
          [Boolean(studio.description), 'Description du studio'],
          [Boolean(studio.country && studio.city), 'Localisation du studio'],
          [auth.user.emailVerifiedAt !== null, 'Adresse email vérifiée'],
        ]
        const missing = checks.filter(([ok]) => !ok).map(([, label]) => label)

        return {
          studio: { id: studio.id, name: studio.name, kind: studio.kind },
          account: {
            firstName: auth.user.firstName,
            emailVerified: auth.user.emailVerifiedAt !== null,
            memberSince: auth.user.createdAt.toISOString(),
            lastLoginAt: auth.user.lastLoginAt?.toISOString() ?? null,
            activeSessions,
          },
          team: { activeMembers: members?.value ?? 0 },
          profile: {
            completeness: Math.round(((checks.length - missing.length) / checks.length) * 100),
            missing,
          },
          onboarding: computeOnboardingState(onboardingRow),
          modules: DASHBOARD_MODULES.map((module) => ({
            key: module.key,
            label: module.label,
            phase: module.phase,
            status: DELIVERED_MODULES.has(module.key) ? ('available' as const) : ('planned' as const),
          })),
          indicators: { events: eventIndicators, clients: clientIndicators },
          upcomingEvents,
          activity: activityRows.map((row) => ({
            id: row.id,
            action: row.action,
            occurredAt: row.createdAt.toISOString(),
            actorName: row.firstName ? `${row.firstName} ${row.lastName ?? ''}`.trim() : null,
            metadata: row.metadata,
          })),
        }
      },
    )
  }
}
