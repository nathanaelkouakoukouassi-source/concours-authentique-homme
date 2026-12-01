import { sql } from 'drizzle-orm'
import { z } from 'zod'
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import type { AppDeps } from '../context'

export function healthRoutes(deps: AppDeps): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(
      '/health',
      { schema: { tags: ['Supervision'], summary: 'Le processus répond', response: { 200: z.object({ status: z.literal('ok') }) } } },
      async () => ({ status: 'ok' as const }),
    )
    app.get(
      '/ready',
      {
        schema: {
          tags: ['Supervision'],
          summary: 'Prêt à servir (base de données joignable)',
          response: { 200: z.object({ status: z.literal('ready') }), 503: z.object({ status: z.literal('unavailable') }) },
        },
      },
      async (request, reply) => {
        try {
          await deps.db.execute(sql`select 1`)
          return { status: 'ready' as const }
        } catch (error) {
          request.log.error({ err: error }, 'Base de données injoignable')
          return reply.status(503).send({ status: 'unavailable' as const })
        }
      },
    )
  }
}
