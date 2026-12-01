import { and, eq, isNull } from 'drizzle-orm'
import {
  ONBOARDING_STEPS,
  type OnboardingState,
  type OnboardingStepKey,
} from '@kliche/contracts'
import { events, photographerProfiles, studios, userOnboarding, type Executor } from '@kliche/database'
import { audit } from '../../lib/audit'
import { errors } from '../../lib/errors'

type OnboardingRow = typeof userOnboarding.$inferSelect

export async function loadOnboarding(db: Executor, userId: string): Promise<OnboardingRow> {
  const [row] = await db.select().from(userOnboarding).where(eq(userOnboarding.userId, userId)).limit(1)
  if (row) return row
  const [created] = await db.insert(userOnboarding).values({ userId }).onConflictDoNothing().returning()
  if (created) return created
  const [existing] = await db.select().from(userOnboarding).where(eq(userOnboarding.userId, userId)).limit(1)
  return existing!
}

export function computeOnboardingState(row: OnboardingRow): OnboardingState {
  const steps = ONBOARDING_STEPS.map((step) => {
    const status: OnboardingState['steps'][number]['status'] = !step.available
      ? 'unavailable'
      : row.completedSteps.includes(step.key)
        ? 'completed'
        : row.skippedSteps.includes(step.key)
          ? 'skipped'
          : 'pending'
    return {
      key: step.key,
      title: step.title,
      status,
      skippable: step.skippable,
      availableIn: 'availableIn' in step ? step.availableIn : null,
    }
  })
  const available = steps.filter((step) => step.status !== 'unavailable')
  const done = available.filter((step) => step.status === 'completed' || step.status === 'skipped')
  const nextStep = available.find((step) => step.status === 'pending')?.key ?? null
  return {
    steps,
    nextStep,
    completedCount: done.length,
    availableCount: available.length,
    percent: available.length === 0 ? 100 : Math.round((done.length / available.length) * 100),
    completed: nextStep === null,
    completedAt: row.completedAt?.toISOString() ?? null,
    dismissed: row.dismissedAt !== null && nextStep !== null,
  }
}

/** Vérifie côté serveur que les informations exigées par l'étape sont bien enregistrées. */
async function assertStepPrerequisites(db: Executor, step: OnboardingStepKey, ctx: { userId: string; studioId: string }) {
  if (step === 'profile' || step === 'photography_types') {
    const [profile] = await db
      .select()
      .from(photographerProfiles)
      .where(eq(photographerProfiles.userId, ctx.userId))
      .limit(1)
    if (!profile || profile.professionalName.trim().length < 2) {
      throw errors.precondition('Renseignez votre nom professionnel avant de continuer.')
    }
    if (step === 'photography_types' && profile.specialties.length === 0) {
      throw errors.precondition('Choisissez au moins un type de photographie.')
    }
  }
  if (step === 'first_event') {
    const [event] = await db
      .select({ id: events.id })
      .from(events)
      .where(and(eq(events.studioId, ctx.studioId), isNull(events.deletedAt)))
      .limit(1)
    if (!event) throw errors.precondition('Créez votre première prestation pour valider cette étape.')
  }
  if (step === 'studio') {
    const [studio] = await db.select().from(studios).where(eq(studios.id, ctx.studioId)).limit(1)
    if (!studio || !studio.name.trim() || !studio.country || !studio.city) {
      throw errors.precondition('Renseignez le nom, le pays et la ville du studio avant de continuer.')
    }
  }
}

export async function markStep(
  db: Executor,
  input: { userId: string; studioId: string; step: OnboardingStepKey; mode: 'complete' | 'skip'; ipHash: string },
): Promise<OnboardingState> {
  const definition = ONBOARDING_STEPS.find((step) => step.key === input.step)!
  if (!definition.available) {
    throw errors.precondition('Cette étape sera disponible avec un prochain module de Kliché.')
  }
  if (input.mode === 'skip' && !definition.skippable) {
    throw errors.precondition('Cette étape est nécessaire et ne peut pas être passée.')
  }
  if (input.mode === 'complete') await assertStepPrerequisites(db, input.step, input)

  const row = await loadOnboarding(db, input.userId)
  const completed = new Set(row.completedSteps)
  const skipped = new Set(row.skippedSteps)
  if (input.mode === 'complete') {
    completed.add(input.step)
    skipped.delete(input.step)
  } else if (!completed.has(input.step)) {
    skipped.add(input.step)
  }
  const draft: OnboardingRow = { ...row, completedSteps: [...completed], skippedSteps: [...skipped] }
  const state = computeOnboardingState(draft)
  const justCompleted = state.completed && !row.completedAt
  const [updated] = await db
    .update(userOnboarding)
    .set({
      completedSteps: draft.completedSteps,
      skippedSteps: draft.skippedSteps,
      ...(justCompleted ? { completedAt: new Date(), dismissedAt: null } : {}),
    })
    .where(eq(userOnboarding.userId, input.userId))
    .returning()

  await audit(db, {
    action: input.mode === 'complete' ? 'onboarding.step_completed' : 'onboarding.step_skipped',
    actorUserId: input.userId,
    studioId: input.studioId,
    entityType: 'onboarding_step',
    entityId: input.step,
    ipHash: input.ipHash,
  })
  if (justCompleted) {
    await audit(db, { action: 'onboarding.completed', actorUserId: input.userId, studioId: input.studioId, ipHash: input.ipHash })
  }
  return computeOnboardingState(updated!)
}

export async function setDismissed(
  db: Executor,
  input: { userId: string; studioId: string; dismissed: boolean; ipHash: string },
): Promise<OnboardingState> {
  await loadOnboarding(db, input.userId)
  const [updated] = await db
    .update(userOnboarding)
    .set({ dismissedAt: input.dismissed ? new Date() : null })
    .where(eq(userOnboarding.userId, input.userId))
    .returning()
  await audit(db, {
    action: input.dismissed ? 'onboarding.dismissed' : 'onboarding.resumed',
    actorUserId: input.userId,
    studioId: input.studioId,
    ipHash: input.ipHash,
  })
  return computeOnboardingState(updated!)
}
