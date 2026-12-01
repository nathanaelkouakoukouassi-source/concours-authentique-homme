import { sql } from 'drizzle-orm'
import { index, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { users } from './identity'
import { studios } from './studios'

export const sessionScope = pgEnum('session_scope', ['studio', 'admin'])

/**
 * Sessions de connexion (un enregistrement par appareil). Le cookie contient un
 * jeton aléatoire ; seule son empreinte SHA-256 est stockée. Révocables
 * individuellement ou toutes à la fois.
 */
export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    scope: sessionScope('scope').notNull(),
    activeStudioId: uuid('active_studio_id').references(() => studios.id, { onDelete: 'set null' }),
    userAgent: text('user_agent'),
    /** HMAC de l'adresse IP : permet de reconnaître un appareil sans conserver l'IP. */
    ipHash: text('ip_hash'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    mfaVerifiedAt: timestamp('mfa_verified_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    revokedReason: text('revoked_reason'),
  },
  (table) => [
    uniqueIndex('sessions_token_hash_key').on(table.tokenHash),
    index('sessions_user_active_idx').on(table.userId).where(sql`${table.revokedAt} IS NULL`),
    index('sessions_expires_at_idx').on(table.expiresAt),
  ],
)
