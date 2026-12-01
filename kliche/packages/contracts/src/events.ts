import { z } from 'zod'
import { optionalText } from './common'
import { clientSchema } from './clients'
import { PHOTOGRAPHY_TYPES, photographyTypeSchema } from './studio'

export const EVENT_STATUSES = [
  { key: 'draft', label: 'Brouillon', group: 'upcoming' },
  { key: 'planned', label: 'Planifiée', group: 'upcoming' },
  { key: 'confirmed', label: 'Confirmée', group: 'upcoming' },
  { key: 'done', label: 'Réalisée', group: 'in_progress' },
  { key: 'processing', label: 'Traitement', group: 'in_progress' },
  { key: 'selection_pending', label: 'Sélection en attente', group: 'in_progress' },
  { key: 'retouching', label: 'Retouche', group: 'in_progress' },
  { key: 'delivery_pending', label: 'Livraison en attente', group: 'in_progress' },
  { key: 'delivered', label: 'Livrée', group: 'completed' },
  { key: 'archived', label: 'Archivée', group: 'completed' },
  { key: 'cancelled', label: 'Annulée', group: 'cancelled' },
] as const
export type EventStatus = (typeof EVENT_STATUSES)[number]['key']
export type EventStatusGroup = (typeof EVENT_STATUSES)[number]['group']
const statusKeys = EVENT_STATUSES.map((status) => status.key) as [EventStatus, ...EventStatus[]]
export const eventStatusSchema = z.enum(statusKeys)

export function statusLabel(status: string): string {
  return EVENT_STATUSES.find((item) => item.key === status)?.label ?? status
}
export function typeLabel(type: string, customType?: string | null): string {
  if (customType) return customType
  return PHOTOGRAPHY_TYPES.find((item) => item.key === type)?.label ?? type
}
export function statusesInGroup(group: EventStatusGroup): EventStatus[] {
  return EVENT_STATUSES.filter((status) => status.group === group).map((status) => status.key)
}

/** Devises proposées (ISO 4217) et nombre de décimales. */
export const CURRENCIES = [
  { code: 'XOF', label: 'Franc CFA (UEMOA)', decimals: 0 },
  { code: 'XAF', label: 'Franc CFA (CEMAC)', decimals: 0 },
  { code: 'EUR', label: 'Euro', decimals: 2 },
  { code: 'USD', label: 'Dollar américain', decimals: 2 },
  { code: 'CAD', label: 'Dollar canadien', decimals: 2 },
  { code: 'CHF', label: 'Franc suisse', decimals: 2 },
  { code: 'GBP', label: 'Livre sterling', decimals: 2 },
  { code: 'MAD', label: 'Dirham marocain', decimals: 2 },
  { code: 'GNF', label: 'Franc guinéen', decimals: 0 },
  { code: 'CDF', label: 'Franc congolais', decimals: 2 },
  { code: 'NGN', label: 'Naira', decimals: 2 },
  { code: 'GHS', label: 'Cedi', decimals: 2 },
] as const
export type CurrencyCode = (typeof CURRENCIES)[number]['code']
const currencyCodes = CURRENCIES.map((currency) => currency.code) as [CurrencyCode, ...CurrencyCode[]]
export const currencySchema = z.enum(currencyCodes)

const UEMOA = ['BJ', 'BF', 'CI', 'GW', 'ML', 'NE', 'SN', 'TG']
const CEMAC = ['CM', 'CF', 'CG', 'GA', 'GQ', 'TD']
const EURO = ['AT', 'BE', 'CY', 'DE', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PT', 'SI', 'SK', 'MC', 'RE', 'GP', 'MQ', 'GF', 'YT']
/** Devise par défaut d'un studio selon son pays. */
export function defaultCurrency(country: string | null | undefined): CurrencyCode {
  if (!country) return 'XOF'
  if (UEMOA.includes(country)) return 'XOF'
  if (CEMAC.includes(country)) return 'XAF'
  if (EURO.includes(country)) return 'EUR'
  const direct: Record<string, CurrencyCode> = { US: 'USD', CA: 'CAD', CH: 'CHF', GB: 'GBP', MA: 'MAD', GN: 'GNF', CD: 'CDF', NG: 'NGN', GH: 'GHS' }
  return direct[country] ?? 'XOF'
}
export function currencyDecimals(code: string): number {
  return CURRENCIES.find((currency) => currency.code === code)?.decimals ?? 2
}

const timeSchema = z
  .string()
  .trim()
  .transform((value) => (value === '' ? null : value))
  .nullable()
  .optional()
  .refine((value) => value == null || /^([01]\d|2[0-3]):[0-5]\d$/.test(value), 'Heure invalide (HH:MM)')

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date invalide')
  .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), 'Date invalide')

