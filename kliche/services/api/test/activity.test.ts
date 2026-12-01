import { and, eq } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { hashPassword } from '@kliche/auth'
import { auditLogs, eventMembers, studioMembers, studioRoles, users } from '@kliche/database'
import { createTestContext, registerUser, type TestClient, type TestContext } from './helpers'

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

/** Ajoute un membre au studio avec un rôle système et renvoie un client connecté. */
async function addMember(studioId: string, roleKey: string) {
  const db = ctx.database.db
  const email = `${roleKey}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}@exemple.test`
  const [user] = await db
    .insert(users)
    .values({ email, passwordHash: await hashPassword('mot-de-passe-membre-2026'), firstName: 'Membre', lastName: roleKey })
    .returning()
  const [role] = await db.select().from(studioRoles).where(and(eq(studioRoles.studioId, studioId), eq(studioRoles.key, roleKey)))
  await db.insert(studioMembers).values({ studioId, userId: user!.id, roleId: role!.id, joinedAt: new Date() })
  const client = ctx.client()
  expect((await client.post('/v1/auth/login', { email, password: 'mot-de-passe-membre-2026' })).statusCode).toBe(200)
  return { client, userId: user!.id }
}

async function createClient(client: TestClient, input: Record<string, unknown>) {
  const response = await client.post('/v1/clients', input)
  if (response.statusCode !== 201) throw new Error(`Création client : ${response.statusCode} ${response.body}`)
  return response.json()
}

function futureDate(days: number) {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)
}

