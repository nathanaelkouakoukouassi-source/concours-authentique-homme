import { z } from 'zod'
import { isCountryCode } from './countries'

export const errorCodes = [
  'VALIDATION_ERROR',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
  'RATE_LIMITED',
  'INVALID_CREDENTIALS',
  'ACCOUNT_SUSPENDED',
  'EMAIL_TAKEN',
  'TOKEN_INVALID',
  'TOKEN_EXPIRED',
  'TOKEN_USED',
  'ORIGIN_REJECTED',
  'PRECONDITION_FAILED',
  'EMAIL_NOT_VERIFIED',
  'INTERNAL_ERROR',
] as const
export type ErrorCode = (typeof errorCodes)[number]

/** Format unique des erreurs renvoyées par l'API. */
export const errorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z
      .array(z.object({ path: z.string(), message: z.string() }))
      .optional(),
    retryAfterSeconds: z.number().optional(),
  }),
})
export type ErrorResponse = z.infer<typeof errorResponseSchema>

export const okResponseSchema = z.object({ ok: z.literal(true) })

const trimmed = () => z.string().trim()

export const personNameSchema = trimmed().min(1, 'Champ requis').max(80, '80 caractères maximum')

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, 'Adresse trop longue')
  .pipe(z.email('Adresse email invalide'))

export const phoneSchema = trimmed()
  .max(32, 'Numéro trop long')
  .regex(/^\+?[0-9 ().-]+$/, 'Numéro de téléphone invalide')
  .refine((value) => {
    const digits = value.replace(/\D/g, '').length
    return digits >= 6 && digits <= 15
  }, 'Numéro de téléphone invalide')

export const countryCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .refine(isCountryCode, 'Pays invalide')

export const citySchema = trimmed().min(1, 'Champ requis').max(120, '120 caractères maximum')

export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `${max} caractères maximum`)
    .transform((value) => (value === '' ? null : value))
    .nullable()
    .optional()

export const optionalUrl = z
  .string()
  .trim()
  .max(300)
  .transform((value) => (value === '' ? null : value))
  .nullable()
  .optional()
  .refine((value) => {
    if (value == null) return true
    try {
      const url = new URL(value)
      return url.protocol === 'https:' || url.protocol === 'http:'
    } catch {
      return false
    }
  }, 'Adresse web invalide (https://…)')

export const optionalEmail = z
  .string()
  .trim()
  .toLowerCase()
  .transform((value) => (value === '' ? null : value))
  .nullable()
  .optional()
  .refine((value) => value == null || z.email().safeParse(value).success, 'Adresse email invalide')

export const optionalPhone = z
  .string()
  .trim()
  .transform((value) => (value === '' ? null : value))
  .nullable()
  .optional()
  .refine((value) => value == null || phoneSchema.safeParse(value).success, 'Numéro de téléphone invalide')

export const isoDate = z.string()
export const uuidSchema = z.uuid()
