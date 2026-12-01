import { z } from 'zod'

/**
 * Étapes de l'onboarding photographe (cahier des charges §5.3).
 * `available: false` : l'étape dépend d'un module pas encore livré ; elle
 * n'empêche pas de terminer l'onboarding et se débloquera avec ce module.
 */
export const ONBOARDING_STEPS = [
  { key: 'welcome', title: 'Bienvenue sur Cliché', skippable: false, available: true },
  { key: 'profile', title: 'Votre profil professionnel', skippable: false, available: true },
  { key: 'photography_types', title: 'Vos types de photographie', skippable: false, available: true },
  { key: 'studio', title: 'Votre studio', skippable: false, available: true },
  { key: 'logo', title: 'Votre logo', skippable: true, available: false, availableIn: 'Phase 2 — module Stockage' },
  { key: 'preferences', title: 'Vos préférences', skippable: true, available: true },
  { key: 'dashboard_tour', title: 'Votre tableau de bord', skippable: true, available: true },
  { key: 'first_event', title: 'Votre première prestation', skippable: true, available: false, availableIn: 'Phase 2 — module Prestations' },
] as const satisfies readonly {
  key: string
  title: string
  skippable: boolean
  available: boolean
  availableIn?: string
}[]

export type OnboardingStepKey = (typeof ONBOARDING_STEPS)[number]['key']
const stepKeys = ONBOARDING_STEPS.map((step) => step.key) as [OnboardingStepKey, ...OnboardingStepKey[]]
export const onboardingStepKeySchema = z.enum(stepKeys)

export const onboardingStepStateSchema = z.object({
  key: onboardingStepKeySchema,
  title: z.string(),
  status: z.enum(['pending', 'completed', 'skipped', 'unavailable']),
  skippable: z.boolean(),
  availableIn: z.string().nullable(),
})

export const onboardingStateSchema = z.object({
  steps: z.array(onboardingStepStateSchema),
  nextStep: onboardingStepKeySchema.nullable(),
  completedCount: z.number().int(),
  availableCount: z.number().int(),
  percent: z.number().int().min(0).max(100),
  completed: z.boolean(),
  completedAt: z.string().nullable(),
  dismissed: z.boolean(),
})
export type OnboardingState = z.infer<typeof onboardingStateSchema>
export type OnboardingStepState = z.infer<typeof onboardingStepStateSchema>
