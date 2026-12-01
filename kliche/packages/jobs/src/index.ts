import { sql } from 'drizzle-orm'
import { PgBoss, fromDrizzle, type DrizzleTransactionLike, type Queue } from 'pg-boss'

/**
 * Tâches asynchrones de Kliché (cahier des charges §30). Les traitements
 * lourds ou dépendant d'un service externe (emails, traitement d'images, ZIP,
 * nettoyage) ne s'exécutent jamais dans la requête HTTP : l'API enfile une
 * tâche, le worker l'exécute avec reprises automatiques.
 *
 * Moteur : pg-boss (file de tâches dans PostgreSQL) — pas d'infrastructure
 * supplémentaire, enfilage transactionnel avec les écritures métier.
 */

export type EmailJobData =
  | { kind: 'verify_email'; userId: string }
  | { kind: 'password_reset'; userId: string }
  | { kind: 'password_changed'; userId: string }

export interface JobPayloads {
  'email.send': EmailJobData
  'maintenance.cleanup': Record<string, never>
}

export type QueueName = keyof JobPayloads

export const DEAD_LETTER_SUFFIX = '.dead'

/** Politique de reprise par file : nombre d'essais, délai exponentiel, file des échecs définitifs. */
export const QUEUE_DEFINITIONS: Record<QueueName, Omit<Queue, 'name'>> = {
  'email.send': {
    retryLimit: 6,
    retryDelay: 20,
    retryBackoff: true,
    retryDelayMax: 3600,
    expireInSeconds: 120,
    deleteAfterSeconds: 7 * 24 * 3600,
    deadLetter: `email.send${DEAD_LETTER_SUFFIX}`,
  },
  'maintenance.cleanup': {
    retryLimit: 2,
    retryDelay: 60,
    expireInSeconds: 600,
    deleteAfterSeconds: 24 * 3600,
  },
}

export const SCHEDULES: { queue: QueueName; cron: string }[] = [
  // Tous les jours à 03:17 UTC.
  { queue: 'maintenance.cleanup', cron: '17 3 * * *' },
]

export interface SendOptions {
  /** Transaction Drizzle en cours : la tâche n'existe que si la transaction est validée. */
  tx?: DrizzleTransactionLike
  /** Empêche les doublons (une seule tâche active par clé). */
  singletonKey?: string
  startAfterSeconds?: number
}

export interface JobQueue {
  send<Q extends QueueName>(queue: Q, data: JobPayloads[Q], options?: SendOptions): Promise<string | null>
}

export function createBoss(databaseUrl: string, options: { max?: number; supervise?: boolean; schedule?: boolean } = {}): PgBoss {
  return new PgBoss({
    connectionString: databaseUrl,
    schema: 'pgboss',
    application_name: 'kliche-jobs',
    max: options.max ?? 4,
    supervise: options.supervise ?? false,
    schedule: options.schedule ?? false,
  })
}

/** Crée les files (et leurs files d'échecs) si elles n'existent pas encore. */
export async function ensureQueues(boss: PgBoss): Promise<void> {
  for (const [name, definition] of Object.entries(QUEUE_DEFINITIONS)) {
    if (definition.deadLetter && !(await boss.getQueue(definition.deadLetter))) {
      await boss.createQueue(definition.deadLetter, { retentionSeconds: 30 * 24 * 3600, deleteAfterSeconds: 30 * 24 * 3600 })
    }
    if (!(await boss.getQueue(name))) {
      await boss.createQueue(name, definition)
    }
  }
}

export function pgBossQueue(boss: PgBoss): JobQueue {
  return {
    send(queue, data, options = {}) {
      return boss.send(queue, data, {
        ...(options.tx ? { db: fromDrizzle(options.tx, sql) } : {}),
        ...(options.singletonKey ? { singletonKey: options.singletonKey } : {}),
        ...(options.startAfterSeconds ? { startAfter: options.startAfterSeconds } : {}),
      })
    },
  }
}

/** Tests : enregistre les tâches enfilées sans les exécuter. */
export function recordingQueue(): JobQueue & {
  jobs: { queue: QueueName; data: JobPayloads[QueueName] }[]
  clear(): void
} {
  const jobs: { queue: QueueName; data: JobPayloads[QueueName] }[] = []
  return {
    jobs,
    clear: () => {
      jobs.length = 0
    },
    async send(queue, data) {
      jobs.push({ queue, data })
      return `recorded-${jobs.length}`
    },
  }
}

export { PgBoss }
