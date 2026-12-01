/**
 * Client de l'API côté navigateur. Toutes les requêtes passent par /api
 * (relais Next.js), le cookie de session httpOnly est joint automatiquement.
 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: { path: string; message: string }[] = [],
    readonly retryAfterSeconds?: number,
    /** Corps d'erreur complet (ex. candidats d'un doublon possible). */
    readonly raw: Record<string, unknown> = {},
  ) {
    super(message)
    this.name = 'ApiError'
  }

  /** Erreurs par champ, indexées par chemin (« email », « settings.defaultWatermark »…). */
  fieldErrors(): Record<string, string> {
    return Object.fromEntries(this.details.map((detail) => [detail.path, detail.message]))
  }
}

export async function api<T>(path: string, options: { method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'; body?: unknown } = {}): Promise<T> {
  const method = options.method ?? (options.body === undefined ? 'GET' : 'POST')
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: options.body === undefined ? undefined : { 'content-type': 'application/json' },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      cache: 'no-store',
    })
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Connexion impossible. Vérifiez votre réseau et réessayez.')
  }
  const payload = await response.json().catch(() => null)
  if (!response.ok) {
    const error = payload?.error
    throw new ApiError(
      response.status,
      error?.code ?? 'INTERNAL_ERROR',
      error?.message ?? 'Une erreur inattendue est survenue.',
      error?.details ?? [],
      error?.retryAfterSeconds,
      error ?? {},
    )
  }
  return payload as T
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === 'RATE_LIMITED' && error.retryAfterSeconds) {
      const minutes = Math.ceil(error.retryAfterSeconds / 60)
      return `${error.message} (environ ${minutes} min)`
    }
    return error.message
  }
  return 'Une erreur inattendue est survenue.'
}
