import path from 'node:path'
import type { NextConfig } from 'next'

/**
 * L'application Studio parle à l'API centralisée via le chemin /api : Next.js
 * relaie les requêtes (même origine pour le navigateur, cookie de session
 * propre à cette application, aucun CORS à ouvrir).
 */
const apiUrl = (process.env.API_INTERNAL_URL ?? 'http://localhost:4000').replace(/\/$/, '')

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
  transpilePackages: ['@cliche/ui', '@cliche/contracts', '@cliche/permissions'],
  turbopack: { root: path.resolve(import.meta.dirname, '../..') },
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiUrl}/:path*` }]
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }]
  },
}

export default config
