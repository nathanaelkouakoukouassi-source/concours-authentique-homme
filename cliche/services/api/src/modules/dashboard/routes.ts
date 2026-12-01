import { and, count, desc, eq, inArray } from 'drizzle-orm'
import { DASHBOARD_MODULES, dashboardResponseSchema, errorResponseSchema } from '@cliche/contracts'
import { auditLogs, photographerProfiles, studioMembers, studios, users } from '@cliche/database'
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import type { AppDeps } from '../../context'
import { DASHBOARD_ACTIVITY_ACTIONS } from '../../lib/audit'
import { errors } from '../../lib/errors'
import { requireStudio } from '../../plugins/session'
import { countActiveSessions } from '../auth/service'
import { computeOnboardingState, loadOnboarding } from '../onboarding/service'

/** Phase de développement actuellement livrée : les modules des phases suivantes sont « planned ». */
const DELIVERED_PHASE = 1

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
            status: module.phase <= DELIVERED_PHASE ? ('available' as const) : ('planned' as const),
          })),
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
