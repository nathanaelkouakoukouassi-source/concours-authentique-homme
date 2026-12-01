import { eq } from 'drizzle-orm'
import { TOKEN_TTL_MS, issueAuthToken } from '@kliche/auth'
import { users, type Database } from '@kliche/database'
import {
  passwordChangedTemplate,
  passwordResetTemplate,
  verifyEmailTemplate,
  type EmailTransport,
} from '@kliche/email'
import type { EmailJobData } from '@kliche/jobs'

export interface EmailHandlerContext {
  db: Database
  transport: EmailTransport
  studioUrl: string
  log: (message: string, extra?: Record<string, unknown>) => void
}

export type EmailJobOutcome = { status: 'sent'; messageId: string } | { status: 'skipped'; reason: string }

/**
 * Prépare et envoie un email transactionnel. Le jeton (vérification,
 * réinitialisation) est généré ici, au moment de l'envoi : il n'est jamais
 * stocké en clair, ni dans la base ni dans la file de tâches. Le jeton est
 * placé dans le fragment (#) de l'URL : il n'est ni transmis aux serveurs ni
 * divulgué par l'en-tête Referer.
 */
export async function handleEmailJob(ctx: EmailHandlerContext, data: EmailJobData): Promise<EmailJobOutcome> {
  const [user] = await ctx.db.select().from(users).where(eq(users.id, data.userId)).limit(1)
  if (!user || user.status === 'deleted') return { status: 'skipped', reason: 'user_not_found' }

  switch (data.kind) {
    case 'verify_email': {
      if (user.emailVerifiedAt) return { status: 'skipped', reason: 'already_verified' }
      const { token } = await issueAuthToken(ctx.db, { userId: user.id, email: user.email, purpose: 'email_verification' })
      const email = verifyEmailTemplate({
        firstName: user.firstName,
        url: `${ctx.studioUrl}/verifier-email#token=${token}`,
        expiresInHours: TOKEN_TTL_MS.email_verification / 3_600_000,
      })
      const { messageId } = await ctx.transport.send({ ...email, to: user.email, category: 'verify_email' })
      return { status: 'sent', messageId }
    }
    case 'password_reset': {
      if (user.status !== 'active') return { status: 'skipped', reason: 'user_inactive' }
      const { token } = await issueAuthToken(ctx.db, { userId: user.id, email: user.email, purpose: 'password_reset' })
      const email = passwordResetTemplate({
        firstName: user.firstName,
        url: `${ctx.studioUrl}/reinitialiser-mot-de-passe#token=${token}`,
        expiresInMinutes: TOKEN_TTL_MS.password_reset / 60_000,
      })
      const { messageId } = await ctx.transport.send({ ...email, to: user.email, category: 'password_reset' })
      return { status: 'sent', messageId }
    }
    case 'password_changed': {
      const email = passwordChangedTemplate({ firstName: user.firstName, supportUrl: `${ctx.studioUrl}/mot-de-passe-oublie` })
      const { messageId } = await ctx.transport.send({ ...email, to: user.email, category: 'password_changed' })
      return { status: 'sent', messageId }
    }
  }
}