describe('clients', () => {
  it('crée, recherche, modifie et supprime un client', async () => {
    const { client, studioId } = await registerUser(ctx)
    const created = await createClient(client, { firstName: 'Aïcha', lastName: 'Diallo', email: ' Aicha@Exemple.TEST ', phone: '+225 07 11 22 33 44', city: 'Abidjan', country: 'ci' })
    expect(created).toMatchObject({ displayName: 'Aïcha Diallo', email: 'aicha@exemple.test', country: 'CI', eventCount: 0 })

    expect((await client.get('/v1/clients?q=diallo')).json().items).toHaveLength(1)
    expect((await client.get('/v1/clients?q=AICHA@')).json().items).toHaveLength(1)
    // Recherche par chiffres du téléphone, quel que soit le format saisi.
    expect((await client.get('/v1/clients?q=0711223344')).json().items).toHaveLength(1)
    expect((await client.get('/v1/clients?q=introuvable')).json()).toMatchObject({ items: [], total: 0 })

    const updated = await client.patch(`/v1/clients/${created.id}`, { city: 'Bouaké', notes: 'Préfère être contactée par WhatsApp.' })
    expect(updated.json()).toMatchObject({ city: 'Bouaké', notes: 'Préfère être contactée par WhatsApp.' })
    const [log] = await ctx.database.db.select().from(auditLogs).where(and(eq(auditLogs.action, 'client.updated'), eq(auditLogs.studioId, studioId)))
    expect(log!.metadata).toEqual({ fields: ['city', 'notes'] })

    expect((await client.delete(`/v1/clients/${created.id}`)).statusCode).toBe(200)
    expect((await client.get(`/v1/clients/${created.id}`)).statusCode).toBe(404)
    expect((await client.get('/v1/clients')).json().total).toBe(0)
  })

  it('signale les doublons possibles sans jamais fusionner', async () => {
    const { client } = await registerUser(ctx)
    const first = await createClient(client, { firstName: 'Koffi', lastName: 'Mensah', email: 'koffi@exemple.test', phone: '+225 07 00 11 22 33' })

    const sameEmail = await client.post('/v1/clients', { firstName: 'K.', lastName: 'M.', email: 'KOFFI@exemple.test' })
    expect(sameEmail.statusCode).toBe(409)
    expect(sameEmail.json().error).toMatchObject({ code: 'DUPLICATE_SUSPECTED', candidates: [{ id: first.id, reasons: ['email'] }] })

    const samePhone = await client.post('/v1/clients', { firstName: 'Kodjo', phone: '0700112233' })
    expect(samePhone.json().error.candidates[0]).toMatchObject({ id: first.id, reasons: ['phone'] })

    const sameName = await client.post('/v1/clients', { firstName: 'koffi', lastName: 'MENSAH' })
    expect(sameName.json().error.candidates[0].reasons).toContain('name')

    // Confirmation explicite : un second client distinct est créé.
    const forced = await client.post('/v1/clients', { firstName: 'koffi', lastName: 'MENSAH', force: true })
    expect(forced.statusCode).toBe(201)
    expect((await client.get('/v1/clients')).json().total).toBe(2)

    const unrelated = await client.post('/v1/clients', { firstName: 'Fatou', lastName: 'Sow' })
    expect(unrelated.statusCode).toBe(201)
  })

  it('pagine par curseur sans doublon ni oubli, triée par nom', async () => {
    const { client } = await registerUser(ctx)
    for (let index = 0; index < 35; index += 1) {
      await createClient(client, { firstName: `Prénom${index}`, lastName: `Nom${String(index).padStart(2, '0')}`, force: true })
    }
    const page1 = (await client.get('/v1/clients?limit=30')).json()
    expect(page1.items).toHaveLength(30)
    expect(page1.total).toBe(35)
    expect(page1.nextCursor).toBeTruthy()
    const page2 = (await client.get(`/v1/clients?limit=30&cursor=${page1.nextCursor}`)).json()
    expect(page2.items).toHaveLength(5)
    expect(page2.nextCursor).toBeNull()
    const names = [...page1.items, ...page2.items].map((item: { lastName: string }) => item.lastName)
    expect(new Set(names).size).toBe(35)
    expect(names).toEqual([...names].sort())
    expect((await client.get('/v1/clients?cursor=pas-un-curseur')).statusCode).toBe(400)
  })

  it('isole les clients entre studios et applique les permissions', async () => {
    const alice = await registerUser(ctx)
    const bob = await registerUser(ctx)
    const aliceClient = await createClient(alice.client, { firstName: 'Client', lastName: 'Alice' })
    expect((await bob.client.get(`/v1/clients/${aliceClient.id}`)).statusCode).toBe(404)
    expect((await bob.client.patch(`/v1/clients/${aliceClient.id}`, { city: 'Pirate' })).statusCode).toBe(404)
    expect((await bob.client.get('/v1/clients')).json().total).toBe(0)
    // Bob ne peut pas rattacher le client d'Alice à sa prestation.
    const attempt = await bob.client.post('/v1/events', { title: 'Tentative', type: 'portrait', eventDate: futureDate(5), clients: [{ clientId: aliceClient.id }] })
    expect(attempt.statusCode).toBe(400)

    const retoucher = await addMember(alice.studioId, 'retoucher')
    expect((await retoucher.client.get('/v1/clients')).statusCode).toBe(403)
    const assistant = await addMember(alice.studioId, 'assistant')
    expect((await assistant.client.get('/v1/clients')).statusCode).toBe(200)
    expect((await assistant.client.post('/v1/clients', { firstName: 'Non' })).statusCode).toBe(403)
  })
})

