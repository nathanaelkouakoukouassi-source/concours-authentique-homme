import { and, eq } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { hashPassword } from '@kliche/auth'
import { auditLogs, studioMembers, studioRoles, users } from '@kliche/database'
import { createTestContext, extractToken, registerUser, type TestContext } from './helpers'

let ctx: TestContext

beforeAll(async () => {
  ctx = await createTestContext()
})
beforeEach(async () => {
  await ctx.reset()
})
afterAll(async () => {
  await ctx.close()
})

/**
 * Ajoute directement en base un membre au studio (le module Équipe, avec
 * invitations, arrive dans une phase ultérieure) et renvoie un client connecté.
 */
async function addMember(studioId: string, roleKey: string, status: 'active' | 'suspended' = 'active') {
  const db = ctx.database.db
  const email = `membre.${roleKey}.${Date.now()}@exemple.test`
  const password = 'mot-de-passe-membre-2026'
  const [user] = await db
    .insert(users)
    .values({ email, passwordHash: await hashPassword(password), firstName: 'Membre', lastName: roleKey })
    .returning()
  const [role] = await db
    .select()
    .from(studioRoles)
    .where(and(eq(studioRoles.studioId, studioId), eq(studioRoles.key, roleKey)))
  await db.insert(studioMembers).values({ studioId, userId: user!.id, roleId: role!.id, status, joinedAt: new Date() })
  const client = ctx.client()
  const login = await client.post('/v1/auth/login', { email, password })
  expect(login.statusCode).toBe(200)
  return { client, userId: user!.id, session: login.json() }
}

describe('profil professionnel et compte', () => {
  it('met à jour le profil et journalise les champs modifiés (sans les valeurs)', async () => {
    const { client, userId } = await registerUser(ctx)
    const response = await client.patch('/v1/me/profile', {
      bio: 'Photographe de mariage à Abidjan.',
      website: 'https://awa-photo.example',
      instagram: '@awa.photo',
      specialties: ['wedding', 'portrait'],
    })
    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({ instagram: 'awa.photo', specialties: ['wedding', 'portrait'] })

    const [log] = await ctx.database.db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.actorUserId, userId), eq(auditLogs.action, 'profile.updated')))
    expect(log!.metadata).toEqual({ fields: ['bio', 'website', 'instagram', 'specialties'] })
    expect(JSON.stringify(log!.metadata)).not.toContain('Abidjan')
  })

  it('refuse des valeurs invalides', async () => {
    const { client } = await registerUser(ctx)
    const response = await client.patch('/v1/me/profile', { website: 'javascript:alert(1)', specialties: ['inconnu'] })
    expect(response.statusCode).toBe(400)
    const paths = response.json().error.details.map((detail: { path: string }) => detail.path)
    expect(paths).toEqual(expect.arrayContaining(['website']))
  })

  it('met à jour les informations personnelles et les préférences', async () => {
    const { client } = await registerUser(ctx)
    const response = await client.patch('/v1/me', {
      city: 'Bouaké',
      preferences: { locale: 'fr', timezone: 'Europe/Paris' },
    })
    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({ city: 'Bouaké', preferences: { locale: 'fr', timezone: 'Europe/Paris' } })
    const invalid = await client.patch('/v1/me', { preferences: { timezone: 'Mars/Olympus' } })
    expect(invalid.statusCode).toBe(400)
  })

  it('ne permet pas de changer son email par ce biais', async () => {
    const { client, input } = await registerUser(ctx)
    await client.patch('/v1/me', { email: 'pirate@exemple.test', firstName: 'Awa' })
    const session = (await client.get('/v1/auth/session')).json()
    expect(session.user.email).toBe(input.email.toLowerCase())
  })
})

