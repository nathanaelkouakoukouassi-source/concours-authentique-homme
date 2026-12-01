import type { ApiConfig } from '@cliche/config'
import type { Database } from '@cliche/database'
import type { JobQueue } from '@cliche/jobs'
import type { FastifyBaseLogger, FastifyInstance, RawReplyDefaultExpression, RawRequestDefaultExpression, RawServerDefault } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'

/** Dépendances injectées dans l'application (remplaçables en test). */
export interface AppDeps {
  config: ApiConfig
  db: Database
  queue: JobQueue
}

export type App = FastifyInstance<
  RawServerDefault,
  RawRequestDefaultExpression,
  RawReplyDefaultExpression,
  FastifyBaseLogger,
  ZodTypeProvider
>
