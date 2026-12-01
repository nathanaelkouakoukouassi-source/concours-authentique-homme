import { sql } from 'drizzle-orm'
import {
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'

const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
}
export { timestamps }

export const userStatus = pgEnum('user_status', ['active', 'suspended', 'deleted'])
export const platformRole = pgEnum('platform_role', ['super_admin', 'admin', 'support'])

/** Préférences personnelles (langue, fuseau horaire). Validées par @kliche/contracts. */
export interface UserPreferences {
  locale?: 'fr' | 'en'
  timezone?: string
}

/**
 * Comptes de connexion (photographes, membres de studio, administrateurs Kliché).
 * Les clients des galeries n'ont pas de compte : ils accèdent par lien sécurisé.
 */
export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** Toujours stocké normalisé (minuscules, sans espaces). */
    email: text('email').notNull(),
    passwordHash: text('password_hash').notNull(),
    firstName: text('first_name').notNull(),
    lastName: text('last_name').notNull(),
    phone: text('phone'),
    /** Code pays ISO 3166-1 alpha-2. */
    country: text('country'),
    city: text('city'),
    status: userStatus('status').notNull().default('active'),
    /** Rôle sur la plateforme (application Administration). Null pour un photographe. */
    platformRole: platformRole('platform_role'),
    emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true }),
    termsAcceptedAt: timestamp('terms_accepted_at', { withTimezone: true }),
    termsVersion: text('terms_version'),
    privacyAcceptedAt: timestamp('privacy_accepted_at', { withTimezone: true }),
    privacyVersion: text('privacy_version'),
    passwordChangedAt: timestamp('password_changed_at', { withTimezone: true }),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
    preferences: jsonb('preferences').$type<UserPreferences>().notNull().default({}),
    suspendedAt: timestamp('suspended_at', { withTimezone: true }),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('users_email_key').on(table.email),
    check('users_email_normalized', sql`${table.email} = lower(btrim(${table.email}))`),
    check('users_country_iso', sql`${table.country} IS NULL OR ${table.country} ~ '^[A-Z]{2}$'`),
    index('users_platform_role_idx').on(table.platformRole).where(sql`${table.platformRole} IS NOT NULL`),
  ],
)

export const authTokenPurpose = pgEnum('auth_token_purpose', ['email_verification', 'password_reset'])

/**
 * Jetons à usage unique (vérification d'email, réinitialisation de mot de passe).
 * Seule l'empreinte SHA-256 est stockée : le jeton en clair n'existe que dans l'email.
 */
export const authTokens = pgTable(
  'auth_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    purpose: authTokenPurpose('purpose').notNull(),
    tokenHash: text('token_hash').notNull(),
    /** Adresse concernée au moment de l'émission (un changement d'email invalide le jeton). */
    email: text('email').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    consumedAt: timestamp('consumed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('auth_tokens_token_hash_key').on(table.tokenHash),
    index('auth_tokens_user_purpose_idx').on(table.userId, table.purpose),
    index('auth_tokens_expires_at_idx').on(table.expiresAt),
  ],
)

/**
 * Compteurs de limitation de débit partagés entre toutes les instances de l'API
 * (fenêtre fixe). Nettoyés périodiquement par le worker.
 */
export const rateLimitBuckets = pgTable(
  'rate_limit_buckets',
  {
    key: text('key').primaryKey(),
    count: integer('count').notNull(),
    resetAt: timestamp('reset_at', { withTimezone: true }).notNull(),
  },
  (table) => [index('rate_limit_buckets_reset_at_idx').on(table.resetAt)],
)
