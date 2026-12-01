import { eq, sql } from 'drizzle-orm'
import { rateLimitBuckets, type Executor } from '@cliche/database'

/**
 * Limitation de débit à fenêtre fixe, stockée dans PostgreSQL pour être
 * partagée par toutes les instances de l'API.
 */
export interface RateLimitRule {
  /** Préfixe de clé, ex. « login:ip ». */
  name: string
  limit: number
  windowSeconds: number
}

export interface RateLimitResult {
  allowed: boolean
  count: number
  retryAfterSeconds: number
}

export const RATE_LIMITS = {
  loginByIp: { name: 'login:ip', limit: 30, windowSeconds: 15 * 60 },
  loginFailuresByEmail: { name: 'login:email', limit: 8, windowSeconds: 15 * 60 },
  registerByIp: { name: 'register:ip', limit: 10, windowSeconds: 60 * 60 },
  forgotByIp: { name: 'forgot:ip', limit: 10, windowSeconds: 15 * 60 },
  forgotByEmail: { name: 'forgot:email', limit: 3, windowSeconds: 60 * 60 },
  verifyByIp: { name: 'verify:ip', limit: 30, windowSeconds: 15 * 60 },
  resendVerificationByUser: { name: 'verify-resend:user', limit: 3, windowSeconds: 15 * 60 },
  resetByIp: { name: 'reset:ip', limit: 20, windowSeconds: 15 * 60 },
  changePasswordByUser: { name: 'password-change:user', limit: 5, windowSeconds: 15 * 60 },
} as const satisfies Record<string, RateLimitRule>

function bucketKey(rule: RateLimitRule, subject: string) {
  return `${rule.name}:${subject}`
}

/** Incrémente le compteur et indique si la limite est dépassée. */
export async function hit(db: Executor, rule: RateLimitRule, subject: string, now = new Date()): Promise<RateLimitResult> {
  const resetAt = new Date(now.getTime() + rule.windowSeconds * 1000)
  const result = await db.execute<{ count: number; reset_at: Date }>(sql`
    INSERT INTO rate_limit_buckets (key, count, reset_at)
    VALUES (${bucketKey(rule, subject)}, 1, ${resetAt.toISOString()})
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN rate_limit_buckets.reset_at <= ${now.toISOString()} THEN 1 ELSE rate_limit_buckets.count + 1 END,
      reset_at = CASE WHEN rate_limit_buckets.reset_at <= ${now.toISOString()} THEN EXCLUDED.reset_at ELSE rate_limit_buckets.reset_at END
    RETURNING count, reset_at
  `)
  const row = result.rows[0]!
  const count = Number(row.count)
  const retryAfterSeconds = Math.max(1, Math.ceil((new Date(row.reset_at).getTime() - now.getTime()) / 1000))
  return { allowed: count <= rule.limit, count, retryAfterSeconds }
}

/** Consulte le compteur sans l'incrémenter. */
export async function peek(db: Executor, rule: RateLimitRule, subject: string, now = new Date()): Promise<RateLimitResult> {
  const [row] = await db
    .select()
    .from(rateLimitBuckets)
    .where(eq(rateLimitBuckets.key, bucketKey(rule, subject)))
    .limit(1)
  if (!row || row.resetAt.getTime() <= now.getTime()) return { allowed: true, count: 0, retryAfterSeconds: 0 }
  const retryAfterSeconds = Math.max(1, Math.ceil((row.resetAt.getTime() - now.getTime()) / 1000))
  return { allowed: row.count < rule.limit, count: row.count, retryAfterSeconds }
}

export async function reset(db: Executor, rule: RateLimitRule, subject: string): Promise<void> {
  await db.delete(rateLimitBuckets).where(eq(rateLimitBuckets.key, bucketKey(rule, subject)))
}
