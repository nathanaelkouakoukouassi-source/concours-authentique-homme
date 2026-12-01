import { randomUUID } from 'node:crypto'
import cookie from '@fastify/cookie'
import rateLimit from '@fastify/rate-limit'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import Fastify from 'fastify'
import { jsonSchemaTransform, serializerCompiler, validatorCompiler, type ZodTypeProvider } from 'fastify-type-provider-zod'
import type { App, AppDeps } from './context'
import { accountRoutes } from './modules/account/routes'
import { authRoutes } from './modules/auth/routes'
import { clientRoutes } from './modules/clients/routes'
import { dashboardRoutes } from './modules/dashboard/routes'
import { eventRoutes } from './modules/events/routes'
import { healthRoutes } from './modules/health'
import { onboardingRoutes } from './modules/onboarding/routes'
import { registerSecurity } from './plugins/security'
import { registerSession } from './plugins/session'

export interface BuildAppOptions {
  logger?: boolean
}

/**
 * API centralisée de Kliché : un monolithe modulaire, un module par domaine
 * métier, consommé par les trois applications (Studio, Client, Administration).
 */
export async function buildApp(deps: AppDeps, options: BuildAppOptions = {}): Promise<App> {
  const { config } = deps
  const app = Fastify({
    logger:
      options.logger === false
        ? false
        : {
            level: config.logLevel,
            redact: {
              paths: ['req.headers.cookie', 'req.headers.authorization', 'res.headers["set-cookie"]'],
              remove: true,
            },
            serializers: {
              // Pas d'adresse IP ni d'en-têtes dans les journaux : uniquement ce qui sert au diagnostic.
              req: (request) => ({ id: request.id, method: request.method, url: request.url?.split('?')[0] }),
            },
          },
    // Nombre de proxys de confiance : on ne croit que les n derniers relais de X-Forwarded-For.
    trustProxy:
      typeof config.trustProxy === 'number'
        ? (_address: string, hop: number) => hop < (config.trustProxy as number)
        : config.trustProxy,
    genReqId: () => randomUUID(),
    requestIdHeader: false,
    bodyLimit: 256 * 1024,
  }).withTypeProvider<ZodTypeProvider>()

  app.setValidatorCompiler(validatorCompiler)
  app.setSerializerCompiler(serializerCompiler)
  app.addHook('onSend', async (request, reply) => {
    reply.header('x-request-id', request.id)
    reply.header('cache-control', 'no-store')
  })

  await app.register(cookie)
  await registerSecurity(app, deps)
  // Protection grossière contre les abus (par instance). Les limites fines
  // (connexion, inscription, réinitialisation) sont partagées en base.
  await app.register(rateLimit, { max: 600, timeWindow: '1 minute', keyGenerator: (request) => request.ip })

  await app.register(swagger, {
    openapi: {
      openapi: '3.1.0',
      info: {
        title: 'API Kliché',
        version: '0.1.0',
        description:
          'API centralisée de Kliché (Studio, Client, Administration). Authentification par cookie de session httpOnly. Erreurs au format `{ error: { code, message, details? } }`.',
      },
      servers: [{ url: '/' }],
      components: {
        securitySchemes: {
          sessionCookie: { type: 'apiKey', in: 'cookie', name: config.session.cookieName },
        },
      },
      security: [{ sessionCookie: [] }],
    },
    transform: jsonSchemaTransform,
  })
  if (config.apiDocs) {
    await app.register(swaggerUi, { routePrefix: '/docs', staticCSP: true })
  }

  registerSession(app, deps)

  await app.register(healthRoutes(deps))
  await app.register(authRoutes(deps), { prefix: '/v1/auth' })
  await app.register(accountRoutes(deps), { prefix: '/v1' })
  await app.register(onboardingRoutes(deps), { prefix: '/v1/onboarding' })
  await app.register(dashboardRoutes(deps), { prefix: '/v1/dashboard' })
  await app.register(clientRoutes(deps), { prefix: '/v1/clients' })
  await app.register(eventRoutes(deps), { prefix: '/v1/events' })

  return app
}