export const eventClientLinkSchema = z.object({
  clientId: z.uuid('Client invalide'),
  role: optionalText(60),
})

export const eventInputSchema = z.object({
  title: z.string().trim().min(2, 'Au moins 2 caractères').max(160, '160 caractères maximum'),
  type: photographyTypeSchema,
  customType: optionalText(60),
  description: optionalText(4000),
  eventDate: dateSchema,
  startTime: timeSchema,
  locationName: optionalText(160),
  address: optionalText(300),
  internalNotes: optionalText(8000),
  status: eventStatusSchema.default('planned'),
})
export const createEventInputSchema = eventInputSchema.extend({
  clients: z.array(eventClientLinkSchema).max(20, '20 clients maximum').default([]),
})
export type CreateEventInput = z.input<typeof createEventInputSchema>
export const updateEventInputSchema = eventInputSchema.partial()
export const replaceEventClientsInputSchema = z.object({ clients: z.array(eventClientLinkSchema).max(20) })

export const eventFinanceSchema = z.object({
  currency: z.string(),
  budgetMinor: z.number().int().nullable(),
  amountMinor: z.number().int().nullable(),
  depositMinor: z.number().int().nullable(),
  balanceMinor: z.number().int().nullable(),
  notes: z.string().nullable(),
})
export type EventFinance = z.infer<typeof eventFinanceSchema>

const money = z.number().int('Montant invalide').min(0, 'Montant invalide').max(1e13).nullable().optional()
export const eventFinanceInputSchema = z
  .object({
    currency: currencySchema,
    budgetMinor: money,
    amountMinor: money,
    depositMinor: money,
    notes: optionalText(2000),
  })
  .refine((data) => data.depositMinor == null || data.amountMinor == null || data.depositMinor <= data.amountMinor, {
    path: ['depositMinor'],
    message: 'L’acompte ne peut pas dépasser le montant facturé',
  })

export const eventClientSchema = z.object({
  id: z.string(),
  displayName: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  role: z.string().nullable(),
})

export const eventSummarySchema = z.object({
  id: z.string(),
  title: z.string(),
  type: z.string(),
  customType: z.string().nullable(),
  eventDate: z.string(),
  startTime: z.string().nullable(),
  locationName: z.string().nullable(),
  status: eventStatusSchema,
  clients: z.array(eventClientSchema),
})
export type EventSummary = z.infer<typeof eventSummarySchema>

export const eventSchema = eventSummarySchema.extend({
  description: z.string().nullable(),
  address: z.string().nullable(),
  internalNotes: z.string().nullable(),
  /** Null si l'utilisateur n'a pas la permission de voir les finances. */
  finance: eventFinanceSchema.nullable(),
  canSeeFinance: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
})
export type Event = z.infer<typeof eventSchema>

export const eventListQuerySchema = z.object({
  period: z.enum(['upcoming', 'in_progress', 'completed', 'cancelled', 'all']).default('all'),
  type: photographyTypeSchema.optional(),
  q: z.string().trim().max(120).optional(),
  clientId: z.uuid().optional(),
  cursor: z.string().max(400).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
})

export const eventListSchema = z.object({
  items: z.array(eventSummarySchema),
  nextCursor: z.string().nullable(),
  counts: z.object({ upcoming: z.number().int(), in_progress: z.number().int(), completed: z.number().int(), cancelled: z.number().int(), all: z.number().int() }),
})

export const historyItemSchema = z.object({
  id: z.string(),
  action: z.string(),
  occurredAt: z.string(),
  actorName: z.string().nullable(),
  metadata: z.record(z.string(), z.unknown()),
})
export const historySchema = z.object({ items: z.array(historyItemSchema) })

/** Fiche client : informations et prestations liées. */
export const clientDetailSchema = z.object({
  client: clientSchema,
  events: z.array(eventSummarySchema.extend({ role: z.string().nullable() })),
})
