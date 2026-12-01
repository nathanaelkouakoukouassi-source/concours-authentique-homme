import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import pg from 'pg'

/**
 * Les tests créent de nombreux comptes depuis la même adresse IP : on remet à
 * zéro les compteurs anti-abus de la base de développement avant la suite
 * (les limites elles-mêmes sont testées par les tests d'intégration de l'API).
 */
export default async function globalSetup() {
  const envFile = path.resolve(import.meta.dirname, '../../.env')
  const fromFile = existsSync(envFile) ? /^DATABASE_URL=(.+)$/m.exec(readFileSync(envFile, 'utf8'))?.[1] : undefined
  const url = process.env.DATABASE_URL ?? fromFile
  if (!url) throw new Error('DATABASE_URL introuvable')
  const client = new pg.Client({ connectionString: url })
  await client.connect()
  await client.query('DELETE FROM rate_limit_buckets')
  await client.end()
}
