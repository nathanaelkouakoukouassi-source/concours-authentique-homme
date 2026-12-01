import { and, eq } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { hashToken } from '@kliche/auth'
import {
  auditLogs,
  authTokens,
  photographerProfiles,
  sessions,
  studioMembers,
  studioRoles,
  studios,
  users,
} from '@kliche/database'
import { createTestContext, extractToken, registerUser, registration, setUserStatus, type TestContext } from './helpers'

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

describe('inscription', () => {
  it('crée le compte, le studio, les rôles, le profil et ouvre une session', async () => {
    const client = ctx.client()
    const input = registration({ email: '  Awa.Kone@Exemple.TEST ' })
    const response = await client.post('/v1/auth/register', input)
    expect(response.statusCode).toBe(201)

    const body = response.json()
    expect(body.user).toMatchObject({ email: 'awa.kone@exemple.test', firstName: 'Awa', emailVerified: false, country: 'CI' })
    expect(body.studio).toMatchObject({ name: input.professionalName, kind: 'solo', role: { key: 'owner' } })
    expect(body.permissions).toContain('studio.billing.manage')
    expect(body.onboarding).toEqual({ completed: false, dismissed: false })

    // Cookie de session httpOnly, SameSite=Lax.
    const setCookie = String(response.headers['set-cookie'])
    expect(setCookie).toMatch(/kliche_session=/)
    expect(setCookie).toMatch(/HttpOnly/i)
    expect(setCookie).toMatch(/SameSite=Lax/i)

    const db = ctx.database.db
    const [user] = await db.select().from(users).where(eq(users.id, body.user.id))
    expect(user!.passwordHash.startsWith('$argon2id$')).toBe(true)
    expect(user!.termsVersion).toBe(ctx.config.legal.termsVersion)
    expect(user!.privacyAcceptedAt).not.toBeNull()

    const roles = await db.select().from(studioRoles).where(eq(studioRoles.studioId, body.studio.id))
    expect(roles.map((role) => role.key).sort()).toEqual(
      ['assistant', 'manager', 'owner', 'photographer', 'retoucher', 'studio_admin'].sort(),
    )
    const [membership] = await db.select().from(studioMembers).where(eq(studioMembers.userId, body.user.id))
    expect(roles.find((role) => role.id === membership!.roleId)!.key).toBe('owner')
    const [profile] = await db.select().from(photographerProfiles).where(eq(photographerProfiles.userId, body.user.id))
    expect(profile!.professionalName).toBe(input.professionalName)
    const [studio] = await db.select().from(studios).where(eq(studios.id, body.studio.id))
    expect(studio!.slug).toMatch(/^studio-lumiere-\d+$/)

    // Email de vérification enfilé, pas envoyé dans la requête.
    expect(ctx.queue.jobs).toEqual([{ queue: 'email.send', data: { kind: 'verify_email', userId: body.user.id } }])
    const logs = await db.select().from(auditLogs).where(eq(auditLogs.actorUserId, body.user.id))
    expect(logs.map((log) => log.action)).toContain('account.created')

    // Le jeton du cookie n'est jamais stocké en clair.
    const token = client.cookies.get('kliche_session')!
    const stored = await db.select().from(sessions).where(eq(sessions.userId, body.user.id))
    expect(stored).toHaveLength(1)
    expect(stored[0]!.tokenHash).toBe(hashToken(token))
    expect(stored[0]!.tokenHash).not.toBe(token)
  })

  it('renvoie les erreurs de validation champ par champ', async () => {
    const response = await ctx.client().post('/v1/auth/register', {
      ...registration(),
      email: 'pas-un-email',
      passwordConfirmation: 'different-different',
      acceptTerms: false,
      country: 'ZZ',
    })
    expect(response.statusCode).toBe(400)
    const body = response.json()
    expect(body.error.code).toBe('VALIDATION_ERROR')
    const paths = body.error.details.map((detail: { path: string }) => detail.path)
    expect(paths).toEqual(expect.arrayContaining(['email', 'acceptTerms', 'country']))
  })

  it('refuse une adresse déjà utilisée, quelle que soit la casse', async () => {
    const { input } = await registerUser(ctx)
    const response = await ctx.client().post('/v1/auth/register', registration({ email: input.email.toUpperCase() }))
    expect(response.statusCode).toBe(409)
    expect(response.json().error.code).toBe('EMAIL_TAKEN')
  })

  it('génère des slugs de studio uniques', async () => {
    const first = await registerUser(ctx, { professionalName: 'Éclat Studio' })
    const second = await registerUser(ctx, { professionalName: 'Eclat studio' })
    const rows = await ctx.database.db.select({ slug: studios.slug }).from(studios)
    expect(new Set(rows.map((row) => row.slug)).size).toBe(2)
    expect(first.session.studio.slug).toBe('eclat-studio')
    expect(second.session.studio.slug).toMatch(/^eclat-studio-[a-z0-9]{6}$/)
  })
})

