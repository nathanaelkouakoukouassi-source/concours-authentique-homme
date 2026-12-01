import { and, eq, isNull } from 'drizzle-orm'
import { authTokens, type Executor } from '@cliche/database'
import { generateToken, hashToken } from './crypto'

export type AuthTokenPurpose = 'email_verification' | 'password_reset'

export const TOKEN_TTL_MS: Record<AuthTokenPurpose, number> = {
  email_verification: 48 * 60 * 60 * 1000,
  password_reset: 60 * 60 * 1000,
}

/**
 * Émet un jeton à usage unique. Les jetons précédents de même usage sont
 * invalidés : seul le dernier lien envoyé fonctionne. Retourne le jeton en
 * clair, à placer uniquement dans l'email.
 */
export async function issueAuthToken(
  db: Executor,
  input: { userId: string; email: string; purpose: AuthTokenPurpose; now?: Date },
): Promise<{ token: string; expiresAt: Date }> {
  const now = input.now ?? new Date()
  const token = generateToken()
  const expiresAt = new Date(now.getTime() + TOKEN_TTL_MS[input.purpose])
  await db
    .update(authTokens)
    .set({ consumedAt: now })
    .where(
      and(
        eq(authTokens.userId, input.userId),
        eq(authTokens.purpose, input.purpose),
        isNull(authTokens.consumedAt),
      ),
    )
  await db.insert(authTokens).values({
    userId: input.userId,
    email: input.email,
    purpose: input.purpose,
    tokenHash: hashToken(token),
    expiresAt,
  })
  return { token, expiresAt }
}

export type ConsumeResult =
  | { ok: true; userId: string; email: string }
  | { ok: false; reason: 'invalid' | 'expired' | 'used' }

/**
 * Consomme un jeton de façon atomique (UPDATE ... WHERE consumed_at IS NULL) :
 * deux requêtes simultanées ne peuvent pas utiliser le même jeton.
 */
export async function consumeAuthToken(
  db: Executor,
  input: { token: string; purpose: AuthTokenPurpose; now?: Date },
): Promise<ConsumeResult> {
  const now = input.now ?? new Date()
  const tokenHash = hashToken(input.token)
  const [row] = await db
    .select()
    .from(authTokens)
    .where(and(eq(authTokens.tokenHash, tokenHash), eq(authTokens.purpose, input.purpose)))
    .limit(1)
  if (!row) return { ok: false, reason: 'invalid' }
  if (row.consumedAt) return { ok: false, reason: 'used' }
  if (row.expiresAt.getTime() <= now.getTime()) return { ok: false, reason: 'expired' }
  const updated = await db
    .update(authTokens)
    .set({ consumedAt: now })
    .where(and(eq(authTokens.id, row.id), isNull(authTokens.consumedAt)))
    .returning({ id: authTokens.id })
  if (updated.length === 0) return { ok: false, reason: 'used' }
  return { ok: true, userId: row.userId, email: row.email }
}
