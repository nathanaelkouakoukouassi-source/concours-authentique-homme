import { sql } from 'drizzle-orm'
import {
  bigint,
  check,
  date,
  foreignKey,
  index,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  time,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'
import { timestamps, users } from './identity'
import { studios } from './studios'

/**
 * Clients du studio. Un client n'a pas de compte : il accédera à ses galeries
 * par lien sécurisé (phase 3). Les doublons possibles sont signalés à la
 * création, jamais fusionnés automatiquement.
 */
export const clients = pgTable(
  'clients',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    studioId: uuid('studio_id')
      .notNull()
      .references(() => studios.id, { onDelete: 'cascade' }),
    firstName: text('first_name').notNull(),
    lastName: text('last_name'),
    email: text('email'),
    phone: text('phone'),
    /** Chiffres du téléphone, pour rapprocher « +225 07 00 » et « 0700 ». */
    phoneDigits: text('phone_digits').generatedAlwaysAs(sql`nullif(regexp_replace(coalesce(phone, ''), '\\D', '', 'g'), '')`),
    address: text('address'),
    city: text('city'),
    country: text('country'),
    notes: text('notes'),
    createdById: uuid('created_by_id').references(() => users.id, { onDelete: 'set null' }),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    // Cible des clés étrangères composites (client du même studio).
    unique('clients_id_studio_key').on(table.id, table.studioId),
    index('clients_studio_name_idx').on(table.studioId, table.lastName, table.firstName).where(sql`${table.deletedAt} IS NULL`),
    index('clients_studio_email_idx').on(table.studioId, table.email).where(sql`${table.email} IS NOT NULL`),
    index('clients_studio_phone_idx').on(table.studioId, table.phoneDigits).where(sql`${table.phoneDigits} IS NOT NULL`),
    index('clients_search_trgm_idx').using(
      'gin',
      sql`(lower(${table.firstName} || ' ' || coalesce(${table.lastName}, '') || ' ' || coalesce(${table.email}, '') || ' ' || coalesce(${table.phone}, ''))) gin_trgm_ops`,
    ),
    check('clients_email_normalized', sql`${table.email} IS NULL OR ${table.email} = lower(btrim(${table.email}))`),
    check('clients_country_iso', sql`${table.country} IS NULL OR ${table.country} ~ '^[A-Z]{2}$'`),
  ],
)

export const eventStatus = pgEnum('event_status', [
  'draft',
  'planned',
  'confirmed',
  'done',
  'processing',
  'selection_pending',
  'retouching',
  'delivery_pending',
  'delivered',
  'archived',
  'cancelled',
])

/** Prestations (travail photographique réalisé ou prévu). */
export const events = pgTable(
  'events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    studioId: uuid('studio_id')
      .notNull()
      .references(() => studios.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    /** Catégorie du catalogue (`wedding`, `portrait`…). */
    type: text('type').notNull(),
    /** Libellé libre, notamment pour la catégorie « Autre ». */
    customType: text('custom_type'),
    description: text('description'),
    eventDate: date('event_date', { mode: 'string' }).notNull(),
    startTime: time('start_time'),
    locationName: text('location_name'),
    address: text('address'),
    internalNotes: text('internal_notes'),
    status: eventStatus('status').notNull().default('planned'),
    createdById: uuid('created_by_id').references(() => users.id, { onDelete: 'set null' }),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    unique('events_id_studio_key').on(table.id, table.studioId),
    index('events_studio_date_idx').on(table.studioId, table.eventDate.desc(), table.id).where(sql`${table.deletedAt} IS NULL`),
    index('events_studio_status_idx').on(table.studioId, table.status).where(sql`${table.deletedAt} IS NULL`),
    index('events_title_trgm_idx').using('gin', sql`lower(${table.title}) gin_trgm_ops`),
  ],
)

/** Clients d'une prestation, avec leur rôle (« Mariée », « Entreprise »…). Même studio garanti par la base. */
export const eventClients = pgTable(
  'event_clients',
  {
    eventId: uuid('event_id').notNull(),
    clientId: uuid('client_id').notNull(),
    studioId: uuid('studio_id').notNull(),
    role: text('role'),
    position: smallint('position').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ name: 'event_clients_pkey', columns: [table.eventId, table.clientId] }),
    index('event_clients_client_idx').on(table.clientId),
    foreignKey({ name: 'event_clients_event_fk', columns: [table.eventId, table.studioId], foreignColumns: [events.id, events.studioId] }).onDelete('cascade'),
    foreignKey({ name: 'event_clients_client_fk', columns: [table.clientId, table.studioId], foreignColumns: [clients.id, clients.studioId] }).onDelete('cascade'),
  ],
)

/**
 * Membres attribués à une prestation. Sans la permission `events.read.all`,
 * un membre ne voit que les prestations qui lui sont attribuées.
 */
export const eventMembers = pgTable(
  'event_members',
  {
    eventId: uuid('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ name: 'event_members_pkey', columns: [table.eventId, table.userId] }), index('event_members_user_idx').on(table.userId)],
)

/**
 * Informations commerciales, dans une table séparée : lisibles uniquement
 * avec la permission `events.finance.read`, jamais exposées aux clients.
 * Montants en unités mineures de la devise (ex. centimes ; 0 décimale pour le franc CFA).
 */
export const eventFinances = pgTable(
  'event_finances',
  {
    eventId: uuid('event_id')
      .primaryKey()
      .references(() => events.id, { onDelete: 'cascade' }),
    currency: text('currency').notNull(),
    budgetMinor: bigint('budget_minor', { mode: 'number' }),
    amountMinor: bigint('amount_minor', { mode: 'number' }),
    depositMinor: bigint('deposit_minor', { mode: 'number' }),
    notes: text('notes'),
    ...timestamps,
  },
  (table) => [
    check('event_finances_currency_iso', sql`${table.currency} ~ '^[A-Z]{3}$'`),
    check(
      'event_finances_positive',
      sql`coalesce(${table.budgetMinor}, 0) >= 0 AND coalesce(${table.amountMinor}, 0) >= 0 AND coalesce(${table.depositMinor}, 0) >= 0`,
    ),
  ],
)
