import { and, desc, eq, gt, isNull } from 'drizzle-orm'
import { z } from 'zod'
import { consumeAuthToken, hashPassword, hashToken, verifyDummyPassword, verifyPassword } from '@kliche/auth'
import {
  changePasswordInputSchema,
  deviceSessionListSchema,
  errorResponseSchema,
  forgotPasswordInputSchema,
  loginInputSchema,
  okResponseSchema,
  registerInputSchema,
  resetPasswordInputSchema,
  revokeResultSchema,
  sessionResponseSchema,
  tokenInputSchema,
} from '@kliche/contracts'
import { sessions, users } from '@kliche/database'
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import type { AppDeps } from '../../context'
import { audit } from '../../lib/audit'
import { describeDevice } from '../../lib/device'
import { AppError, errors, isUniqueViolation } from '../../lib/errors'
import { RATE_LIMITS, hit, peek, reset } from '../../lib/rate-limit'
import { clearSessionCookie, createSession, loadMemberships, requireAuth, setSessionCookie } from '../../plugins/session'
import { provisionStudioForOwner } from '../account/studio-provisioning'
import { buildSessionResponse, findUserByEmail, findUserById, revokeUserSessions } from './service'

const tags = ['Authentification']
const errorResponses = {
  400: errorResponseSchema,
  401: errorResponseSchema,
  403: errorResponseSchema,
  409: errorResponseSchema,
  429: errorResponseSchema,
}

