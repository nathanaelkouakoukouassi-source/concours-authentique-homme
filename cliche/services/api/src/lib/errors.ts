import type { ErrorCode } from '@cliche/contracts'

/** Erreur métier : convertie par le gestionnaire global en réponse { error: { code, message } }. */
export class AppError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: ErrorCode,
    message: string,
    readonly extra: { details?: { path: string; message: string }[]; retryAfterSeconds?: number } = {},
  ) {
    super(message)
    this.name = 'AppError'
  }
}

export const errors = {
  unauthenticated: () => new AppError(401, 'UNAUTHENTICATED', 'Vous devez être connecté.'),
  forbidden: (message = 'Vous n’avez pas l’autorisation d’effectuer cette action.') =>
    new AppError(403, 'FORBIDDEN', message),
  notFound: (message = 'Ressource introuvable.') => new AppError(404, 'NOT_FOUND', message),
  rateLimited: (retryAfterSeconds: number) =>
    new AppError(429, 'RATE_LIMITED', 'Trop de tentatives. Réessayez dans quelques minutes.', { retryAfterSeconds }),
  invalidCredentials: () => new AppError(401, 'INVALID_CREDENTIALS', 'Email ou mot de passe incorrect.'),
  precondition: (message: string) => new AppError(409, 'PRECONDITION_FAILED', message),
  validation: (details: { path: string; message: string }[], message = 'Certaines informations sont invalides.') =>
    new AppError(400, 'VALIDATION_ERROR', message, { details }),
}

/** Code PostgreSQL de violation d'unicité. */
export function isUniqueViolation(error: unknown, constraint?: string): boolean {
  const candidate = (error as { cause?: unknown })?.cause ?? error
  const pgError = candidate as { code?: string; constraint?: string }
  return pgError?.code === '23505' && (constraint === undefined || pgError.constraint === constraint)
}
