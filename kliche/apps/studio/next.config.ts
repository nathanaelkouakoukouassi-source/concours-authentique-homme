import path from 'node:path'
import type { NextConfig } from 'next'

/**
 * L'application Studio parle à l'API centrale via /api (route
 * src/app/api/[...path]/route.ts, adresse de l'API lue à l'exécution).
 */

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  // Les liens de vérification portent un jeton : jamais transmis à un autre site.
  { key: 'Referrer-Policy', value: 'no-referrer' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
]

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  agentRules: false,
  transpilePackages: ['@kliche/ui', '@kliche/contracts', '@kliche/permissions'],
  // Image Docker minimale : serveur autonome avec ses seules dépendances.
  output: 'standalone',
  outputFileTracingRoot: path.resolve(import.meta.dirname, '../..'),
  turbopack: { root: path.resolve(import.meta.dirname, '../..') },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }]
  },
}

export default config