describe('connexion et sessions', () => {
  it('refuse sans session', async () => {
    const response = await ctx.client().get('/v1/auth/session')
    expect(response.statusCode).toBe(401)
    expect(response.json().error.code).toBe('UNAUTHENTICATED')
  })

  it('même erreur pour un mauvais mot de passe et un compte inexistant', async () => {
    const { input } = await registerUser(ctx)
    const wrong = await ctx.client().post('/v1/auth/login', { email: input.email, password: 'mauvais-mot-de-passe' })
    const unknown = await ctx.client().post('/v1/auth/login', { email: 'inconnu@exemple.test', password: 'mauvais-mot-de-passe' })
    expect(wrong.statusCode).toBe(401)
    expect(unknown.statusCode).toBe(401)
    expect(wrong.json()).toEqual(unknown.json())
  })

  it('ouvre une session par appareil et les liste', async () => {
    const { input, client: firstDevice } = await registerUser(ctx)
    const secondDevice = ctx.client()
    secondDevice.userAgent = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'
    const login = await secondDevice.post('/v1/auth/login', { email: input.email, password: input.password })
    expect(login.statusCode).toBe(200)
    expect(login.json().studio.role.key).toBe('owner')

    const list = await secondDevice.get('/v1/auth/sessions')
    expect(list.statusCode).toBe(200)
    const items = list.json().items as { current: boolean; device: string }[]
    expect(items).toHaveLength(2)
    expect(items.find((item) => item.current)!.device).toBe('Safari sur iPhone')
    expect(items.find((item) => !item.current)!.device).toBe('Chrome sur macOS')

    expect((await firstDevice.get('/v1/auth/session')).statusCode).toBe(200)
  })

  it('bloque l’adresse après trop d’échecs, même avec le bon mot de passe', async () => {
    const { input } = await registerUser(ctx)
    const attacker = ctx.client()
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const response = await attacker.post('/v1/auth/login', { email: input.email, password: `essai-numero-${attempt}` })
      expect(response.statusCode).toBe(401)
    }
    const blocked = await ctx.client().post('/v1/auth/login', { email: input.email, password: input.password })
    expect(blocked.statusCode).toBe(429)
    expect(blocked.json().error.code).toBe('RATE_LIMITED')
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0)
    const failures = await ctx.database.db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.action, 'auth.login_failed'))
    expect(failures).toHaveLength(8)
  })

  it('la déconnexion révoque la session', async () => {
    const { client } = await registerUser(ctx)
    expect((await client.post('/v1/auth/logout')).statusCode).toBe(200)
    expect(client.cookies.size).toBe(0)
    const stored = await ctx.database.db.select().from(sessions)
    expect(stored[0]!.revokedAt).not.toBeNull()
  })

  it('un cookie volé après déconnexion ne fonctionne plus', async () => {
    const { client } = await registerUser(ctx)
    const stolen = new Map(client.cookies)
    await client.post('/v1/auth/logout')
    const thief = ctx.client()
    for (const [name, value] of stolen) thief.cookies.set(name, value)
    expect((await thief.get('/v1/auth/session')).statusCode).toBe(401)
  })

  it('déconnecte un appareil précis, puis tous les appareils', async () => {
    const { input, client: laptop } = await registerUser(ctx)
    const phone = ctx.client()
    const tablet = ctx.client()
    await phone.post('/v1/auth/login', { email: input.email, password: input.password })
    await tablet.post('/v1/auth/login', { email: input.email, password: input.password })

    const phoneSessionId = (await phone.get('/v1/auth/session')).json().session.id
    const revokeOne = await laptop.delete(`/v1/auth/sessions/${phoneSessionId}`)
    expect(revokeOne.statusCode).toBe(200)
    expect((await phone.get('/v1/auth/session')).statusCode).toBe(401)

    const revokeOthers = await laptop.post('/v1/auth/sessions/revoke-all', { keepCurrent: true })
    expect(revokeOthers.json()).toEqual({ revoked: 1 })
    expect((await tablet.get('/v1/auth/session')).statusCode).toBe(401)
    expect((await laptop.get('/v1/auth/session')).statusCode).toBe(200)

    const revokeAll = await laptop.post('/v1/auth/sessions/revoke-all', { keepCurrent: false })
    expect(revokeAll.json()).toEqual({ revoked: 1 })
    expect((await laptop.get('/v1/auth/session')).statusCode).toBe(401)
  })

  it('ne permet pas de révoquer la session d’un autre compte', async () => {
    const alice = await registerUser(ctx)
    const bob = await registerUser(ctx)
    const bobSessionId = bob.session.session.id
    const response = await alice.client.delete(`/v1/auth/sessions/${bobSessionId}`)
    expect(response.statusCode).toBe(404)
    expect((await bob.client.get('/v1/auth/session')).statusCode).toBe(200)
  })

  it('un compte suspendu perd l’accès immédiatement', async () => {
    const { client, input, userId } = await registerUser(ctx)
    await setUserStatus(ctx, userId, 'suspended')
    expect((await client.get('/v1/auth/session')).statusCode).toBe(401)
    const login = await ctx.client().post('/v1/auth/login', { email: input.email, password: input.password })
    expect(login.statusCode).toBe(403)
    expect(login.json().error.code).toBe('ACCOUNT_SUSPENDED')
  })
})

