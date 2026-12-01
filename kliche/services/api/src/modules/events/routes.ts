import { and, asc, count, desc, eq, inArray, isNull, sql, type SQL } from 'drizzle-orm'
import { z } from 'zod'
import {
  EVENT_STATUSES,
  createEventInputSchema,
  errorResponseSchema,
  eventFinanceInputSchema,
  eventFinanceSchema,
  eventListQuerySchema,
  eventListSchema,
  eventSchema,
  historySchema,
  okResponseSchema,
  replaceEventClientsInputSchema,
  statusesInGroup,
  updateEventInputSchema,
  type EventStatusGroup,
} from '@kliche/contracts'
import { clients, eventClients, eventFinances, eventMembers, events, type Executor } from '@kliche/database'
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import type { AppDeps } from '../../context'
import { audit } from '../../lib/audit'
import { decodeCursor, encodeCursor, likePattern } from '../../lib/cursor'
import { errors } from '../../lib/errors'
import { loadHistory } from '../../lib/history'
import { requireStudio, type AuthContext, type Membership } from '../../plugins/session'
import { loadOnboarding, markStep } from '../onboarding/service'
import { canSeeFinance, visibleEvents } from './access'
import { loadEventClients, serializeFinance, summarize } from './service'

type StudioAuth = AuthContext & { membership: Membership }
const tags = ['Prestations']
const errorResponses = { 400: errorResponseSchema, 401: errorResponseSchema, 403: errorResponseSchema, 404: errorResponseSchema }
const idParams = z.object({ eventId: z.uuid() })

const GROUPS: EventStatusGroup[] = ['upcoming', 'in_progress', 'completed', 'cancelled']

async function loadVisibleEvent(db: Executor, auth: StudioAuth, id: string) {
  const [row] = await db
    .select()
    .from(events)
    .where(and(eq(events.id, id), visibleEvents(auth)))
    .limit(1)
  if (!row) throw errors.notFound('Prestation introuvable.')
  return row
}

/** Vérifie que tous les clients existent dans le studio (et ne sont pas supprimés). */
async function assertClients(db: Executor, studioId: string, ids: string[]) {
  const unique = [...new Set(ids)]
  if (unique.length !== ids.length) {
    throw errors.validation([{ path: 'clients', message: 'Un même client ne peut figurer qu’une fois' }])
  }
  if (unique.length === 0) return
  const found = await db
    .select({ id: clients.id })
    .from(clients)
    .where(and(inArray(clients.id, unique), eq(clients.studioId, studioId), isNull(clients.deletedAt)))
  if (found.length !== unique.length) throw errors.validation([{ path: 'clients', message: 'Client introuvable dans ce studio' }])
}

async function writeClientLinks(db: Executor, studioId: string, eventId: string, links: { clientId: string; role?: string | null }[]) {
  await db.delete(eventClients).where(eq(eventClients.eventId, eventId))
  if (links.length === 0) return
  await db.insert(eventClients).values(
    links.map((link, position) => ({ eventId, clientId: link.clientId, studioId, role: link.role ?? null, position })),
  )
}

