import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  foreignKey,
  index,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'
import { timestamps, users } from './identity'

export const studioKind = pgEnum('studio_kind', ['solo', 'team'])

/** Réglages par défaut appliqués aux nouvelles galeries du studio. Validés par @kliche/contracts. */
export interface StudioSettings {
  defaultGalleryExpiryDays?: number | null
  defaultWatermark?: boolean
  defaultAllowDownload?: boolean
  defaultAllowComments?: boolean
}

/**
 * Le studio est l'unité d'isolation des données (tenant). Un photographe
 * indépendant possède un studio « solo » ; une structure possède un studio
 * « team » avec plusieurs membres.
 */
export const studios = pgTable(
  'studios',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    name: text('name').notNull(),
    slug: text('slug').notNull(),
    kind: studioKind('kind').notNull().default('solo'),
    description: text('description'),
    photographyTypes: text('photography_types').array().notNull().default(sql`'{}'::text[]`),
    country: text('country'),
    city: text('city'),
    website: text('website'),
    contactEmail: text('contact_email'),
    contactPhone: text('contact_phone'),
    /** Référence du logo dans le stockage objet (module Stockage, phase 2). */
    logoFileKey: text('logo_file_key'),
    settings: jsonb('settings').$type<StudioSettings>().notNull().default({}),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('studios_slug_key').on(table.slug),
    index('studios_owner_id_idx').on(table.ownerId),
    check('studios_slug_format', sql`${table.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
    check('studios_country_iso', sql`${table.country} IS NULL OR ${table.country} ~ '^[A-Z]{2}$'`),
  ],
)

/**
 * Rôles d'un studio. Créés à partir des modèles de @kliche/permissions puis
 * modifiables (sauf rôles verrouillés). Les permissions sont des chaînes du
 * catalogue central, vérifiées par l'API.
 */
export const studioRoles = pgTable(
  'studio_roles',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    studioId: uuid('studio_id')
      .notNull()
      .references(() => studios.id, { onDelete: 'cascade' }),
    key: text('key').notNull(),
    name: text('name').notNull(),
    description: text('description'),
    permissions: text('permissions').array().notNull().default(sql`'{}'::text[]`),
    isSystem: boolean('is_system').notNull().default(false),
    locked: boolean('locked').notNull().default(false),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('studio_roles_studio_key_key').on(table.studioId, table.key),
    // Cible de la clé étrangère composite de studio_members (rôle du même studio).
    unique('studio_roles_id_studio_key').on(table.id, table.studioId),
  ],
)

export const memberStatus = pgEnum('member_status', ['invited', 'active', 'suspended', 'removed'])

export const studioMembers = pgTable(
  'studio_members',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    studioId: uuid('studio_id')
      .notNull()
      .references(() => studios.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    roleId: uuid('role_id').notNull(),
    status: memberStatus('status').notNull().default('active'),
    invitedById: uuid('invited_by_id').references(() => users.id, { onDelete: 'set null' }),
    joinedAt: timestamp('joined_at', { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('studio_members_studio_user_key').on(table.studioId, table.userId),
    index('studio_members_user_id_idx').on(table.userId),
    index('studio_members_role_id_idx').on(table.roleId),
    // Garantit qu'un membre ne peut recevoir qu'un rôle de son propre studio.
    foreignKey({
      name: 'studio_members_role_same_studio_fk',
      columns: [table.roleId, table.studioId],
      foreignColumns: [studioRoles.id, studioRoles.studioId],
    }).onDelete('restrict'),
  ],
)

/** Profil professionnel public du photographe (affiché aux clients sur les galeries). */
export const photographerProfiles = pgTable(
  'photographer_profiles',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    studioId: uuid('studio_id')
      .notNull()
      .references(() => studios.id, { onDelete: 'cascade' }),
    professionalName: text('professional_name').notNull(),
    bio: text('bio'),
    website: text('website'),
    publicEmail: text('public_email'),
    publicPhone: text('public_phone'),
    instagram: text('instagram'),
    specialties: text('specialties').array().notNull().default(sql`'{}'::text[]`),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('photographer_profiles_user_id_key').on(table.userId),
    index('photographer_profiles_studio_id_idx').on(table.studioId),
  ],
)

/** Progression de l'onboarding, par utilisateur. Reprenable à tout moment. */
export const userOnboarding = pgTable(
  'user_onboarding',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    completedSteps: text('completed_steps').array().notNull().default(sql`'{}'::text[]`),
    skippedSteps: text('skipped_steps').array().notNull().default(sql`'{}'::text[]`),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    dismissedAt: timestamp('dismissed_at', { withTimezone: true }),
    ...timestamps,
  },
  (table) => [primaryKey({ name: 'user_onboarding_pkey', columns: [table.userId] })],
)