describe('vérification de l’email', () => {
  it('vérifie l’adresse avec le lien reçu, une seule fois', async () => {
    const { client, userId } = await registerUser(ctx)
    const [email] = await ctx.deliverEmails()
    expect(email!.category).toBe('verify_email')
    expect(email!.text).toContain('http://studio.test/verifier-email#token=')
    const token = extractToken(email!)

    // Le jeton en clair n'est pas en base, seulement son empreinte.
    const stored = await ctx.database.db.select().from(authTokens).where(eq(authTokens.userId, userId))
    expect(stored.some((row) => row.tokenHash === hashToken(token))).toBe(true)
    expect(stored.some((row) => row.tokenHash === token)).toBe(false)

    // Fonctionne sans être connecté (lien ouvert sur un autre appareil).
    const verify = await ctx.client().post('/v1/auth/email/verify', { token })
    expect(verify.statusCode).toBe(200)
    expect((await client.get('/v1/auth/session')).json().user.emailVerified).toBe(true)

    const reuse = await ctx.client().post('/v1/auth/email/verify', { token })
    expect(reuse.json().error.code).toBe('TOKEN_USED')
    const invalid = await ctx.client().post('/v1/auth/email/verify', { token: 'x'.repeat(43) })
    expect(invalid.json().error.code).toBe('TOKEN_INVALID')
  })

  it('refuse un lien expiré', async () => {
    const { userId } = await registerUser(ctx)
    const token = extractToken((await ctx.deliverEmails())[0]!)
    await ctx.database.db
      .update(authTokens)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(authTokens.userId, userId))
    const response = await ctx.client().post('/v1/auth/email/verify', { token })
    expect(response.statusCode).toBe(400)
    expect(response.json().error.code).toBe('TOKEN_EXPIRED')
  })

  it('un nouvel envoi invalide le lien précédent', async () => {
    const { client } = await registerUser(ctx)
    const firstToken = extractToken((await ctx.deliverEmails())[0]!)
    const resend = await client.post('/v1/auth/email/resend')
    expect(resend.json()).toEqual({ ok: true, alreadyVerified: false })
    const secondToken = extractToken((await ctx.deliverEmails())[0]!)
    expect(secondToken).not.toBe(firstToken)
    expect((await ctx.client().post('/v1/auth/email/verify', { token: firstToken })).json().error.code).toBe('TOKEN_USED')
    expect((await ctx.client().post('/v1/auth/email/verify', { token: secondToken })).statusCode).toBe(200)
  })

  it('limite les renvois', async () => {
    const { client } = await registerUser(ctx)
    for (let attempt = 0; attempt < 3; attempt += 1) {
      expect((await client.post('/v1/auth/email/resend')).statusCode).toBe(200)
    }
    expect((await client.post('/v1/auth/email/resend')).statusCode).toBe(429)
  })
})