describe('studio et permissions', () => {
  it('le propriétaire modifie son studio', async () => {
    const { client } = await registerUser(ctx)
    const response = await client.patch('/v1/studio', {
      name: 'Atelier Lumière',
      kind: 'team',
      description: 'Studio de portrait et de mariage.',
      photographyTypes: ['wedding', 'portrait', 'wedding'],
      settings: { defaultGalleryExpiryDays: 60, defaultWatermark: true, defaultAllowDownload: false, defaultAllowComments: true },
    })
    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({
      name: 'Atelier Lumière',
      kind: 'team',
      photographyTypes: ['wedding', 'portrait'],
      settings: { defaultGalleryExpiryDays: 60 },
      hasLogo: false,
    })
  })

  it('un retoucheur peut consulter le studio mais pas le modifier', async () => {
    const owner = await registerUser(ctx)
    const retoucher = await addMember(owner.studioId, 'retoucher')
    expect(retoucher.session.studio).toMatchObject({ id: owner.studioId, role: { key: 'retoucher' } })
    expect(retoucher.session.permissions).not.toContain('studio.update')

    expect((await retoucher.client.get('/v1/studio')).statusCode).toBe(200)
    const update = await retoucher.client.patch('/v1/studio', { name: 'Tentative' })
    expect(update.statusCode).toBe(403)
    expect(update.json().error.code).toBe('FORBIDDEN')
    expect((await owner.client.get('/v1/studio')).json().name).not.toBe('Tentative')
  })

  it('un administrateur studio peut modifier le studio', async () => {
    const owner = await registerUser(ctx)
    const admin = await addMember(owner.studioId, 'studio_admin')
    expect((await admin.client.patch('/v1/studio', { city: 'Yamoussoukro' })).statusCode).toBe(200)
    expect(admin.session.permissions).not.toContain('studio.billing.manage')
  })

  it('un membre suspendu n’a plus accès au studio', async () => {
    const owner = await registerUser(ctx)
    const member = await addMember(owner.studioId, 'assistant')
    await ctx.database.db.update(studioMembers).set({ status: 'suspended' }).where(eq(studioMembers.userId, member.userId))
    const studio = await member.client.get('/v1/studio')
    expect(studio.statusCode).toBe(403)
    expect((await member.client.get('/v1/auth/session')).json().studio).toBeNull()
  })

  it('isolation : chaque photographe ne voit que son propre studio', async () => {
    const alice = await registerUser(ctx, { professionalName: 'Studio Alice' })
    const bob = await registerUser(ctx, { professionalName: 'Studio Bob' })
    await alice.client.patch('/v1/studio', { description: 'Confidentiel Alice' })

    const bobStudio = (await bob.client.get('/v1/studio')).json()
    expect(bobStudio.id).toBe(bob.studioId)
    expect(bobStudio.description).toBeNull()

    const bobDashboard = (await bob.client.get('/v1/dashboard')).json()
    expect(bobDashboard.studio.id).toBe(bob.studioId)
    expect(JSON.stringify(bobDashboard.activity)).not.toContain(alice.userId)
  })

  it('isolation : un membre ne peut pas recevoir le rôle d’un autre studio', async () => {
    const alice = await registerUser(ctx)
    const bob = await registerUser(ctx)
    const [bobOwnerRole] = await ctx.database.db
      .select()
      .from(studioRoles)
      .where(and(eq(studioRoles.studioId, bob.studioId), eq(studioRoles.key, 'owner')))
    // Contrainte en base : (role_id, studio_id) doit désigner un rôle du même studio.
    await expect(
      ctx.database.db.insert(studioMembers).values({ studioId: alice.studioId, userId: bob.userId, roleId: bobOwnerRole!.id }),
    ).rejects.toThrow()
  })
})

describe('onboarding', () => {
  it('état initial : 8 étapes, le logo reste indisponible', async () => {
    const { client } = await registerUser(ctx)
    const state = (await client.get('/v1/onboarding')).json()
    expect(state.steps).toHaveLength(8)
    expect(state.steps.filter((step: { status: string }) => step.status === 'unavailable').map((step: { key: string }) => step.key)).toEqual([
      'logo',
    ])
    expect(state).toMatchObject({ nextStep: 'welcome', completedCount: 0, availableCount: 7, percent: 0, completed: false })
  })

  it('vérifie les prérequis côté serveur', async () => {
    const { client } = await registerUser(ctx)
    const early = await client.post('/v1/onboarding/steps/photography_types/complete')
    expect(early.statusCode).toBe(409)
    expect(early.json().error.code).toBe('PRECONDITION_FAILED')
    await client.patch('/v1/me/profile', { specialties: ['wedding'] })
    expect((await client.post('/v1/onboarding/steps/photography_types/complete')).statusCode).toBe(200)
  })

  it('refuse de passer une étape obligatoire ou indisponible', async () => {
    const { client } = await registerUser(ctx)
    expect((await client.post('/v1/onboarding/steps/profile/skip')).statusCode).toBe(409)
    expect((await client.post('/v1/onboarding/steps/logo/complete')).statusCode).toBe(409)
    expect((await client.post('/v1/onboarding/steps/inexistante/complete')).statusCode).toBe(400)
  })

  it('parcours complet, interruption et reprise', async () => {
    const { client, userId } = await registerUser(ctx)
    await client.post('/v1/onboarding/steps/welcome/complete')
    await client.post('/v1/onboarding/steps/profile/complete')

    const dismissed = (await client.post('/v1/onboarding/dismiss')).json()
    expect(dismissed).toMatchObject({ dismissed: true, completed: false, nextStep: 'photography_types' })
    expect((await client.get('/v1/auth/session')).json().onboarding).toEqual({ completed: false, dismissed: true })

    const resumed = (await client.post('/v1/onboarding/resume')).json()
    expect(resumed.dismissed).toBe(false)

    await client.patch('/v1/me/profile', { specialties: ['portrait'] })
    await client.post('/v1/onboarding/steps/photography_types/complete')
    await client.post('/v1/onboarding/steps/studio/complete')
    await client.post('/v1/onboarding/steps/preferences/skip')
    await client.post('/v1/onboarding/steps/dashboard_tour/complete')
    const beforeEvent = (await client.post('/v1/onboarding/steps/first_event/complete'))
    expect(beforeEvent.statusCode).toBe(409) // aucune prestation encore
    const last = (await client.post('/v1/onboarding/steps/first_event/skip')).json()
    expect(last).toMatchObject({ completed: true, percent: 100, nextStep: null, completedCount: 7 })
    expect(last.completedAt).not.toBeNull()
    expect(last.steps.find((step: { key: string }) => step.key === 'preferences').status).toBe('skipped')

    expect((await client.get('/v1/auth/session')).json().onboarding).toEqual({ completed: true, dismissed: false })
    const completedLogs = await ctx.database.db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.actorUserId, userId), eq(auditLogs.action, 'onboarding.completed')))
    expect(completedLogs).toHaveLength(1)
  })
})