describe('prestations', () => {
  it('crée une prestation avec ses clients, valide l’onboarding et alimente le tableau de bord', async () => {
    const { client } = await registerUser(ctx)
    const bride = await createClient(client, { firstName: 'Mariam', lastName: 'Touré' })
    const groom = await createClient(client, { firstName: 'Yao', lastName: 'Kouassi' })
    const response = await client.post('/v1/events', {
      title: 'Mariage Mariam & Yao',
      type: 'wedding',
      eventDate: futureDate(30),
      startTime: '14:30',
      locationName: 'Hôtel Ivoire',
      address: 'Boulevard Hassan II, Abidjan',
      internalNotes: 'Prévoir un second boîtier.',
      status: 'confirmed',
      clients: [
        { clientId: bride.id, role: 'Mariée' },
        { clientId: groom.id, role: 'Marié' },
      ],
    })
    expect(response.statusCode).toBe(201)
    const event = response.json()
    expect(event).toMatchObject({ title: 'Mariage Mariam & Yao', startTime: '14:30', status: 'confirmed', canSeeFinance: true, finance: null })
    expect(event.clients.map((item: { displayName: string; role: string }) => [item.displayName, item.role])).toEqual([
      ['Mariam Touré', 'Mariée'],
      ['Yao Kouassi', 'Marié'],
    ])

    const onboarding = (await client.get('/v1/onboarding')).json()
    expect(onboarding.steps.find((step: { key: string }) => step.key === 'first_event').status).toBe('completed')

    const clientDetail = (await client.get(`/v1/clients/${bride.id}`)).json()
    expect(clientDetail.client.eventCount).toBe(1)
    expect(clientDetail.events[0]).toMatchObject({ id: event.id, role: 'Mariée' })

    const dashboard = (await client.get('/v1/dashboard')).json()
    expect(dashboard.indicators.events).toMatchObject({ total: 1, upcoming: 1, inProgress: 0 })
    expect(dashboard.indicators.clients).toMatchObject({ total: 2, newThisMonth: 2 })
    expect(dashboard.upcomingEvents[0].id).toBe(event.id)
  })

  it('valide les champs', async () => {
    const { client } = await registerUser(ctx)
    const response = await client.post('/v1/events', { title: 'X', type: 'inconnu', eventDate: '2026-02-30x', startTime: '25:00' })
    expect(response.statusCode).toBe(400)
    const paths = response.json().error.details.map((detail: { path: string }) => detail.path)
    expect(paths).toEqual(expect.arrayContaining(['title', 'type', 'eventDate', 'startTime']))
  })

  it('liste par période avec compteurs, change de statut et garde l’historique', async () => {
    const { client } = await registerUser(ctx)
    const soon = (await client.post('/v1/events', { title: 'Portrait bientôt', type: 'portrait', eventDate: futureDate(3) })).json()
    await client.post('/v1/events', { title: 'Portrait plus tard', type: 'portrait', eventDate: futureDate(40) })
    const past = (await client.post('/v1/events', { title: 'Concert passé', type: 'concert', eventDate: '2026-06-01', status: 'retouching' })).json()
    await client.post('/v1/events', { title: 'Annulée', type: 'sport', eventDate: '2026-07-01', status: 'cancelled' })

    const upcoming = (await client.get('/v1/events?period=upcoming')).json()
    expect(upcoming.items.map((item: { title: string }) => item.title)).toEqual(['Portrait bientôt', 'Portrait plus tard'])
    expect(upcoming.counts).toEqual({ upcoming: 2, in_progress: 1, completed: 0, cancelled: 1, all: 4 })
    expect((await client.get('/v1/events?period=in_progress')).json().items[0].id).toBe(past.id)
    expect((await client.get('/v1/events?q=concert')).json().items).toHaveLength(1)
    expect((await client.get('/v1/events?type=portrait')).json().items).toHaveLength(2)

    const changed = await client.patch(`/v1/events/${soon.id}`, { status: 'done' })
    expect(changed.json().status).toBe('done')
    const history = (await client.get(`/v1/events/${soon.id}/history`)).json().items
    expect(history.map((item: { action: string }) => item.action)).toEqual(['event.status_changed', 'event.created'])
    expect(history[0].metadata).toMatchObject({ from: 'planned', to: 'done' })

    expect((await client.delete(`/v1/events/${soon.id}`)).statusCode).toBe(200)
    expect((await client.get(`/v1/events/${soon.id}`)).statusCode).toBe(404)
    expect((await client.get('/v1/events')).json().counts.all).toBe(3)
  })

  it('informations commerciales : validation, solde, et accès réservé', async () => {
    const owner = await registerUser(ctx)
    const event = (await owner.client.post('/v1/events', { title: 'Corporate', type: 'corporate', eventDate: futureDate(10) })).json()

    const invalid = await owner.client.request({ method: 'PUT', url: `/v1/events/${event.id}/finance`, payload: { currency: 'XOF', amountMinor: 100000, depositMinor: 150000 } })
    expect(invalid.statusCode).toBe(400)
    const saved = await owner.client.request({ method: 'PUT', url: `/v1/events/${event.id}/finance`, payload: { currency: 'XOF', budgetMinor: 300000, amountMinor: 250000, depositMinor: 100000 } })
    expect(saved.json()).toMatchObject({ currency: 'XOF', balanceMinor: 150000 })
    expect((await owner.client.get(`/v1/events/${event.id}`)).json().finance).toMatchObject({ amountMinor: 250000 })
    // Le journal ne contient pas les montants.
    const [log] = await ctx.database.db.select().from(auditLogs).where(eq(auditLogs.action, 'event.finance_updated'))
    expect(JSON.stringify(log!.metadata)).not.toContain('250000')

    // Un photographe attribué voit la prestation mais pas les finances.
    const photographer = await addMember(owner.studioId, 'photographer')
    await ctx.database.db.insert(eventMembers).values({ eventId: event.id, userId: photographer.userId })
    const seen = (await photographer.client.get(`/v1/events/${event.id}`)).json()
    expect(seen).toMatchObject({ id: event.id, finance: null, canSeeFinance: false })
    const denied = await photographer.client.request({ method: 'PUT', url: `/v1/events/${event.id}/finance`, payload: { currency: 'XOF', amountMinor: 1 } })
    expect(denied.statusCode).toBe(403)
  })

  it('un photographe ne voit que les prestations qui lui sont attribuées', async () => {
    const owner = await registerUser(ctx)
    const ownerEvent = (await owner.client.post('/v1/events', { title: 'Du propriétaire', type: 'wedding', eventDate: futureDate(12) })).json()
    const photographer = await addMember(owner.studioId, 'photographer')

    expect((await photographer.client.get('/v1/events')).json().counts.all).toBe(0)
    expect((await photographer.client.get(`/v1/events/${ownerEvent.id}`)).statusCode).toBe(404)
    expect((await photographer.client.patch(`/v1/events/${ownerEvent.id}`, { title: 'Modifiée' })).statusCode).toBe(404)

    const own = (await photographer.client.post('/v1/events', { title: 'Du photographe', type: 'portrait', eventDate: futureDate(8) })).json()
    expect((await photographer.client.get('/v1/events')).json().items.map((item: { id: string }) => item.id)).toEqual([own.id])

    await ctx.database.db.insert(eventMembers).values({ eventId: ownerEvent.id, userId: photographer.userId })
    expect((await photographer.client.get('/v1/events')).json().counts.all).toBe(2)
    // Le propriétaire voit tout.
    expect((await owner.client.get('/v1/events')).json().counts.all).toBe(2)
  })

  it('isole les prestations entre studios', async () => {
    const alice = await registerUser(ctx)
    const bob = await registerUser(ctx)
    const event = (await alice.client.post('/v1/events', { title: 'Privée', type: 'family', eventDate: futureDate(6) })).json()
    expect((await bob.client.get(`/v1/events/${event.id}`)).statusCode).toBe(404)
    expect((await bob.client.get(`/v1/events/${event.id}/history`)).statusCode).toBe(404)
    expect((await bob.client.delete(`/v1/events/${event.id}`)).statusCode).toBe(404)
    expect((await bob.client.get('/v1/events')).json().counts.all).toBe(0)
  })

  it('remplace les clients d’une prestation', async () => {
    const { client } = await registerUser(ctx)
    const a = await createClient(client, { firstName: 'Ama' })
    const b = await createClient(client, { firstName: 'Bintou' })
    const event = (await client.post('/v1/events', { title: 'Baptême', type: 'baptism', eventDate: futureDate(9), clients: [{ clientId: a.id }] })).json()
    const replaced = await client.request({ method: 'PUT', url: `/v1/events/${event.id}/clients`, payload: { clients: [{ clientId: b.id, role: 'Marraine' }, { clientId: a.id, role: 'Maman' }] } })
    expect(replaced.json().clients.map((item: { displayName: string }) => item.displayName)).toEqual(['Bintou', 'Ama'])
    const duplicate = await client.request({ method: 'PUT', url: `/v1/events/${event.id}/clients`, payload: { clients: [{ clientId: a.id }, { clientId: a.id }] } })
    expect(duplicate.statusCode).toBe(400)
  })
})