describe('mot de passe', () => {
  it('mot de passe oublié : réponse identique pour une adresse inconnue', async () => {
    const response = await ctx.client().post('/v1/auth/password/forgot', { email: 'inconnu@exemple.test' })
    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ ok: true })
    expect(ctx.queue.jobs).toHaveLength(0)
  })

  it('réinitialise le mot de passe et révoque toutes les sessions', async () => {
    const { client, input } = await registerUser(ctx)
    ctx.queue.clear()
    const forgot = await ctx.client().post('/v1/auth/password/forgot', { email: input.email })
    expect(forgot.json()).toEqual({ ok: true })
    const [email] = await ctx.deliverEmails()
    expect(email!.category).toBe('password_reset')
    const token = extractToken(email!)

    const reset = await ctx.client().post('/v1/auth/password/reset', {
      token,
      password: 'nouveau-mot-de-passe-2027',
      passwordConfirmation: 'nouveau-mot-de-passe-2027',
    })
    expect(reset.statusCode).toBe(200)
    expect((await client.get('/v1/auth/session')).statusCode).toBe(401)

    const oldPassword = await ctx.client().post('/v1/auth/login', { email: input.email, password: input.password })
    expect(oldPassword.statusCode).toBe(401)
    const newPassword = await ctx.client().post('/v1/auth/login', { email: input.email, password: 'nouveau-mot-de-passe-2027' })
    expect(newPassword.statusCode).toBe(200)
    // Avoir reçu le lien prouve la possession de la boîte : l'adresse est vérifiée.
    expect(newPassword.json().user.emailVerified).toBe(true)

    const notifications = await ctx.deliverEmails()
    expect(notifications.map((item) => item.category)).toEqual(['password_changed'])

    const reuse = await ctx.client().post('/v1/auth/password/reset', {
      token,
      password: 'encore-un-autre-2028',
      passwordConfirmation: 'encore-un-autre-2028',
    })
    expect(reuse.json().error.code).toBe('TOKEN_USED')
  })

  it('un jeton de vérification ne permet pas de réinitialiser le mot de passe', async () => {
    await registerUser(ctx)
    const verificationToken = extractToken((await ctx.deliverEmails())[0]!)
    const response = await ctx.client().post('/v1/auth/password/reset', {
      token: verificationToken,
      password: 'tentative-detournee',
      passwordConfirmation: 'tentative-detournee',
    })
    expect(response.json().error.code).toBe('TOKEN_INVALID')
  })

  it('modification : exige le mot de passe actuel et déconnecte les autres appareils', async () => {
    const { client, input } = await registerUser(ctx)
    const other = ctx.client()
    await other.post('/v1/auth/login', { email: input.email, password: input.password })

    const wrong = await client.post('/v1/auth/password/change', {
      currentPassword: 'pas-le-bon-mot',
      newPassword: 'nouveau-mot-de-passe-2027',
      newPasswordConfirmation: 'nouveau-mot-de-passe-2027',
    })
    expect(wrong.statusCode).toBe(400)
    expect(wrong.json().error.details[0].path).toBe('currentPassword')

    const ok = await client.post('/v1/auth/password/change', {
      currentPassword: input.password,
      newPassword: 'nouveau-mot-de-passe-2027',
      newPasswordConfirmation: 'nouveau-mot-de-passe-2027',
    })
    expect(ok.json()).toEqual({ ok: true, revokedSessions: 1 })
    expect((await client.get('/v1/auth/session')).statusCode).toBe(200)
    expect((await other.get('/v1/auth/session')).statusCode).toBe(401)
    expect(ctx.queue.jobs.at(-1)).toMatchObject({ data: { kind: 'password_changed' } })
  })
})

describe('protections transverses', () => {
  it('rejette une requête modifiante venant d’une origine inconnue', async () => {
    const client = ctx.client()
    client.origin = 'https://site-malveillant.test'
    const response = await client.post('/v1/auth/register', registration())
    expect(response.statusCode).toBe(403)
    expect(response.json().error.code).toBe('ORIGIN_REJECTED')
    expect(await ctx.database.db.select().from(users)).toHaveLength(0)
  })

  it('pose les en-têtes de sécurité et un identifiant de requête', async () => {
    const response = await ctx.client().get('/health')
    expect(response.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/)
    expect(response.headers['cache-control']).toBe('no-store')
    expect(response.headers['x-content-type-options']).toBe('nosniff')
    expect(response.headers['content-security-policy']).toContain("default-src 'none'")
  })

  it('format d’erreur uniforme pour une route inconnue', async () => {
    const response = await ctx.client().get('/v1/inexistant')
    expect(response.statusCode).toBe(404)
    expect(response.json().error.code).toBe('NOT_FOUND')
  })

  it('la base est prête', async () => {
    expect((await ctx.client().get('/ready')).json()).toEqual({ status: 'ready' })
  })

  it('les jetons et mots de passe n’apparaissent jamais dans le journal d’audit', async () => {
    const { input } = await registerUser(ctx)
    await ctx.client().post('/v1/auth/login', { email: input.email, password: 'mauvais-mot-de-passe' })
    const logs = await ctx.database.db.select().from(auditLogs)
    const serialized = JSON.stringify(logs)
    expect(serialized).not.toContain(input.password)
    expect(serialized).not.toContain('mauvais-mot-de-passe')
    expect(
      await ctx.database.db.select().from(auditLogs).where(and(eq(auditLogs.action, 'account.created'))),
    ).toHaveLength(1)
  })
})