describe('tableau de bord', () => {
  it('ne renvoie que des données réelles', async () => {
    const { client, input } = await registerUser(ctx)
    const second = ctx.client()
    await second.post('/v1/auth/login', { email: input.email, password: input.password })

    const dashboard = (await client.get('/v1/dashboard')).json()
    expect(dashboard.account).toMatchObject({ firstName: 'Awa', emailVerified: false, activeSessions: 2 })
    expect(dashboard.team.activeMembers).toBe(1)
    expect(dashboard.onboarding.percent).toBe(0)
    // Seuls les modules livrés (prestations, clients) sont disponibles ; les autres ne renvoient aucun chiffre.
    expect(dashboard.modules.filter((module: { status: string }) => module.status === 'available').map((module: { key: string }) => module.key)).toEqual(['events', 'clients'])
    expect(dashboard.indicators).toEqual({
      events: { total: 0, upcoming: 0, inProgress: 0, completed: 0, thisMonth: 0 },
      clients: { total: 0, newThisMonth: 0 },
    })
    expect(dashboard.activity.map((item: { action: string }) => item.action)).toEqual(['account.created'])
    expect(dashboard.profile.missing).toContain('Adresse email vérifiée')
  })

  it('reflète les actions effectuées', async () => {
    const { client } = await registerUser(ctx)
    const before = (await client.get('/v1/dashboard')).json().profile.completeness
    await client.patch('/v1/me/profile', { bio: 'Portraits en lumière naturelle.', specialties: ['portrait'] })
    await ctx.client().post('/v1/auth/email/verify', { token: extractToken((await ctx.deliverEmails())[0]!) })

    const after = (await client.get('/v1/dashboard')).json()
    expect(after.profile.completeness).toBeGreaterThan(before)
    expect(after.account.emailVerified).toBe(true)
    expect(after.activity.map((item: { action: string }) => item.action)).toEqual([
      'auth.email_verified',
      'profile.updated',
      'account.created',
    ])
    expect(after.activity[0].actorName).toBe('Awa Koné')
  })

  it('exige la permission dashboard.read', async () => {
    const owner = await registerUser(ctx)
    const [role] = await ctx.database.db
      .insert(studioRoles)
      .values({ studioId: owner.studioId, key: 'sans_droits', name: 'Sans droits', permissions: ['studio.read'] })
      .returning()
    const email = `sans.droits.${Date.now()}@exemple.test`
    const [user] = await ctx.database.db
      .insert(users)
      .values({ email, passwordHash: await hashPassword('mot-de-passe-sans-droits'), firstName: 'Sans', lastName: 'Droits' })
      .returning()
    await ctx.database.db.insert(studioMembers).values({ studioId: owner.studioId, userId: user!.id, roleId: role!.id })
    const client = ctx.client()
    await client.post('/v1/auth/login', { email, password: 'mot-de-passe-sans-droits' })
    expect((await client.get('/v1/dashboard')).statusCode).toBe(403)
    expect((await client.get('/v1/studio')).statusCode).toBe(200)
  })
})
