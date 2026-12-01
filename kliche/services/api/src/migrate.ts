import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { runMigrations } from '@kliche/database'

/**
 * Applique les migrations (image Docker : `node dist/migrate.js`, à lancer
 * avant le démarrage d'une nouvelle version). Idempotent.
 */
const url = process.env.DATABASE_URL
if (!url) {
  console.error('DATABASE_URL est requis.')
  process.exit(1)
}
const folder = process.env.MIGRATIONS_DIR ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../migrations')
await runMigrations(url, folder)
console.log(`Migrations appliquées (${folder}).`)
