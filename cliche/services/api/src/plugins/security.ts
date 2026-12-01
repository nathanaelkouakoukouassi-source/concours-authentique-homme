import helmet from '@fastify/helmet'
import type { FastifyError } from 'fastify'
import { hasZodFastifySchemaValidationErrors, isResponseSerializationError } from 'fastify-type-provider-zod'
import type { App, AppDeps } from '../context'
import { AppError } from '../lib/errors'

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

/**
 * En-têtes de sécurité, protection CSRF par vérification d'origine, et format
 * d'erreur unique { error: { code, message, details? } }.
 */
export async function registerSecurity(app: App, deps: AppDeps) {
  await app.register(helmet, {
    contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
    crossOriginResourcePolicy: { policy: 'same-site' },
  })

  // Protection CSRF : en plus des cookies SameSite=Lax et des corps JSON
  // obligatoires, toute requête modifiante émise par un navigateur doit venir
  // d'une application Cliché connue.
  const trusted = new Set(deps.config.trustedOrigins)
  app.addHook('onRequest', async (request) => {
    if (!UNSAFE_METHODS.has(request.method)) return
    const origin = request.headers.origin
    if (origin && !trusted.has(origin)) {
      throw new AppError(403, 'ORIGIN_REJECTED', 'Origine de la requête non autorisée.')
    }
    if (!origin && request.headers['sec-fetch-site'] === 'cross-site') {
      throw new AppError(403, 'ORIGIN_REJECTED', 'Origine de la requête non autorisée.')
    }
  })

  app.setErrorHandler((error: FastifyError | AppError, request, reply) => {
    if (error instanceof AppError) {
      if (error.extra.retryAfterSeconds) reply.header('retry-after', String(error.extra.retryAfterSeconds))
      return reply.status(error.statusCode).send({
        error: {
          code: error.code,
          message: error.message,
          ...(error.extra.details ? { details: error.extra.details } : {}),
          ...(error.extra.retryAfterSeconds ? { retryAfterSeconds: error.extra.retryAfterSeconds } : {}),
        },
      })
    }
    if (hasZodFastifySchemaValidationErrors(error)) {
      return reply.status(400).send({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Certaines informations sont invalides.',
          details: error.validation.map((issue) => ({
            path: issue.instancePath.replace(/^\//, '').replaceAll('/', '.'),
            message: issue.message ?? 'Valeur invalide',
          })),
        },
      })
    }
    if (isResponseSerializationError(error)) {
      request.log.error({ err: error, issues: error.cause.issues }, 'Réponse non conforme au contrat')
      return reply.status(500).send({ error: { code: 'INTERNAL_ERROR', message: 'Erreur interne.' } })
    }
    if (error.statusCode === 429) {
      return reply.status(429).send({ error: { code: 'RATE_LIMITED', message: 'Trop de requêtes. Réessayez plus tard.' } })
    }
    if (error.statusCode && error.statusCode >= 400 && error.statusCode < 500) {
      return reply.status(error.statusCode).send({
        error: { code: 'VALIDATION_ERROR', message: error.message },
      })
    }
    request.log.error({ err: error }, 'Erreur non gérée')
    return reply.status(500).send({ error: { code: 'INTERNAL_ERROR', message: 'Erreur interne. L’incident a été enregistré.' } })
  })

  app.setNotFoundHandler((request, reply) => {
    reply.status(404).send({ error: { code: 'NOT_FOUND', message: `Route introuvable : ${request.method} ${request.url.split('?')[0]}` } })
  })
}
