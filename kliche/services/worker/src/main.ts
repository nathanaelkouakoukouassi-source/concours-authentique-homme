import { loadWorkerConfig } from '@kliche/config'
import { createDatabase } from '@kliche/database'
import { createBoss } from '@kliche/jobs'
import { createEmailTransport, registerWorkers, type Logger } from './runtime'

const config = loadWorkerConfig()
const log: Logger = (level, message, extra) => {
  const line = JSON.stringify({ level, time: new Date().toISOString(), service: 'worker', message, ...extra })
  if (level === 'error') console.error(line)
  else console.log(line)
}

const database = createDatabase(config.databaseUrl, { max: config.databasePoolMax, applicationName: 'kliche-worker' })
const boss = createBoss(config.databaseUrl, { max: config.concurrency + 2, supervise: true, schedule: true })
boss.on('error', (error) => log('error', 'pg-boss', { error: String(error) }))
await boss.start()

const transport = createEmailTransport(config, (message) => log('info', message))
await registerWorkers({ boss, db: database.db, transport, config, log })
log('info', `Worker démarré (emails : ${transport.kind})`)

const shutdown = async (signal: string) => {
  log('info', `Arrêt du worker (${signal})`)
  await boss.stop({ graceful: true, timeout: 20_000 })
  await database.close()
  process.exit(0)
}
process.on('SIGINT', () => void shutdown('SIGINT'))
process.on('SIGTERM', () => void shutdown('SIGTERM'))