async function detail(db: Executor, auth: StudioAuth, row: typeof events.$inferSelect) {
  const linked = await loadEventClients(db, [row.id])
  const showFinance = canSeeFinance(auth)
  const [finance] = showFinance ? await db.select().from(eventFinances).where(eq(eventFinances.eventId, row.id)).limit(1) : []
  return {
    ...summarize(row, linked.get(row.id)),
    description: row.description,
    address: row.address,
    internalNotes: row.internalNotes,
    finance: showFinance ? serializeFinance(finance) : null,
    canSeeFinance: showFinance,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

export function eventRoutes(deps: AppDeps): FastifyPluginAsyncZod {
  const { db } = deps
  return async (app) => {
    app.get(
      '/',
      {
        schema: {
          tags,
          summary: 'Lister les prestations',
          description:
            'Filtres par période (statuts), type, client et recherche. « À venir » est trié de la plus proche à la plus lointaine, les autres de la plus récente à la plus ancienne. Sans `events.read.all`, seules les prestations attribuées sont visibles.',
          querystring: eventListQuerySchema,
          response: { 200: eventListSchema, ...errorResponses },
        },
      },
      async (request) => {
        const auth = requireStudio(request, 'events.read')
        const { period, type, q, clientId, limit } = request.query
        const filters: (SQL | undefined)[] = [
          visibleEvents(auth),
          type ? eq(events.type, type) : undefined,
          q ? sql`lower(${events.title}) like ${likePattern(q)}` : undefined,
          clientId
            ? sql`exists (select 1 from ${eventClients} where ${eventClients.eventId} = ${events.id} and ${eventClients.clientId} = ${clientId})`
            : undefined,
        ]
        const base = and(...filters)!
        const inPeriod = period === 'all' ? base : and(base, inArray(events.status, statusesInGroup(period)))!
        const ascending = period === 'upcoming'
        const cursor = decodeCursor(request.query.cursor, 2)
        const keyset = cursor
          ? ascending
            ? sql`(${events.eventDate}, ${events.id}) > (${cursor[0]}::date, ${cursor[1]}::uuid)`
            : sql`(${events.eventDate}, ${events.id}) < (${cursor[0]}::date, ${cursor[1]}::uuid)`
          : undefined
        const rows = await db
          .select()
          .from(events)
          .where(and(inPeriod, keyset))
          .orderBy(...(ascending ? [asc(events.eventDate), asc(events.id)] : [desc(events.eventDate), desc(events.id)]))
          .limit(limit + 1)
        const page = rows.slice(0, limit)
        const linked = await loadEventClients(db, page.map((row) => row.id))

        const grouped = await db.select({ status: events.status, value: count() }).from(events).where(base).groupBy(events.status)
        const counts = { upcoming: 0, in_progress: 0, completed: 0, cancelled: 0, all: 0 }
        for (const row of grouped) {
          const group = EVENT_STATUSES.find((status) => status.key === row.status)!.group
          counts[group] += row.value
          counts.all += row.value
        }
        const last = page.at(-1)
        return {
          items: page.map((row) => summarize(row, linked.get(row.id))),
          nextCursor: rows.length > limit && last ? encodeCursor([last.eventDate, last.id]) : null,
          counts,
        }
      },
    )

    app.post(
      '/',
      {
        schema: {
          tags,
          summary: 'Créer une prestation',
          description: 'Le créateur est attribué à la prestation. Les clients doivent appartenir au studio.',
          body: createEventInputSchema,
          response: { 201: eventSchema, ...errorResponses },
        },
      },
      async (request, reply) => {
        const auth = requireStudio(request, 'events.write')
        const { clients: links, ...input } = request.body
        const studioId = auth.membership.studio.id
        const row = await db.transaction(async (tx) => {
          await assertClients(tx, studioId, links.map((link) => link.clientId))
          const [created] = await tx
            .insert(events)
            .values({ ...input, studioId, createdById: auth.user.id })
            .returning()
          await writeClientLinks(tx, studioId, created!.id, links)
          await tx.insert(eventMembers).values({ eventId: created!.id, userId: auth.user.id })
          await audit(tx, {
            action: 'event.created',
            actorUserId: auth.user.id,
            studioId,
            entityType: 'event',
            entityId: created!.id,
            metadata: { title: created!.title, clients: links.length },
            ipHash: request.ipHash,
          })
          return created!
        })
        // Étape « Votre première prestation » de l'onboarding.
        const onboarding = await loadOnboarding(db, auth.user.id)
        if (!onboarding.completedSteps.includes('first_event')) {
          await markStep(db, { userId: auth.user.id, studioId, step: 'first_event', mode: 'complete', ipHash: request.ipHash })
        }
        return reply.status(201).send(await detail(db, auth, row))
      },
    )

    app.get(
      '/:eventId',
      { schema: { tags, summary: 'Fiche prestation', params: idParams, response: { 200: eventSchema, ...errorResponses } } },
      async (request) => {
        const auth = requireStudio(request, 'events.read')
        return detail(db, auth, await loadVisibleEvent(db, auth, request.params.eventId))
      },
    )

    app.get(
      '/:eventId/history',
      { schema: { tags, summary: 'Historique de la prestation', params: idParams, response: { 200: historySchema, ...errorResponses } } },
      async (request) => {
        const auth = requireStudio(request, 'events.read')
        const row = await loadVisibleEvent(db, auth, request.params.eventId)
        return { items: await loadHistory(db, auth.membership.studio.id, 'event', row.id) }
      },
    )

    app.patch(
      '/:eventId',
      {
        schema: {
          tags,
          summary: 'Modifier une prestation (informations, statut)',
          params: idParams,
          body: updateEventInputSchema,
          response: { 200: eventSchema, ...errorResponses },
        },
      },
      async (request) => {
        const auth = requireStudio(request, 'events.write')
        const current = await loadVisibleEvent(db, auth, request.params.eventId)
        const patch = request.body
        const fields = Object.entries(patch)
          .filter(([key, value]) => {
            if (value === undefined) return false
            const before = (current as Record<string, unknown>)[key]
            const normalized = key === 'startTime' && typeof before === 'string' ? before.slice(0, 5) : before
            return normalized !== value
          })
          .map(([key]) => key)
        if (fields.length === 0) return detail(db, auth, current)
        const [updated] = await db.update(events).set(patch).where(eq(events.id, current.id)).returning()
        const statusChanged = fields.includes('status')
        await audit(db, {
          action: statusChanged ? 'event.status_changed' : 'event.updated',
          actorUserId: auth.user.id,
          studioId: auth.membership.studio.id,
          entityType: 'event',
          entityId: current.id,
          metadata: statusChanged ? { fields, from: current.status, to: updated!.status, title: current.title } : { fields },
          ipHash: request.ipHash,
        })
        return detail(db, auth, updated!)
      },
    )

    app.put(
      '/:eventId/clients',
      {
        schema: {
          tags,
          summary: 'Remplacer les clients de la prestation',
          params: idParams,
          body: replaceEventClientsInputSchema,
          response: { 200: eventSchema, ...errorResponses },
        },
      },
      async (request) => {
        const auth = requireStudio(request, 'events.write')
        const current = await loadVisibleEvent(db, auth, request.params.eventId)
        const studioId = auth.membership.studio.id
        await db.transaction(async (tx) => {
          await assertClients(tx, studioId, request.body.clients.map((link) => link.clientId))
          await writeClientLinks(tx, studioId, current.id, request.body.clients)
          await audit(tx, {
            action: 'event.clients_updated',
            actorUserId: auth.user.id,
            studioId,
            entityType: 'event',
            entityId: current.id,
            metadata: { clients: request.body.clients.length },
            ipHash: request.ipHash,
          })
        })
        return detail(db, auth, current)
      },
    )

    app.put(
      '/:eventId/finance',
      {
        schema: {
          tags,
          summary: 'Informations commerciales',
          description: 'Permissions requises : `events.write` et `events.finance.read`. Jamais visibles par les clients.',
          params: idParams,
          body: eventFinanceInputSchema,
          response: { 200: eventFinanceSchema, ...errorResponses },
        },
      },
      async (request) => {
        const auth = requireStudio(request, 'events.write')
        if (!canSeeFinance(auth)) throw errors.forbidden('Vous n’avez pas accès aux informations commerciales.')
        const current = await loadVisibleEvent(db, auth, request.params.eventId)
        const values = {
          currency: request.body.currency,
          budgetMinor: request.body.budgetMinor ?? null,
          amountMinor: request.body.amountMinor ?? null,
          depositMinor: request.body.depositMinor ?? null,
          notes: request.body.notes ?? null,
        }
        const [row] = await db
          .insert(eventFinances)
          .values({ eventId: current.id, ...values })
          .onConflictDoUpdate({ target: eventFinances.eventId, set: values })
          .returning()
        // Le journal indique la modification, jamais les montants.
        await audit(db, {
          action: 'event.finance_updated',
          actorUserId: auth.user.id,
          studioId: auth.membership.studio.id,
          entityType: 'event',
          entityId: current.id,
          ipHash: request.ipHash,
        })
        return serializeFinance(row)!
      },
    )

    app.delete(
      '/:eventId',
      {
        schema: {
          tags,
          summary: 'Supprimer une prestation',
          description: 'Suppression logique. Pour conserver la prestation sans l’afficher, préférer le statut « Archivée ».',
          params: idParams,
          response: { 200: okResponseSchema, ...errorResponses },
        },
      },
      async (request) => {
        const auth = requireStudio(request, 'events.write')
        const current = await loadVisibleEvent(db, auth, request.params.eventId)
        await db.update(events).set({ deletedAt: new Date() }).where(eq(events.id, current.id))
        await audit(db, {
          action: 'event.deleted',
          actorUserId: auth.user.id,
          studioId: auth.membership.studio.id,
          entityType: 'event',
          entityId: current.id,
          metadata: { title: current.title },
          ipHash: request.ipHash,
        })
        return { ok: true as const }
      },
    )
  }
}
