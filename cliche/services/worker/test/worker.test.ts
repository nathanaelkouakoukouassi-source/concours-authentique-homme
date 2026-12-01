import { eq, sql } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { hashPassword, hashToken } from '@cliche/auth'
import { authTokens, createDatabase, rateLimitBuckets, sessions, users, type DatabaseHandle } from '@cliche/database'
import { testDatabaseUrl, truncateAll } from '@cliche/database/testing'
import { memoryTransport } from '@cliche/email'
import { createBoss, pgBossQueue, type PgBoss } from '@cliche/jobs'
import { handleCleanup, handleEmailJob, registerWorkers } from '../src/index'

let database: DatabaseHandle
let boss: PgBoss
const transport = memoryTransport()

async function createUser(overrides: Partial<typeof users.$inferInsert> = {}) {
  const [user] = await database.db
    .insert(users)
    .values({
      email: `worker.${Date.now()}.${Math.random().toString(36).slice(2)}@exemple.test`,
      passwordHash: await hashPassword('mot-de-passe-worker'),
      firstName: 'Kofi',
      lastName: 'Mensah',
      ...overrides,
    })
    .returning()
  return user!
}

async function waitFor<T>(probe: () => T | undefined | null | false, timeoutMs = 15_000): Promise<T> {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    const value = probe()
    if (value) return value
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  throw new Error('Délai dépassé')
}

beforeAll(async () => {
  database = createDatabase(testDatabaseUrl(), { max: 5 })
  boss = createBoss(testDatabaseUrl(), { max: 4 })
  await boss.start()
  await registerWorkers({
    boss,
    db: database.db,
    transport,
    config: { apps: { studio: 'http://studio.test', client: 'http://client.test', admin: 'http://admin.test' }, concurrency: 2 },
    log: () => {},
  })
})
beforeEach(async () => {
  await truncateAll(database.pool)
  transport.clear()
})
afterAll(async () => {
  await boss.stop({ graceful: false, timeout: 2_000 })
  await database.close()
})

describe('file de tâches (pg-boss réel)', () => {
  it('une tâche email enfilée est traitée par le worker', async () => {
    const user = await createUser()
    await pgBossQueue(boss).send('email.send', { kind: 'verify_email', userId: user.id })
    const email = await waitFor(() => transport.outbox.find((item) => item.to === user.email))
    expect(email.category).toBe('verify_email')
    const token = /#token=([A-Za-z0-9_-]+)/.exec(email.text)![1]!
    const [stored] = await database.db.select().from(authTokens).where(eq(authTokens.userId, user.id))
    expect(stored!.tokenHash).toBe(hashToken(token))
  })

  it('enfilage transactionnel : rien n’est enfilé si la transaction est annulée', async () => {
    const user = await createUser()
    const queue = pgBossQueue(boss)
    await expect(
      database.db.transaction(async (tx) => {
        await queue.send('email.send', { kind: 'password_changed', userId: user.id }, { tx })
        throw new Error('annulation')
      }),
    ).rejects.toThrow('annulation')

    await database.db.transaction(async (tx) => {
      await queue.send('email.send', { kind: 'password_reset', userId: user.id }, { tx })
    })
    const email = await waitFor(() => transport.outbox.find((item) => item.to === user.email))
    expect(email.category).toBe('password_reset')
    await new Promise((resolve) => setTimeout(resolve, 1500))
    expect(transport.outbox.filter((item) => item.to === user.email).map((item) => item.category)).toEqual(['password_reset'])
  })

  it('les files et la planification du nettoyage existent', async () => {
    expect(await boss.getQueue('email.send')).toMatchObject({ name: 'email.send', deadLetter: 'email.send.dead', retryLimit: 6 })
    expect(await boss.getQueue('email.send.dead')).not.toBeNull()
    const schedules = await boss.getSchedules('maintenance.cleanup')
    expect(schedules[0]).toMatchObject({ name: 'maintenance.cleanup', cron: '17 3 * * *' })
  })
})

describe('gestionnaire email', () => {
  it('n’envoie pas de vérification à une adresse déjà vérifiée', async () => {
    const user = await createUser({ emailVerifiedAt: new Date() })
    const outcome = await handleEmailJob(
      { db: database.db, transport, studioUrl: 'http://studio.test', log: () => {} },
      { kind: 'verify_email', userId: user.id },
    )
    expect(outcome).toEqual({ status: 'skipped', reason: 'already_verified' })
    expect(transport.outbox).toHaveLength(0)
  })

  it('ignore un utilisateur supprimé', async () => {
    const outcome = await handleEmailJob(
      { db: database.db, transport, studioUrl: 'http://studio.test', log: () => {} },
      { kind: 'password_reset', userId: '00000000-0000-4000-8000-000000000000' },
    )
    expect(outcome.status).toBe('skipped')
  })

  it('une erreur d’envoi est propagée pour que pg-boss réessaie', async () => {
    const user = await createUser()
    const failing = { kind: 'memory' as const, send: async () => Promise.reject(new Error('SMTP indisponible')) }
    await expect(
      handleEmailJob({ db: database.db, transport: failing, studioUrl: 'http://studio.test', log: () => {} }, {
        kind: 'password_changed',
        userId: user.id,
      }),
    ).rejects.toThrow('SMTP indisponible')
  })
})

describe('nettoyage', () => {
  it('supprime uniquement les données techniques expirées', async () => {
    const user = await createUser()
    const now = new Date()
    const day = 24 * 3600 * 1000
    await database.db.insert(rateLimitBuckets).values([
      { key: 'expire', count: 3, resetAt: new Date(now.getTime() - 1000) },
      { key: 'actif', count: 1, resetAt: new Date(now.getTime() + 60_000) },
    ])
    await database.db.insert(authTokens).values([
      { userId: user.id, purpose: 'password_reset', tokenHash: 'a', email: user.email, expiresAt: new Date(now.getTime() - 8 * day) },
      { userId: user.id, purpose: 'password_reset', tokenHash: 'b', email: user.email, expiresAt: new Date(now.getTime() + day) },
    ])
    await database.db.insert(sessions).values([
      { userId: user.id, tokenHash: 's1', scope: 'studio', expiresAt: new Date(now.getTime() - 31 * day) },
      { userId: user.id, tokenHash: 's2', scope: 'studio', expiresAt: new Date(now.getTime() + day), revokedAt: new Date(now.getTime() - 31 * day) },
      { userId: user.id, tokenHash: 's3', scope: 'studio', expiresAt: new Date(now.getTime() + day) },
    ])
    expect(await handleCleanup(database.db, now)).toEqual({ rateLimitBuckets: 1, authTokens: 1, sessions: 2 })
    const remaining = await database.db.execute<{ n: number }>(sql`select count(*)::int as n from sessions`)
    expect(remaining.rows[0]!.n).toBe(1)
  })
})
