import { z } from 'zod'
import { eventSummarySchema } from './events'
import { onboardingStateSchema } from './onboarding'

/**
 * Modules dont les indicateurs alimenteront le tableau de bord. Tant qu'un
 * module n'est pas livré, son statut est `planned` : aucun chiffre n'est
 * affiché à sa place (règle : pas de statistiques fictives).
 */
export const DASHBOARD_MODULES = [
  { key: 'events', label: 'Prestations', phase: 2 },
  { key: 'clients', label: 'Clients', phase: 2 },
  { key: 'galleries', label: 'Galeries', phase: 2 },
  { key: 'photos', label: 'Photos importées', phase: 2 },
  { key: 'storage', label: 'Stockage', phase: 2 },
  { key: 'selections', label: 'Sélections clients', phase: 3 },
  { key: 'deliveries', label: 'Livraisons et téléchargements', phase: 5 },
  { key: 'feedback', label: 'Avis et ressentis', phase: 6 },
] as const

export const activityItemSchema = z.object({
  id: z.string(),
  action: z.string(),
  occurredAt: z.string(),
  actorName: z.string().nullable(),
  metadata: z.record(z.string(), z.unknown()),
})
export type ActivityItem = z.infer<typeof activityItemSchema>

export const dashboardResponseSchema = z.object({
  studio: z.object({ id: z.string(), name: z.string(), kind: z.enum(['solo', 'team']) }),
  account: z.object({
    firstName: z.string(),
    emailVerified: z.boolean(),
    memberSince: z.string(),
    lastLoginAt: z.string().nullable(),
    activeSessions: z.number().int(),
  }),
  team: z.object({ activeMembers: z.number().int() }),
  profile: z.object({
    completeness: z.number().int().min(0).max(100),
    missing: z.array(z.string()),
  }),
  onboarding: onboardingStateSchema,
  modules: z.array(
    z.object({
      key: z.string(),
      label: z.string(),
      status: z.enum(['available', 'planned']),
      phase: z.number().int(),
    }),
  ),
  activity: z.array(activityItemSchema),
  /** Indicateurs des modules livrés (null si le rôle ne donne pas accès au module). */
  indicators: z.object({
    events: z
      .object({ total: z.number().int(), upcoming: z.number().int(), inProgress: z.number().int(), completed: z.number().int(), thisMonth: z.number().int() })
      .nullable(),
    clients: z.object({ total: z.number().int(), newThisMonth: z.number().int() }).nullable(),
  }),
  upcomingEvents: z.array(eventSummarySchema),
})
export type DashboardResponse = z.infer<typeof dashboardResponseSchema>
