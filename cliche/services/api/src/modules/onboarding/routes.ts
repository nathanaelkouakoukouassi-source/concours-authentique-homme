import { z } from 'zod'
import { errorResponseSchema, onboardingStateSchema, onboardingStepKeySchema } from '@cliche/contracts'
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import type { AppDeps } from '../../context'
import { requireStudio } from '../../plugins/session'
import { computeOnboardingState, loadOnboarding, markStep, setDismissed } from './service'

const tags = ['Onboarding']
const errorResponses = { 400: errorResponseSchema, 401: errorResponseSchema, 403: errorResponseSchema, 409: errorResponseSchema }
const stepParams = z.object({ step: onboardingStepKeySchema })

export function onboardingRoutes(deps: AppDeps): FastifyPluginAsyncZod {
  const { db } = deps
  return async (app) => {
    app.get(
      '/',
      { schema: { tags, summary: 'État de l’onboarding', response: { 200: onboardingStateSchema, ...errorResponses } } },
      async (request) => {
        const auth = requireStudio(request)
        return computeOnboardingState(await loadOnboarding(db, auth.user.id))
      },
    )

    app.post(
      '/steps/:step/complete',
      {
        schema: {
          tags,
          summary: 'Valider une étape',
          description: 'Le serveur vérifie que les informations exigées par l’étape sont enregistrées.',
          params: stepParams,
          response: { 200: onboardingStateSchema, ...errorResponses },
        },
      },
      async (request) => {
        const auth = requireStudio(request)
        return markStep(db, {
          userId: auth.user.id,
          studioId: auth.membership.studio.id,
          step: request.params.step,
          mode: 'complete',
          ipHash: request.ipHash,
        })
      },
    )

    app.post(
      '/steps/:step/skip',
      {
        schema: {
          tags,
          summary: 'Passer une étape facultative',
          params: stepParams,
          response: { 200: onboardingStateSchema, ...errorResponses },
        },
      },
      async (request) => {
        const auth = requireStudio(request)
        return markStep(db, {
          userId: auth.user.id,
          studioId: auth.membership.studio.id,
          step: request.params.step,
          mode: 'skip',
          ipHash: request.ipHash,
        })
      },
    )

    app.post(
      '/dismiss',
      { schema: { tags, summary: 'Terminer plus tard', response: { 200: onboardingStateSchema, ...errorResponses } } },
      async (request) => {
        const auth = requireStudio(request)
        return setDismissed(db, { userId: auth.user.id, studioId: auth.membership.studio.id, dismissed: true, ipHash: request.ipHash })
      },
    )

    app.post(
      '/resume',
      { schema: { tags, summary: 'Reprendre l’onboarding', response: { 200: onboardingStateSchema, ...errorResponses } } },
      async (request) => {
        const auth = requireStudio(request)
        return setDismissed(db, { userId: auth.user.id, studioId: auth.membership.studio.id, dismissed: false, ipHash: request.ipHash })
      },
    )
  }
}
