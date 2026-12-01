import { index, jsonb, pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { users } from './identity'
import { studios } from './studios'

export const actorType = pgEnum('actor_type', ['user', 'platform_admin', 'client', 'system'])

/**
 * Journal des actions sensibles (compte, sécurité, permissions, interventions).
 * Ne doit contenir aucune donnée personnelle superflue : pas d'IP en clair,
 * pas de mot de passe, pas de jeton.
 */
export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    actorType: actorType('actor_type').notNull(),
    actorUserId: uuid('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
    studioId: uuid('studio_id').references(() => studios.id, { onDelete: 'set null' }),
    action: text('action').notNull(),
    entityType: text('entity_type'),
    entityId: text('entity_id'),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    ipHash: text('ip_hash'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('audit_logs_studio_created_idx').on(table.studioId, table.createdAt.desc()),
    index('audit_logs_actor_created_idx').on(table.actorUserId, table.createdAt.desc()),
    index('audit_logs_action_idx').on(table.action),
    // Historique d'une ressource (fiche prestation, fiche client).
    index('audit_logs_entity_idx').on(table.entityType, table.entityId, table.createdAt.desc()),
  ],
)
