import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { loadApiConfig } from '@cliche/config'
import { createDatabase } from '@cliche/database'
import { recordingQueue } from '@cliche/jobs'
import { buildApp } from '../app'

/** Génère documentation/api/openapi.json à partir des schémas des routes. */
const config = loadApiConfig({
  ...process.env,
  DATABASE_URL: process.env.DATABASE_URL ?? 'postgres://unused:unused@localhost:5432/unused',
  SECRET_KEY: process.env.SECRET_KEY ?? 'x'.repeat(32),
})
const database = createDatabase(config.databaseUrl, { max: 1 })
const app = await buildApp({ config, db: database.db, queue: recordingQueue() }, { logger: false })
await app.ready()
const target = path.resolve(import.meta.dirname, '../../../../documentation/api/openapi.json')
await mkdir(path.dirname(target), { recursive: true })
await writeFile(target, JSON.stringify(app.swagger(), null, 2) + '\n', 'utf8')
await app.close()
await database.close()
console.log(`OpenAPI écrit dans ${target}`)
