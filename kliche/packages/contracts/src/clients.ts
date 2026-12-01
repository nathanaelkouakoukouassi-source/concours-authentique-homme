import { z } from 'zod'
import { countryCodeSchema, optionalEmail, optionalPhone, optionalText } from './common'

const optionalCountry = z
  .string()
  .trim()
  .transform((value) => (value === '' ? null : value.toUpperCase()))
  .nullable()
  .optional()
  .refine((value) => value == null || countryCodeSchema.safeParse(value).success, 'Pays invalide')

export const clientInputSchema = z.object({
  firstName: z.string().trim().min(1, 'Champ requis').max(80, '80 caractères maximum'),
  lastName: optionalText(80),
  email: optionalEmail,
  phone: optionalPhone,
  address: optionalText(240),
  city: optionalText(120),
  country: optionalCountry,
  notes: optionalText(4000),
})
export type ClientInput = z.input<typeof clientInputSchema>

/** Création : `force` confirme la création malgré des doublons possibles signalés. */
export const createClientInputSchema = clientInputSchema.extend({ force: z.boolean().default(false) })
export const updateClientInputSchema = clientInputSchema.partial()

export const clientSummarySchema = z.object({
  id: z.string(),
  firstName: z.string(),
  lastName: z.string().nullable(),
  displayName: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  city: z.string().nullable(),
  eventCount: z.number().int(),
  lastEventDate: z.string().nullable(),
  createdAt: z.string(),
})
export type ClientSummary = z.infer<typeof clientSummarySchema>

export const clientSchema = clientSummarySchema.extend({
  address: z.string().nullable(),
  country: z.string().nullable(),
  notes: z.string().nullable(),
  updatedAt: z.string(),
})
export type Client = z.infer<typeof clientSchema>

export const duplicateCandidateSchema = z.object({
  id: z.string(),
  displayName: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  reasons: z.array(z.enum(['email', 'phone', 'name'])),
})
export type DuplicateCandidate = z.infer<typeof duplicateCandidateSchema>

export const duplicateResponseSchema = z.object({
  error: z.object({
    code: z.literal('DUPLICATE_SUSPECTED'),
    message: z.string(),
    candidates: z.array(duplicateCandidateSchema),
  }),
})

export const clientListQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  sort: z.enum(['name', 'recent']).default('name'),
  cursor: z.string().max(400).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
})

export const clientListSchema = z.object({
  items: z.array(clientSummarySchema),
  nextCursor: z.string().nullable(),
  total: z.number().int(),
})
