import type { NextRequest } from 'next/server'
import { apiBaseUrl } from '@/lib/runtime-config'

/**
 * Relais vers l'API centrale : le navigateur ne parle qu'à l'application
 * (même origine, cookie de session propre à Studio, aucun CORS). Les en-têtes
 * utiles sont transmis tels quels — dont Origin (protection CSRF de l'API) et
 * X-Forwarded-For (adresse réelle, ajoutée par la plateforme d'hébergement).
 */
export const dynamic = 'force-dynamic'

const DROPPED = new Set([
  'connection',
  'keep-alive',
  'transfer-encoding',
  'te',
  'trailer',
  'upgrade',
  'proxy-authorization',
  'proxy-authenticate',
  'host',
  'content-length',
  'content-encoding',
  'accept-encoding',
])

async function relay(request: NextRequest, context: { params: Promise<{ path: string[] }> }): Promise<Response> {
  const { path } = await context.params
  const target = new URL(`${apiBaseUrl()}/${path.map(encodeURIComponent).join('/')}`)
  target.search = request.nextUrl.search

  const headers = new Headers()
  request.headers.forEach((value, key) => {
    if (!DROPPED.has(key)) headers.set(key, value)
  })
  headers.set('x-forwarded-proto', request.nextUrl.protocol.replace(':', ''))

  let upstream: Response
  try {
    upstream = await fetch(target, {
      method: request.method,
      headers,
      body: request.method === 'GET' || request.method === 'HEAD' ? undefined : await request.arrayBuffer(),
      redirect: 'manual',
      cache: 'no-store',
    })
  } catch {
    return Response.json(
      { error: { code: 'UPSTREAM_UNAVAILABLE', message: 'Le service Kliché est momentanément indisponible. Réessayez dans un instant.' } },
      { status: 502 },
    )
  }

  const responseHeaders = new Headers()
  upstream.headers.forEach((value, key) => {
    if (!DROPPED.has(key) && key !== 'set-cookie') responseHeaders.set(key, value)
  })
  for (const cookie of upstream.headers.getSetCookie()) responseHeaders.append('set-cookie', cookie)
  return new Response(upstream.body, { status: upstream.status, headers: responseHeaders })
}

export { relay as DELETE, relay as GET, relay as PATCH, relay as POST, relay as PUT }