export function authRoutes(deps: AppDeps): FastifyPluginAsyncZod {
  const { db, queue, config } = deps

  async function enforce(rule: (typeof RATE_LIMITS)[keyof typeof RATE_LIMITS], subject: string) {
    const result = await hit(db, rule, subject)
    if (!result.allowed) throw errors.rateLimited(result.retryAfterSeconds)
  }

  return async (app) => {
    app.post(
      '/register',
      {
        schema: {
          tags,
          summary: 'Créer un compte photographe',
          description:
            'Crée le compte, le studio, les rôles système, le profil professionnel et ouvre une session. Un email de vérification est envoyé de façon asynchrone.',
          body: registerInputSchema,
          response: { 201: sessionResponseSchema, ...errorResponses },
        },
      },
      async (request, reply) => {
        await enforce(RATE_LIMITS.registerByIp, request.ipHash)
        const input = request.body
        if (await findUserByEmail(db, input.email)) {
          throw new AppError(409, 'EMAIL_TAKEN', 'Un compte existe déjà avec cette adresse email.', {
            details: [{ path: 'email', message: 'Adresse déjà utilisée' }],
          })
        }
        const passwordHash = await hashPassword(input.password)
        const now = new Date()
        let created: { userId: string; studioId: string; session: { id: string; token: string; expiresAt: Date } }
        try {
          created = await db.transaction(async (tx) => {
            const [user] = await tx
              .insert(users)
              .values({
                email: input.email,
                passwordHash,
                firstName: input.firstName,
                lastName: input.lastName,
                phone: input.phone,
                country: input.country,
                city: input.city,
                termsAcceptedAt: now,
                termsVersion: config.legal.termsVersion,
                privacyAcceptedAt: now,
                privacyVersion: config.legal.privacyVersion,
                passwordChangedAt: now,
                lastLoginAt: now,
                preferences: { locale: 'fr' },
              })
              .returning({ id: users.id })
            const studio = await provisionStudioForOwner(tx, {
              userId: user!.id,
              professionalName: input.professionalName,
              country: input.country,
              city: input.city,
              contactEmail: input.email,
              contactPhone: input.phone,
            })
            await audit(tx, {
              action: 'account.created',
              actorUserId: user!.id,
              studioId: studio.id,
              entityType: 'user',
              entityId: user!.id,
              metadata: { termsVersion: config.legal.termsVersion, privacyVersion: config.legal.privacyVersion },
              ipHash: request.ipHash,
            })
            // Enfilé dans la même transaction : pas de compte sans email, pas d'email sans compte.
            await queue.send('email.send', { kind: 'verify_email', userId: user!.id }, { tx })
            const session = await createSession(tx, deps, {
              userId: user!.id,
              scope: 'studio',
              activeStudioId: studio.id,
              userAgent: request.headers['user-agent'] ?? null,
              ipHash: request.ipHash,
            })
            return { userId: user!.id, studioId: studio.id, session }
          })
        } catch (error) {
          if (isUniqueViolation(error, 'users_email_key')) {
            throw new AppError(409, 'EMAIL_TAKEN', 'Un compte existe déjà avec cette adresse email.', {
              details: [{ path: 'email', message: 'Adresse déjà utilisée' }],
            })
          }
          throw error
        }

        setSessionCookie(reply, deps, created.session.token, created.session.expiresAt)
        const user = (await findUserById(db, created.userId))!
        const memberships = await loadMemberships(db, user.id)
        const payload = await buildSessionResponse(db, {
          sessionId: created.session.id,
          sessionExpiresAt: created.session.expiresAt,
          scope: 'studio',
          user,
          membership: memberships[0] ?? null,
        })
        return reply.status(201).send(payload)
      },
    )

    app.post(
      '/login',
      {
        schema: {
          tags,
          summary: 'Se connecter',
          description:
            'Message d’erreur identique que le compte existe ou non. Limité par adresse IP et par adresse email (échecs).',
          body: loginInputSchema,
          response: { 200: sessionResponseSchema, ...errorResponses },
        },
      },
      async (request, reply) => {
        const { email, password } = request.body
        const emailKey = hashToken(email)
        await enforce(RATE_LIMITS.loginByIp, request.ipHash)
        const failures = await peek(db, RATE_LIMITS.loginFailuresByEmail, emailKey)
        if (!failures.allowed) throw errors.rateLimited(failures.retryAfterSeconds)

        const user = await findUserByEmail(db, email)
        const valid = user ? await verifyPassword(user.passwordHash, password) : await verifyDummyPassword(password)
        if (!user || !valid) {
          await hit(db, RATE_LIMITS.loginFailuresByEmail, emailKey)
          if (user) {
            await audit(db, { action: 'auth.login_failed', actorUserId: user.id, ipHash: request.ipHash })
          }
          throw errors.invalidCredentials()
        }
        if (user.status !== 'active') {
          throw new AppError(403, 'ACCOUNT_SUSPENDED', 'Ce compte est suspendu. Contactez le support Kliché.')
        }
        await reset(db, RATE_LIMITS.loginFailuresByEmail, emailKey)

        const memberships = await loadMemberships(db, user.id)
        const membership = memberships[0] ?? null
        const session = await createSession(db, deps, {
          userId: user.id,
          scope: 'studio',
          activeStudioId: membership?.studio.id ?? null,
          userAgent: request.headers['user-agent'] ?? null,
          ipHash: request.ipHash,
        })
        const [updated] = await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id)).returning()
        await audit(db, {
          action: 'auth.login',
          actorUserId: user.id,
          studioId: membership?.studio.id ?? null,
          entityType: 'session',
          entityId: session.id,
          metadata: { device: describeDevice(request.headers['user-agent']) },
          ipHash: request.ipHash,
        })
        setSessionCookie(reply, deps, session.token, session.expiresAt)
        return buildSessionResponse(db, {
          sessionId: session.id,
          sessionExpiresAt: session.expiresAt,
          scope: 'studio',
          user: updated!,
          membership,
        })
      },
    )

    app.post(
      '/logout',
      {
        schema: { tags, summary: 'Se déconnecter (cet appareil)', response: { 200: okResponseSchema } },
      },
      async (request, reply) => {
        if (request.auth) {
          await db
            .update(sessions)
            .set({ revokedAt: new Date(), revokedReason: 'logout' })
            .where(eq(sessions.id, request.auth.sessionId))
          await audit(db, {
            action: 'auth.logout',
            actorUserId: request.auth.user.id,
            studioId: request.auth.membership?.studio.id ?? null,
            ipHash: request.ipHash,
          })
        }
        clearSessionCookie(reply, deps)
        return { ok: true as const }
      },
    )

    app.get(
      '/session',
      {
        schema: {
          tags,
          summary: 'Session courante',
          description: 'Utilisateur connecté, studio actif, permissions effectives et état de l’onboarding.',
          response: { 200: sessionResponseSchema, 401: errorResponseSchema },
        },
      },
      async (request) => buildSessionResponse(db, requireAuth(request)),
    )

    app.post(
      '/email/verify',
      {
        schema: {
          tags,
          summary: 'Confirmer l’adresse email',
          description: 'Ne nécessite pas d’être connecté : le lien peut être ouvert sur un autre appareil.',
          body: tokenInputSchema,
          response: { 200: z.object({ ok: z.literal(true), email: z.string() }), ...errorResponses },
        },
      },
      async (request) => {
        await enforce(RATE_LIMITS.verifyByIp, request.ipHash)
        const result = await db.transaction(async (tx) => {
          const consumed = await consumeAuthToken(tx, { token: request.body.token, purpose: 'email_verification' })
          if (!consumed.ok) return consumed
          const user = await findUserById(tx, consumed.userId)
          if (!user || user.email !== consumed.email) return { ok: false as const, reason: 'invalid' as const }
          if (!user.emailVerifiedAt) {
            await tx.update(users).set({ emailVerifiedAt: new Date() }).where(eq(users.id, user.id))
            const [membership] = await loadMemberships(tx, user.id)
            await audit(tx, {
              action: 'auth.email_verified',
              actorUserId: user.id,
              studioId: membership?.studio.id ?? null,
              ipHash: request.ipHash,
            })
          }
          return { ok: true as const, email: user.email }
        })
        if (!result.ok) throw tokenError(result.reason)
        return { ok: true as const, email: result.email }
      },
    )

    app.post(
      '/email/resend',
      {
        schema: {
          tags,
          summary: 'Renvoyer l’email de vérification',
          response: { 200: z.object({ ok: z.literal(true), alreadyVerified: z.boolean() }), ...errorResponses },
        },
      },
      async (request) => {
        const auth = requireAuth(request)
        if (auth.user.emailVerifiedAt) return { ok: true as const, alreadyVerified: true }
        await enforce(RATE_LIMITS.resendVerificationByUser, auth.user.id)
        await queue.send('email.send', { kind: 'verify_email', userId: auth.user.id })
        await audit(db, {
          action: 'auth.email_verification_requested',
          actorUserId: auth.user.id,
          studioId: auth.membership?.studio.id ?? null,
          ipHash: request.ipHash,
        })
        return { ok: true as const, alreadyVerified: false }
      },
    )

    app.post(
      '/password/forgot',
      {
        schema: {
          tags,
          summary: 'Demander un lien de réinitialisation',
          description:
            'Répond toujours de la même façon, que l’adresse corresponde à un compte ou non (pas d’énumération des comptes).',
          body: forgotPasswordInputSchema,
          response: { 200: okResponseSchema, ...errorResponses },
        },
      },
      async (request) => {
        await enforce(RATE_LIMITS.forgotByIp, request.ipHash)
        const { email } = request.body
        const perEmail = await hit(db, RATE_LIMITS.forgotByEmail, hashToken(email))
        // Au-delà de la limite par adresse, on ignore silencieusement (la réponse reste identique).
        if (perEmail.allowed) {
          const user = await findUserByEmail(db, email)
          if (user && user.status === 'active') {
            await queue.send('email.send', { kind: 'password_reset', userId: user.id })
            await audit(db, { action: 'auth.password_reset_requested', actorUserId: user.id, ipHash: request.ipHash })
          }
        }
        return { ok: true as const }
      },
    )

    app.post(
      '/password/reset',
      {
        schema: {
          tags,
          summary: 'Choisir un nouveau mot de passe (lien reçu par email)',
          description: 'Toutes les sessions du compte sont révoquées.',
          body: resetPasswordInputSchema,
          response: { 200: okResponseSchema, ...errorResponses },
        },
      },
      async (request, reply) => {
        await enforce(RATE_LIMITS.resetByIp, request.ipHash)
        const passwordHash = await hashPassword(request.body.password)
        const result = await db.transaction(async (tx) => {
          const consumed = await consumeAuthToken(tx, { token: request.body.token, purpose: 'password_reset' })
          if (!consumed.ok) return consumed
          const user = await findUserById(tx, consumed.userId)
          if (!user || user.email !== consumed.email || user.status !== 'active') {
            return { ok: false as const, reason: 'invalid' as const }
          }
          const now = new Date()
          await tx
            .update(users)
            .set({ passwordHash, passwordChangedAt: now, emailVerifiedAt: user.emailVerifiedAt ?? now })
            .where(eq(users.id, user.id))
          const revoked = await revokeUserSessions(tx, { userId: user.id, reason: 'password_reset' })
          const [membership] = await loadMemberships(tx, user.id)
          await audit(tx, {
            action: 'auth.password_reset',
            actorUserId: user.id,
            studioId: membership?.studio.id ?? null,
            metadata: { revokedSessions: revoked },
            ipHash: request.ipHash,
          })
          await queue.send('email.send', { kind: 'password_changed', userId: user.id }, { tx })
          return { ok: true as const }
        })
        if (!result.ok) throw tokenError(result.reason)
        clearSessionCookie(reply, deps)
        return { ok: true as const }
      },
    )

    app.post(
      '/password/change',
      {
        schema: {
          tags,
          summary: 'Modifier son mot de passe',
          description: 'Exige le mot de passe actuel. Les autres appareils sont déconnectés.',
          body: changePasswordInputSchema,
          response: { 200: z.object({ ok: z.literal(true), revokedSessions: z.number().int() }), ...errorResponses },
        },
      },
      async (request) => {
        const auth = requireAuth(request)
        await enforce(RATE_LIMITS.changePasswordByUser, auth.user.id)
        if (!(await verifyPassword(auth.user.passwordHash, request.body.currentPassword))) {
          throw new AppError(400, 'INVALID_CREDENTIALS', 'Mot de passe actuel incorrect.', {
            details: [{ path: 'currentPassword', message: 'Mot de passe actuel incorrect' }],
          })
        }
        const passwordHash = await hashPassword(request.body.newPassword)
        const revoked = await db.transaction(async (tx) => {
          await tx.update(users).set({ passwordHash, passwordChangedAt: new Date() }).where(eq(users.id, auth.user.id))
          const count = await revokeUserSessions(tx, {
            userId: auth.user.id,
            exceptSessionId: auth.sessionId,
            reason: 'password_changed',
          })
          await audit(tx, {
            action: 'auth.password_changed',
            actorUserId: auth.user.id,
            studioId: auth.membership?.studio.id ?? null,
            metadata: { revokedSessions: count },
            ipHash: request.ipHash,
          })
          await queue.send('email.send', { kind: 'password_changed', userId: auth.user.id }, { tx })
          return count
        })
        return { ok: true as const, revokedSessions: revoked }
      },
    )

    app.get(
      '/sessions',
      {
        schema: {
          tags,
          summary: 'Appareils connectés',
          response: { 200: deviceSessionListSchema, 401: errorResponseSchema },
        },
      },
      async (request) => {
        const auth = requireAuth(request)
        const rows = await db
          .select()
          .from(sessions)
          .where(and(eq(sessions.userId, auth.user.id), isNull(sessions.revokedAt), gt(sessions.expiresAt, new Date())))
          .orderBy(desc(sessions.lastSeenAt))
        return {
          items: rows.map((row) => ({
            id: row.id,
            current: row.id === auth.sessionId,
            device: describeDevice(row.userAgent),
            createdAt: row.createdAt.toISOString(),
            lastSeenAt: row.lastSeenAt.toISOString(),
            expiresAt: row.expiresAt.toISOString(),
          })),
        }
      },
    )

    app.delete(
      '/sessions/:sessionId',
      {
        schema: {
          tags,
          summary: 'Déconnecter un appareil',
          params: z.object({ sessionId: z.uuid() }),
          response: { 200: revokeResultSchema, 401: errorResponseSchema, 404: errorResponseSchema },
        },
      },
      async (request, reply) => {
        const auth = requireAuth(request)
        const revoked = await db
          .update(sessions)
          .set({ revokedAt: new Date(), revokedReason: 'revoked_by_user' })
          .where(
            and(
              eq(sessions.id, request.params.sessionId),
              eq(sessions.userId, auth.user.id),
              isNull(sessions.revokedAt),
            ),
          )
          .returning({ id: sessions.id })
        if (revoked.length === 0) throw errors.notFound('Session introuvable.')
        await audit(db, {
          action: 'auth.session_revoked',
          actorUserId: auth.user.id,
          studioId: auth.membership?.studio.id ?? null,
          entityType: 'session',
          entityId: request.params.sessionId,
          ipHash: request.ipHash,
        })
        if (request.params.sessionId === auth.sessionId) clearSessionCookie(reply, deps)
        return { revoked: 1 }
      },
    )

    app.post(
      '/sessions/revoke-all',
      {
        schema: {
          tags,
          summary: 'Déconnecter tous les appareils',
          description: '`keepCurrent: true` conserve la session de cet appareil.',
          body: z.object({ keepCurrent: z.boolean().default(true) }),
          response: { 200: revokeResultSchema, 401: errorResponseSchema },
        },
      },
      async (request, reply) => {
        const auth = requireAuth(request)
        const keepCurrent = request.body.keepCurrent
        const revoked = await revokeUserSessions(db, {
          userId: auth.user.id,
          exceptSessionId: keepCurrent ? auth.sessionId : undefined,
          reason: 'revoke_all',
        })
        await audit(db, {
          action: 'auth.sessions_revoked',
          actorUserId: auth.user.id,
          studioId: auth.membership?.studio.id ?? null,
          metadata: { revoked, keepCurrent },
          ipHash: request.ipHash,
        })
        if (!keepCurrent) clearSessionCookie(reply, deps)
        return { revoked }
      },
    )
  }
}

function tokenError(reason: 'invalid' | 'expired' | 'used') {
  if (reason === 'expired') return new AppError(400, 'TOKEN_EXPIRED', 'Ce lien a expiré. Demandez-en un nouveau.')
  if (reason === 'used') return new AppError(400, 'TOKEN_USED', 'Ce lien a déjà été utilisé.')
  return new AppError(400, 'TOKEN_INVALID', 'Ce lien est invalide.')
}
