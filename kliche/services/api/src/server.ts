import { loadApiConfig } from '@kliche/config'
import { createDatabase } from '@kliche/database'
import { createBoss, ensureQueues, pgBossQueue } from '@kliche/jobs'
import { buildApp } from './app'

const config = loadApiConfig()
const database = createDatabase(config.databaseUrl, { max: config.databasePoolMax, applicationName: 'kliche-api' })
const boss = createBoss(config.databaseUrl, { max: 2 })
boss.on('error', (error) => console.error('[jobs]', error))
await boss.start()
await ensureQueues(boss)

const app = await buildApp({ config, db: database.db, queue: pgBossQueue(boss) })

const shutdown = async (signal: string) => {
  app.log.info({ signal }, 'Arrêt de l’API')
  await app.close()
  await boss.stop({ graceful: true, timeout: 10_000 })
  await database.close()
  process.exit(0)
}
process.on('SIGINT', () => void shutdown('SIGINT'))
process.on('SIGTERM', () => void shutdown('SIGTERM'))

await app.listen({ host: config.host, port: config.port })
