import { z } from 'zod'
import {
  citySchema,
  countryCodeSchema,
  optionalEmail,
  optionalPhone,
  optionalText,
  optionalUrl,
} from './common'

/** Catégories de photographie proposées (personnalisables plus tard par studio). */
export const PHOTOGRAPHY_TYPES = [
  { key: 'wedding', label: 'Mariage' },
  { key: 'baptism', label: 'Baptême' },
  { key: 'birthday', label: 'Anniversaire' },
  { key: 'portrait', label: 'Portrait' },
  { key: 'individual', label: 'Shooting individuel' },
  { key: 'family', label: 'Shooting familial' },
  { key: 'graduation', label: 'Graduation' },
  { key: 'corporate', label: 'Corporate' },
  { key: 'conference', label: 'Conférence' },
  { key: 'concert', label: 'Concert' },
  { key: 'sport', label: 'Sport' },
  { key: 'product', label: 'Produit' },
  { key: 'real_estate', label: 'Immobilier' },
  { key: 'fashion', label: 'Mode' },
  { key: 'travel', label: 'Voyage' },
  { key: 'other', label: 'Autre' },
] as const
export type PhotographyType = (typeof PHOTOGRAPHY_TYPES)[number]['key']
const photographyTypeKeys = PHOTOGRAPHY_TYPES.map((type) => type.key) as [PhotographyType, ...PhotographyType[]]
export const photographyTypeSchema = z.enum(photographyTypeKeys)

export const photographerProfileSchema = z.object({
  id: z.string(),
  professionalName: z.string(),
  bio: z.string().nullable(),
  website: z.string().nullable(),
  publicEmail: z.string().nullable(),
  publicPhone: z.string().nullable(),
  instagram: z.string().nullable(),
  specialties: z.array(z.string()),
  updatedAt: z.string(),
})
export type PhotographerProfile = z.infer<typeof photographerProfileSchema>

export const updatePhotographerProfileInputSchema = z
  .object({
    professionalName: z.string().trim().min(2, 'Au moins 2 caractères').max(120, '120 caractères maximum'),
    bio: optionalText(1500),
    website: optionalUrl,
    publicEmail: optionalEmail,
    publicPhone: optionalPhone,
    instagram: z
      .string()
      .trim()
      .max(60)
      .transform((value) => (value === '' ? null : value.replace(/^@/, '')))
      .nullable()
      .optional()
      .refine((value) => value == null || /^[A-Za-z0-9._]{1,30}$/.test(value), 'Identifiant Instagram invalide'),
    specialties: z.array(photographyTypeSchema).max(PHOTOGRAPHY_TYPES.length).transform((list) => [...new Set(list)]),
  })
  .partial()
export type UpdatePhotographerProfileInput = z.input<typeof updatePhotographerProfileInputSchema>

export const studioSettingsSchema = z.object({
  defaultGalleryExpiryDays: z.number().int().min(1).max(3650).nullable().default(90),
  defaultWatermark: z.boolean().default(true),
  defaultAllowDownload: z.boolean().default(false),
  defaultAllowComments: z.boolean().default(true),
})
export type StudioSettings = z.output<typeof studioSettingsSchema>

export const studioSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  kind: z.enum(['solo', 'team']),
  description: z.string().nullable(),
  photographyTypes: z.array(z.string()),
  country: z.string().nullable(),
  city: z.string().nullable(),
  website: z.string().nullable(),
  contactEmail: z.string().nullable(),
  contactPhone: z.string().nullable(),
  hasLogo: z.boolean(),
  settings: studioSettingsSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
})
export type Studio = z.infer<typeof studioSchema>

export const updateStudioInputSchema = z
  .object({
    name: z.string().trim().min(2, 'Au moins 2 caractères').max(120, '120 caractères maximum'),
    kind: z.enum(['solo', 'team']),
    description: optionalText(1500),
    photographyTypes: z.array(photographyTypeSchema).max(PHOTOGRAPHY_TYPES.length).transform((list) => [...new Set(list)]),
    country: countryCodeSchema,
    city: citySchema,
    website: optionalUrl,
    contactEmail: optionalEmail,
    contactPhone: optionalPhone,
    settings: studioSettingsSchema,
  })
  .partial()
export type UpdateStudioInput = z.input<typeof updateStudioInputSchema>
