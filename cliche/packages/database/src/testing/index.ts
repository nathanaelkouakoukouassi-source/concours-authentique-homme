import pg from 'pg'
import { runMigrations } from '../migrate'

export const DEFAULT_TEST_DATABASE_URL = 'postgres://cliche:cliche@localhost:5432/cliche_test'

export function testDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL ?? DEFAULT_TEST_DATABASE_URL
  if (!/test/.test(new URL(url).pathname)) {
    throw new Error(`Refus : la base de test doit contenir « test » dans son nom (${url}).`)
  }
  return url
}

/** Recrée entièrement le schéma de la base de test puis applique les migrations. */
export async function resetTestDatabase(url = testDatabaseUrl()): Promise<void> {
  const client = new pg.Client({ connectionString: url })
  await client.connect()
  try {
    await client.query('DROP SCHEMA IF EXISTS public CASCADE')
    await client.query('DROP SCHEMA IF EXISTS drizzle CASCADE')
    await client.query('DROP SCHEMA IF EXISTS pgboss CASCADE')
    await client.query('CREATE SCHEMA public')
  } finally {
    await client.end()
  }
  await runMigrations(url)
}

/** Vide toutes les tables applicatives (entre deux tests). */
export async function truncateAll(pool: pg.Pool): Promise<void> {
  const { rows } = await pool.query<{ tablename: string }>(
    "SELECT tablename FROM pg_tables WHERE schemaname = 'public'",
  )
  if (rows.length === 0) return
  await pool.query(`TRUNCATE ${rows.map((row) => `"public"."${row.tablename}"`).join(', ')} RESTART IDENTITY CASCADE`)
}
