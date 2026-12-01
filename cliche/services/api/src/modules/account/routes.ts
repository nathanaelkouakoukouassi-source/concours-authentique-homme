import { eq } from 'drizzle-orm'
import {
  errorResponseSchema,
  photographerProfileSchema,
  sessionUserSchema,
  studioSchema,
  studioSettingsSchema,
  updateAccountInputSchema,
  updatePhotographerProfileInputSchema,
  updateStudioInputSchema,
} from '@cliche/contracts'
import { photographerProfiles, studios, users } from '@cliche/database'
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import type { AppDeps } from '../../context'
import { audit } from '../../lib/audit'
import { errors } from '../../lib/errors'
import { requireAuth, requireStudio } from '../../plugins/session'
import { serializeUser } from '../auth/service'

const errorResponses = { 400: errorResponseSchema, 401: errorResponseSchema, 403: errorResponseSchema, 404: errorResponseSchema }

type ProfileRow = typeof photographerProfiles.$inferSelect
type StudioRow = typeof studios.$inferSelect

function serializeProfile(profile: ProfileRow) {
  return {
    id: profile.id,
    professionalName: profile.professionalName,
    bio: profile.bio,
    website: profile.website,
    publicEmail: profile.publicEmail,
    publicPhone: profile.publicPhone,
    instagram: profile.instagram,
    specialties: profile.specialties,
    updatedAt: profile.updatedAt.toISOString(),
  }
}

function serializeStudio(studio: StudioRow) {
  return {
    id: studio.id,
    name: studio.name,
    slug: studio.slug,
    kind: studio.kind,
    description: studio.description,
    photographyTypes: studio.photographyTypes,
    country: studio.country,
    city: studio.city,
    website: studio.website,
    contactEmail: studio.contactEmail,
    contactPhone: studio.contactPhone,
    hasLogo: studio.logoFileKey !== null,
    settings: studioSettingsSchema.parse(studio.settings ?? {}),
    createdAt: studio.createdAt.toISOString(),
    updatedAt: studio.updatedAt.toISOString(),
  }
}

/** Liste des champs réellement modifiés (pour le journal, sans les valeurs). */
function changedFields<T extends Record<string, unknown>>(before: T, patch: Partial<T>): string[] {
  return Object.entries(patch)
    .filter(([key, value]) => value !== undefined && JSON.stringify(before[key]) !== JSON.stringify(value))
    .map(([key]) => key)
}

export function accountRoutes(deps: AppDeps): FastifyPluginAsyncZod {
  const { db } = deps
  return async (app) => {
    app.patch(
      '/me',
      {
        schema: {
          tags: ['Compte'],
          summary: 'Modifier ses informations personnelles et préférences',
          body: updateAccountInputSchema,
          response: { 200: sessionUserSchema, ...errorResponses },
        },
      },
      async (request) => {
        const auth = requireAuth(request)
        const patch = request.body
        const fields = changedFields(auth.user as unknown as Record<string, unknown>, patch)
        if (fields.length === 0) return serializeUser(auth.user)
        const [updated] = await db.update(users).set(patch).where(eq(users.id, auth.user.id)).returning()
        await audit(db, {
          action: 'account.updated',
          actorUserId: auth.user.id,
          studioId: auth.membership?.studio.id ?? null,
          entityType: 'user',
          entityId: auth.user.id,
          metadata: { fields },
          ipHash: request.ipHash,
        })
        return serializeUser(updated!)
      },
    )

    app.get(
      '/me/profile',
      {
        schema: {
          tags: ['Compte'],
          summary: 'Profil professionnel',
          response: { 200: photographerProfileSchema, ...errorResponses },
        },
      },
      async (request) => {
        const auth = requireAuth(request)
        const [profile] = await db
          .select()
          .from(photographerProfiles)
          .where(eq(photographerProfiles.userId, auth.user.id))
          .limit(1)
        if (!profile) throw errors.notFound('Profil professionnel introuvable.')
        return serializeProfile(profile)
      },
    )

    app.patch(
      '/me/profile',
      {
        schema: {
          tags: ['Compte'],
          summary: 'Modifier le profil professionnel',
          body: updatePhotographerProfileInputSchema,
          response: { 200: photographerProfileSchema, ...errorResponses },
        },
      },
      async (request) => {
        const auth = requireAuth(request)
        const [current] = await db
          .select()
          .from(photographerProfiles)
          .where(eq(photographerProfiles.userId, auth.user.id))
          .limit(1)
        if (!current) throw errors.notFound('Profil professionnel introuvable.')
        const fields = changedFields(current as unknown as Record<string, unknown>, request.body)
        if (fields.length === 0) return serializeProfile(current)
        const [updated] = await db
          .update(photographerProfiles)
          .set(request.body)
          .where(eq(photographerProfiles.id, current.id))
          .returning()
        await audit(db, {
          action: 'profile.updated',
          actorUserId: auth.user.id,
          studioId: current.studioId,
          entityType: 'photographer_profile',
          entityId: current.id,
          metadata: { fields },
          ipHash: request.ipHash,
        })
        return serializeProfile(updated!)
      },
    )

    app.get(
      '/studio',
      {
        schema: {
          tags: ['Studio'],
          summary: 'Studio actif',
          response: { 200: studioSchema, ...errorResponses },
        },
      },
      async (request) => {
        const auth = requireStudio(request, 'studio.read')
        const [studio] = await db.select().from(studios).where(eq(studios.id, auth.membership.studio.id)).limit(1)
        if (!studio) throw errors.notFound('Studio introuvable.')
        return serializeStudio(studio)
      },
    )

    app.patch(
      '/studio',
      {
        schema: {
          tags: ['Studio'],
          summary: 'Modifier le studio actif',
          description: 'Permission requise : `studio.update`.',
          body: updateStudioInputSchema,
          response: { 200: studioSchema, ...errorResponses },
        },
      },
      async (request) => {
        const auth = requireStudio(request, 'studio.update')
        const [current] = await db.select().from(studios).where(eq(studios.id, auth.membership.studio.id)).limit(1)
        if (!current) throw errors.notFound('Studio introuvable.')
        const fields = changedFields(current as unknown as Record<string, unknown>, request.body)
        if (fields.length === 0) return serializeStudio(current)
        const [updated] = await db.update(studios).set(request.body).where(eq(studios.id, current.id)).returning()
        await audit(db, {
          action: 'studio.updated',
          actorUserId: auth.user.id,
          studioId: current.id,
          entityType: 'studio',
          entityId: current.id,
          metadata: { fields },
          ipHash: request.ipHash,
        })
        return serializeStudio(updated!)
      },
    )
  }
}
