import { z } from 'zod'
import { citySchema, countryCodeSchema, emailSchema, personNameSchema, phoneSchema } from './common'

export const PASSWORD_MIN_LENGTH = 10
export const PASSWORD_MAX_LENGTH = 128

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Au moins ${PASSWORD_MIN_LENGTH} caractères`)
  .max(PASSWORD_MAX_LENGTH, `${PASSWORD_MAX_LENGTH} caractères maximum`)

export const registerInputSchema = z
  .object({
    firstName: personNameSchema,
    lastName: personNameSchema,
    professionalName: z.string().trim().min(2, 'Au moins 2 caractères').max(120, '120 caractères maximum'),
    email: emailSchema,
    phone: phoneSchema,
    password: passwordSchema,
    passwordConfirmation: z.string(),
    country: countryCodeSchema,
    city: citySchema,
    acceptTerms: z.literal(true, { error: 'Vous devez accepter les conditions d’utilisation' }),
    acceptPrivacy: z.literal(true, { error: 'Vous devez accepter la politique de confidentialité' }),
  })
  .refine((data) => data.password === data.passwordConfirmation, {
    path: ['passwordConfirmation'],
    message: 'Les mots de passe ne correspondent pas',
  })
  .refine((data) => data.password.toLowerCase() !== data.email.toLowerCase(), {
    path: ['password'],
    message: 'Le mot de passe ne doit pas être votre adresse email',
  })
export type RegisterInput = z.input<typeof registerInputSchema>

export const loginInputSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Champ requis').max(PASSWORD_MAX_LENGTH),
})
export type LoginInput = z.input<typeof loginInputSchema>

export const tokenInputSchema = z.object({
  token: z.string().trim().min(20, 'Lien invalide').max(200, 'Lien invalide'),
})

export const forgotPasswordInputSchema = z.object({ email: emailSchema })

/** Formulaire « nouveau mot de passe » (le jeton est ajouté à l'envoi). */
export const newPasswordFormSchema = z
  .object({ password: passwordSchema, passwordConfirmation: z.string() })
  .refine((data) => data.password === data.passwordConfirmation, {
    path: ['passwordConfirmation'],
    message: 'Les mots de passe ne correspondent pas',
  })

export const resetPasswordInputSchema = z
  .object({
    token: z.string().trim().min(20, 'Lien invalide').max(200, 'Lien invalide'),
    password: passwordSchema,
    passwordConfirmation: z.string(),
  })
  .refine((data) => data.password === data.passwordConfirmation, {
    path: ['passwordConfirmation'],
    message: 'Les mots de passe ne correspondent pas',
  })

export const changePasswordInputSchema = z
  .object({
    currentPassword: z.string().min(1, 'Champ requis').max(PASSWORD_MAX_LENGTH),
    newPassword: passwordSchema,
    newPasswordConfirmation: z.string(),
  })
  .refine((data) => data.newPassword === data.newPasswordConfirmation, {
    path: ['newPasswordConfirmation'],
    message: 'Les mots de passe ne correspondent pas',
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    path: ['newPassword'],
    message: 'Le nouveau mot de passe doit être différent de l’actuel',
  })

export const userPreferencesSchema = z.object({
  locale: z.enum(['fr', 'en']).default('fr'),
  timezone: z
    .string()
    .max(64)
    .refine((value) => {
      try {
        new Intl.DateTimeFormat('fr', { timeZone: value })
        return true
      } catch {
        return false
      }
    }, 'Fuseau horaire invalide')
    .default('Africa/Abidjan'),
})
export type UserPreferences = z.output<typeof userPreferencesSchema>

export const sessionUserSchema = z.object({
  id: z.string(),
  email: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  phone: z.string().nullable(),
  country: z.string().nullable(),
  city: z.string().nullable(),
  emailVerified: z.boolean(),
  preferences: userPreferencesSchema,
  createdAt: z.string(),
})

export const sessionStudioSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  kind: z.enum(['solo', 'team']),
  role: z.object({ key: z.string(), name: z.string() }),
})

export const sessionResponseSchema = z.object({
  user: sessionUserSchema,
  studio: sessionStudioSchema.nullable(),
  permissions: z.array(z.string()),
  session: z.object({ id: z.string(), expiresAt: z.string() }),
  onboarding: z.object({ completed: z.boolean(), dismissed: z.boolean() }),
})
export type SessionResponse = z.infer<typeof sessionResponseSchema>

export const deviceSessionSchema = z.object({
  id: z.string(),
  current: z.boolean(),
  device: z.string(),
  createdAt: z.string(),
  lastSeenAt: z.string(),
  expiresAt: z.string(),
})
export type DeviceSession = z.infer<typeof deviceSessionSchema>

export const deviceSessionListSchema = z.object({ items: z.array(deviceSessionSchema) })

export const revokeResultSchema = z.object({ revoked: z.number().int() })

export const updateAccountInputSchema = z
  .object({
    firstName: personNameSchema,
    lastName: personNameSchema,
    phone: phoneSchema,
    country: countryCodeSchema,
    city: citySchema,
    preferences: userPreferencesSchema,
  })
  .partial()
export type UpdateAccountInput = z.input<typeof updateAccountInputSchema>
