import { and, eq, like, or } from 'drizzle-orm'
import { SYSTEM_ROLE_TEMPLATES } from '@kliche/permissions'
import { photographerProfiles, studioMembers, studioRoles, studios, userOnboarding, type Executor } from '@kliche/database'
import { randomSuffix, slugify } from '../../lib/slug'

async function availableSlug(db: Executor, name: string): Promise<string> {
  const base = slugify(name)
  const taken = await db
    .select({ slug: studios.slug })
    .from(studios)
    .where(or(eq(studios.slug, base), like(studios.slug, `${base}-%`)))
  const set = new Set(taken.map((row) => row.slug))
  if (!set.has(base)) return base
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const candidate = `${base.slice(0, 41)}-${randomSuffix()}`
    if (!set.has(candidate)) return candidate
  }
  return `${base.slice(0, 32)}-${randomSuffix(12)}`
}

/**
 * Crée l'espace de travail d'un nouveau photographe : studio, rôles système
 * (copiés depuis les modèles), adhésion « Propriétaire », profil
 * professionnel et suivi d'onboarding. À appeler dans une transaction.
 */
export async function provisionStudioForOwner(
  tx: Executor,
  input: { userId: string; professionalName: string; country: string; city: string; contactEmail: string; contactPhone: string },
) {
  const [studio] = await tx
    .insert(studios)
    .values({
      ownerId: input.userId,
      name: input.professionalName,
      slug: await availableSlug(tx, input.professionalName),
      country: input.country,
      city: input.city,
      contactEmail: input.contactEmail,
      contactPhone: input.contactPhone,
      settings: { defaultGalleryExpiryDays: 90, defaultWatermark: true, defaultAllowDownload: false, defaultAllowComments: true },
    })
    .returning()

  const roles = await tx
    .insert(studioRoles)
    .values(
      SYSTEM_ROLE_TEMPLATES.map((template) => ({
        studioId: studio!.id,
        key: template.key,
        name: template.name,
        description: template.description,
        permissions: [...template.permissions],
        isSystem: true,
        locked: template.locked,
      })),
    )
    .returning({ id: studioRoles.id, key: studioRoles.key })
  const ownerRole = roles.find((role) => role.key === 'owner')!

  await tx.insert(studioMembers).values({
    studioId: studio!.id,
    userId: input.userId,
    roleId: ownerRole.id,
    status: 'active',
    joinedAt: new Date(),
  })
  await tx.insert(photographerProfiles).values({
    userId: input.userId,
    studioId: studio!.id,
    professionalName: input.professionalName,
  })
  await tx.insert(userOnboarding).values({ userId: input.userId }).onConflictDoNothing()
  return studio!
}

export async function studioRoleByKey(db: Executor, studioId: string, key: string) {
  const [role] = await db
    .select()
    .from(studioRoles)
    .where(and(eq(studioRoles.studioId, studioId), eq(studioRoles.key, key)))
    .limit(1)
  return role ?? null
}
