import type { WorkerConfig } from '@kliche/config'
import type { Database } from '@kliche/database'
import { fileTransport, memoryTransport, smtpTransport, type EmailTransport } from '@kliche/email'
import { SCHEDULES, ensureQueues, type EmailJobData, type PgBoss } from '@kliche/jobs'
import { handleCleanup } from './handlers/cleanup'
import { handleEmailJob } from './handlers/email'

export function createEmailTransport(config: WorkerConfig, log: (message: string) => void): EmailTransport {
  switch (config.email.transport) {
    case 'smtp':
      return smtpTransport({ url: config.email.smtpUrl!, from: config.email.from })
    case 'file':
      return fileTransport({ dir: config.email.fileDir, from: config.email.from, log })
    case 'memory':
      return memoryTransport()
  }
}

export type Logger = (level: 'info' | 'warn' | 'error', message: string, extra?: Record<string, unknown>) => void

/**
 * Branche les gestionnaires sur les files. En cas d'exception, pg-boss
 * reprogramme la tâche (délai exponentiel), puis la déplace dans la file
 * « .dead » après le dernier essai.
 */
export async function registerWorkers(input: {
  boss: PgBoss
  db: Database
  transport: EmailTransport
  config: Pick<WorkerConfig, 'apps' | 'concurrency'>
  log: Logger
}) {
  const { boss, db, transport, config, log } = input
  await ensureQueues(boss)

  await boss.work<EmailJobData>(
    'email.send',
    { batchSize: 1, localConcurrency: config.concurrency },
    async ([job]) => {
      if (!job) return
      try {
        const outcome = await handleEmailJob(
          { db, transport, studioUrl: config.apps.studio, log: (message, extra) => log('info', message, extra) },
          job.data,
        )
        log('info', 'email.send traité', { jobId: job.id, kind: job.data.kind, ...outcome })
        return outcome
      } catch (error) {
        log('error', 'email.send en échec', { jobId: job.id, kind: job.data.kind, retry: job.retryCount, error: String(error) })
        throw error
      }
    },
  )

  await boss.work('maintenance.cleanup', { batchSize: 1 }, async () => {
    const result = await handleCleanup(db)
    log('info', 'maintenance.cleanup terminé', result)
    return result
  })

  for (const schedule of SCHEDULES) {
    await boss.schedule(schedule.queue, schedule.cron, {}, { tz: 'UTC' })
  }
}
