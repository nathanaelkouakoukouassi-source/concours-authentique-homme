import { z } from 'zod'

/**
 * Configuration centralisée, lue depuis les variables d'environnement et
 * validée au démarrage : un service mal configuré refuse de démarrer plutôt
 * que de fonctionner à moitié.
 */

const booleanString = z
  .enum(['true', 'false', '1', '0', 'yes', 'no'])
  .transform((value) => value === 'true' || value === '1' || value === 'yes')

const urlList = z
  .string()
  .transform((value) =>
    value
      .split(',')
      .map((item) => item.trim().replace(/\/$/, ''))
      .filter(Boolean),
  )
  .pipe(z.array(z.url()))

const baseSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  DATABASE_URL: z.url(),
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
  /** Clé secrète serveur (au moins 32 caractères) : HMAC des adresses IP, etc. */
  SECRET_KEY: z.string().min(32, 'SECRET_KEY doit contenir au moins 32 caractères'),
  APP_STUDIO_URL: z.url().default('http://localhost:3001'),
  APP_CLIENT_URL: z.url().default('http://localhost:3002'),
  APP_ADMIN_URL: z.url().default('http://localhost:3003'),
  TERMS_VERSION: z.string().min(1).default('2026-12-01'),
  PRIVACY_VERSION: z.string().min(1).default('2026-12-01'),
})

const apiSchema = baseSchema.extend({
  API_HOST: z.string().default('0.0.0.0'),
  /** Port d'écoute ; PORT (fourni par la plupart des hébergeurs) est utilisé à défaut. */
  API_PORT: z.coerce.number().int().min(1).max(65535).optional(),
  PORT: z.coerce.number().int().min(1).max(65535).optional(),
  /** Origines autorisées pour les requêtes qui modifient des données (protection CSRF). */
  TRUSTED_ORIGINS: urlList.optional(),
  /**
   * En-têtes X-Forwarded-* : « true » (tous les proxys), « false », ou le nombre
   * de proxys de confiance devant l'API (recommandé en production, ex. 1 quand
   * seule l'application Studio relaie vers l'API).
   */
  TRUST_PROXY: z
    .string()
    .default('true')
    .transform((value, context) => {
      if (/^\d+$/.test(value)) return Number(value)
      if (['true', '1', 'yes'].includes(value)) return true
      if (['false', '0', 'no'].includes(value)) return false
      context.addIssue({ code: 'custom', message: 'TRUST_PROXY doit valoir true, false ou un nombre' })
      return z.NEVER
    }),
  SESSION_COOKIE_SECURE: booleanString.optional(),
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  ENABLE_API_DOCS: booleanString.optional(),
})

const workerSchema = baseSchema.extend({
  EMAIL_TRANSPORT: z.enum(['smtp', 'file', 'memory']).optional(),
  SMTP_URL: z.string().optional(),
  EMAIL_FROM: z.string().default('Kliché <no-reply@localhost>'),
  EMAIL_FILE_DIR: z.string().default('var/mail'),
  WORKER_CONCURRENCY: z.coerce.number().int().min(1).max(50).default(4),
})

export type ApiConfig = ReturnType<typeof loadApiConfig>
export type WorkerConfig = ReturnType<typeof loadWorkerConfig>

function formatIssues(error: z.ZodError) {
  return error.issues.map((issue) => `  - ${issue.path.join('.') || '(racine)'} : ${issue.message}`).join('\n')
}

function parse<T extends z.ZodType>(schema: T, env: Record<string, string | undefined>, service: string): z.output<T> {
  const result = schema.safeParse(env)
  if (!result.success) {
    throw new Error(`Configuration invalide pour ${service} :\n${formatIssues(result.error)}`)
  }
  return result.data
}

export function loadApiConfig(env: Record<string, string | undefined> = process.env) {
  const raw = parse(apiSchema, env, 'l’API')
  const isProduction = raw.NODE_ENV === 'production'
  const cookieSecure = raw.SESSION_COOKIE_SECURE ?? isProduction
  if (isProduction && !cookieSecure) {
    throw new Error('Configuration invalide : SESSION_COOKIE_SECURE doit être activé en production.')
  }
  const trustedOrigins = raw.TRUSTED_ORIGINS ?? [raw.APP_STUDIO_URL, raw.APP_CLIENT_URL, raw.APP_ADMIN_URL]
  return {
    env: raw.NODE_ENV,
    isProduction,
    logLevel: raw.LOG_LEVEL,
    databaseUrl: raw.DATABASE_URL,
    databasePoolMax: raw.DATABASE_POOL_MAX,
    secretKey: raw.SECRET_KEY,
    host: raw.API_HOST,
    port: raw.API_PORT ?? raw.PORT ?? 4000,
    trustProxy: raw.TRUST_PROXY,
    trustedOrigins: trustedOrigins.map((origin) => new URL(origin).origin),
    apps: {
      studio: raw.APP_STUDIO_URL.replace(/\/$/, ''),
      client: raw.APP_CLIENT_URL.replace(/\/$/, ''),
      admin: raw.APP_ADMIN_URL.replace(/\/$/, ''),
    },
    session: {
      // Le préfixe __Host- impose Secure + Path=/ et interdit Domain : cookie lié à une seule origine.
      cookieName: cookieSecure ? '__Host-kliche_session' : 'kliche_session',
      secure: cookieSecure,
      ttlDays: raw.SESSION_TTL_DAYS,
    },
    legal: { termsVersion: raw.TERMS_VERSION, privacyVersion: raw.PRIVACY_VERSION },
    apiDocs: raw.ENABLE_API_DOCS ?? !isProduction,
  }
}

export function loadWorkerConfig(env: Record<string, string | undefined> = process.env) {
  const raw = parse(workerSchema, env, 'le worker')
  const isProduction = raw.NODE_ENV === 'production'
  const transport = raw.EMAIL_TRANSPORT ?? (raw.NODE_ENV === 'test' ? 'memory' : raw.SMTP_URL ? 'smtp' : 'file')
  if (isProduction && transport !== 'smtp') {
    throw new Error('Configuration invalide : en production, EMAIL_TRANSPORT doit valoir « smtp » (avec SMTP_URL).')
  }
  if (transport === 'smtp' && !raw.SMTP_URL) {
    throw new Error('Configuration invalide : SMTP_URL est requis avec EMAIL_TRANSPORT=smtp.')
  }
  return {
    env: raw.NODE_ENV,
    isProduction,
    logLevel: raw.LOG_LEVEL,
    databaseUrl: raw.DATABASE_URL,
    databasePoolMax: raw.DATABASE_POOL_MAX,
    secretKey: raw.SECRET_KEY,
    apps: {
      studio: raw.APP_STUDIO_URL.replace(/\/$/, ''),
      client: raw.APP_CLIENT_URL.replace(/\/$/, ''),
      admin: raw.APP_ADMIN_URL.replace(/\/$/, ''),
    },
    email: {
      transport,
      smtpUrl: raw.SMTP_URL,
      from: raw.EMAIL_FROM,
      fileDir: raw.EMAIL_FILE_DIR,
    },
    concurrency: raw.WORKER_CONCURRENCY,
  }
}
