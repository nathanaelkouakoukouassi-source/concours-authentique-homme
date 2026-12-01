import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { createDatabase } from './client'

export const MIGRATIONS_FOLDER = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../migrations')

/** Applique les migrations SQL versionnées (idempotent). */
export async function runMigrations(url: string, migrationsFolder = MIGRATIONS_FOLDER) {
  const handle = createDatabase(url, { max: 1, applicationName: 'kliche-migrate' })
  try {
    await migrate(handle.db, { migrationsFolder })
  } finally {
    await handle.close()
  }
}
