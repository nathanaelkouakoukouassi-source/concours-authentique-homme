import { eq } from 'drizzle-orm'
import { loadApiConfig } from '@cliche/config'
import { createDatabase, users, type DatabaseHandle } from '@cliche/database'
import { testDatabaseUrl, truncateAll } from '@cliche/database/testing'
import { memoryTransport, type OutgoingEmail } from '@cliche/email'
import { recordingQueue, type EmailJobData } from '@cliche/jobs'
import { handleEmailJob } from '@cliche/worker'
import type { InjectOptions, LightMyRequestResponse } from 'fastify'
import { buildApp } from '../src/app'
import type { App } from '../src/context'

export const STUDIO_ORIGIN = 'http://studio.test'

export interface TestContext {
  app: App
  database: DatabaseHandle
  queue: ReturnType<typeof recordingQueue>
  transport: ReturnType<typeof memoryTransport>
  config: ReturnType<typeof loadApiConfig>
  client(): TestClient
  /** Exécute les emails enfilés avec le vrai gestionnaire du worker. */
  deliverEmails(): Promise<OutgoingEmail[]>
  reset(): Promise<void>
  close(): Promise<void>
}

export async function createTestContext(): Promise<TestContext> {
  const config = loadApiConfig({
    NODE_ENV: 'test',
    DATABASE_URL: testDatabaseUrl(),
    SECRET_KEY: 'cle-secrete-de-test-suffisamment-longue-0123456789',
    APP_STUDIO_URL: STUDIO_ORIGIN,
    TRUSTED_ORIGINS: STUDIO_ORIGIN,
    LOG_LEVEL: 'silent',
    ENABLE_API_DOCS: 'false',
  })
  const database = createDatabase(config.databaseUrl, { max: 5 })
  const queue = recordingQueue()
  const transport = memoryTransport()
  const app = await buildApp({ config, db: database.db, queue }, { logger: false })
  await app.ready()

  return {
    app,
    database,
    queue,
    transport,
    config,
    client: () => new TestClient(app),
    async deliverEmails() {
      const jobs = queue.jobs.filter((job) => job.queue === 'email.send')
      queue.clear()
      const before = transport.outbox.length
      for (const job of jobs) {
        await handleEmailJob(
          { db: database.db, transport, studioUrl: STUDIO_ORIGIN, log: () => {} },
          job.data as EmailJobData,
        )
      }
      return transport.outbox.slice(before)
    },
    async reset() {
      await truncateAll(database.pool)
      queue.clear()
      transport.clear()
    },
    async close() {
      await app.close()
      await database.close()
    },
  }
}

/** Client HTTP avec gestion des cookies, comme un navigateur sur l'application Studio. */
export class TestClient {
  readonly cookies = new Map<string, string>()
  userAgent = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/537.36 Chrome/131.0 Safari/537.36'
  origin: string | null = STUDIO_ORIGIN

  constructor(private readonly app: App) {}

  async request(options: InjectOptions & { method: string; url: string }): Promise<LightMyRequestResponse> {
    const headers: Record<string, string> = { 'user-agent': this.userAgent, ...(options.headers as Record<string, string>) }
    if (this.origin && options.method !== 'GET') headers.origin = this.origin
    if (this.cookies.size > 0) {
      headers.cookie = [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; ')
    }
    const response = await this.app.inject({ ...options, headers })
    for (const cookie of response.cookies as { name: string; value: string; expires?: Date }[]) {
      if (!cookie.value || (cookie.expires && cookie.expires.getTime() <= Date.now())) this.cookies.delete(cookie.name)
      else this.cookies.set(cookie.name, cookie.value)
    }
    return response
  }

  get(url: string) {
    return this.request({ method: 'GET', url })
  }
  post(url: string, payload?: unknown) {
    return this.request({ method: 'POST', url, payload: (payload ?? {}) as object })
  }
  patch(url: string, payload: unknown) {
    return this.request({ method: 'PATCH', url, payload: payload as object })
  }
  delete(url: string) {
    return this.request({ method: 'DELETE', url })
  }
}

let counter = 0
export function registration(overrides: Record<string, unknown> = {}) {
  counter += 1
  return {
    firstName: 'Awa',
    lastName: 'Koné',
    professionalName: `Studio Lumière ${counter}`,
    email: `awa.${counter}.${Date.now()}@exemple.test`,
    phone: '+225 07 00 00 00 00',
    password: 'lumiere-douce-2026',
    passwordConfirmation: 'lumiere-douce-2026',
    country: 'CI',
    city: 'Abidjan',
    acceptTerms: true,
    acceptPrivacy: true,
    ...overrides,
  }
}

export async function registerUser(ctx: TestContext, overrides: Record<string, unknown> = {}) {
  const client = ctx.client()
  const input = registration(overrides)
  const response = await client.post('/v1/auth/register', input)
  if (response.statusCode !== 201) throw new Error(`Inscription échouée : ${response.statusCode} ${response.body}`)
  const body = response.json()
  return { client, input, session: body, userId: body.user.id as string, studioId: body.studio.id as string }
}

export function extractToken(email: OutgoingEmail): string {
  const match = /#token=([A-Za-z0-9_-]+)/.exec(email.text)
  if (!match) throw new Error('Aucun jeton dans l’email')
  return match[1]!
}

export async function setUserStatus(ctx: TestContext, userId: string, status: 'active' | 'suspended') {
  await ctx.database.db.update(users).set({ status }).where(eq(users.id, userId))
}
