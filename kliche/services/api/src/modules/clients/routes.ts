import { and, asc, count, desc, eq, inArray, isNull, max, sql, type SQL } from 'drizzle-orm'
import { z } from 'zod'
import {
  clientDetailSchema,
  clientListQuerySchema,
  clientListSchema,
  clientSchema,
  createClientInputSchema,
  duplicateResponseSchema,
  errorResponseSchema,
  historySchema,
  okResponseSchema,
  updateClientInputSchema,
  type DuplicateCandidate,
} from '@kliche/contracts'
import { clients, eventClients, events, type Executor } from '@kliche/database'
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import type { AppDeps } from '../../context'
import { audit } from '../../lib/audit'
import { decodeCursor, encodeCursor, likePattern } from '../../lib/cursor'
import { errors } from '../../lib/errors'
import { requireStudio } from '../../plugins/session'
import { visibleEvents } from '../events/access'
import { loadEventSummaries } from '../events/service'
import { loadHistory } from '../../lib/history'

type ClientRow = typeof clients.$inferSelect

const tags = ['Clients']
const errorResponses = { 400: errorResponseSchema, 401: errorResponseSchema, 403: errorResponseSchema, 404: errorResponseSchema }

export function displayName(client: Pick<ClientRow, 'firstName' | 'lastName'>): string {
  return [client.firstName, client.lastName].filter(Boolean).join(' ')
}

const searchExpression = sql`lower(${clients.firstName} || ' ' || coalesce(${clients.lastName}, '') || ' ' || coalesce(${clients.email}, '') || ' ' || coalesce(${clients.phone}, ''))`
const nameSortKey = sql<string>`lower(coalesce(${clients.lastName}, ${clients.firstName}))`
const firstNameKey = sql<string>`lower(${clients.firstName})`

function searchCondition(q: string | undefined): SQL | undefined {
  if (!q) return undefined
  const digits = q.replace(/\D/g, '')
  const byText = sql`${searchExpression} like ${likePattern(q)}`
  return digits.length >= 4 ? sql`(${byText} or ${clients.phoneDigits} like ${likePattern(digits)})` : byText
}

/**
 * Doublons possibles dans le studio : même email, même numéro (8 derniers
 * chiffres) ou nom très proche (similarité trigramme). Aucune fusion n'est
 * faite : la décision revient au photographe.
 */
export async function findDuplicateCandidates(
  db: Executor,
  input: { studioId: string; firstName: string; lastName?: string | null; email?: string | null; phone?: string | null; excludeId?: string },
): Promise<DuplicateCandidate[]> {
  const fullName = `${input.firstName} ${input.lastName ?? ''}`.trim().toLowerCase()
  const digits = (input.phone ?? '').replace(/\D/g, '')
  const tail = digits.length >= 8 ? digits.slice(-8) : null
  const rows = await db.execute<{
    id: string
    first_name: string
    last_name: string | null
    email: string | null
    phone: string | null
    email_match: boolean
    phone_match: boolean
    name_match: boolean
  }>(sql`
    select id, first_name, last_name, email, phone,
      (${input.email ?? null}::text is not null and email = ${input.email ?? null}) as email_match,
      (${tail}::text is not null and right(phone_digits, 8) = ${tail}) as phone_match,
      (similarity(lower(first_name || ' ' || coalesce(last_name, '')), ${fullName}) >= 0.6) as name_match
    from ${clients}
    where studio_id = ${input.studioId}
      and deleted_at is null
      and (${input.excludeId ?? null}::uuid is null or id <> ${input.excludeId ?? null}::uuid)
      and (
        (${input.email ?? null}::text is not null and email = ${input.email ?? null})
        or (${tail}::text is not null and right(phone_digits, 8) = ${tail})
        or similarity(lower(first_name || ' ' || coalesce(last_name, '')), ${fullName}) >= 0.6
      )
    order by similarity(lower(first_name || ' ' || coalesce(last_name, '')), ${fullName}) desc
    limit 5
  `)
  return rows.rows.map((row) => ({
    id: row.id,
    displayName: displayName({ firstName: row.first_name, lastName: row.last_name }),
    email: row.email,
    phone: row.phone,
    reasons: [
      ...(row.email_match ? (['email'] as const) : []),
      ...(row.phone_match ? (['phone'] as const) : []),
      ...(row.name_match ? (['name'] as const) : []),
    ],
  }))
}

async function eventStats(db: Executor, clientIds: string[]) {
  if (clientIds.length === 0) return new Map<string, { count: number; last: string | null }>()
  const rows = await db
    .select({ clientId: eventClients.clientId, count: count(), last: max(events.eventDate) })
    .from(eventClients)
    .innerJoin(events, and(eq(events.id, eventClients.eventId), isNull(events.deletedAt)))
    .where(inArray(eventClients.clientId, clientIds))
    .groupBy(eventClients.clientId)
  return new Map(rows.map((row) => [row.clientId, { count: row.count, last: row.last }]))
}

function serialize(row: ClientRow, stats?: { count: number; last: string | null }) {
  return {
    id: row.id,
    firstName: row.firstName,
    lastName: row.lastName,
    displayName: displayName(row),
    email: row.email,
    phone: row.phone,
    city: row.city,
    address: row.address,
    country: row.country,
    notes: row.notes,
    eventCount: stats?.count ?? 0,
    lastEventDate: stats?.last ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

async function loadClient(db: Executor, studioId: string, id: string): Promise<ClientRow> {
  const [row] = await db
    .select()
    .from(clients)
    .where(and(eq(clients.id, id), eq(clients.studioId, studioId), isNull(clients.deletedAt)))
    .limit(1)
  if (!row) throw errors.notFound('Client introuvable.')
  return row
}

export function clientRoutes(deps: AppDeps): FastifyPluginAsyncZod {
  const { db } = deps
  const idParams = z.object({ clientId: z.uuid() })

  return async (app) => {
    app.get(
      '/',
      {
        schema: {
          tags,
          summary: 'Lister et rechercher les clients',
          description: 'Recherche par nom, email ou téléphone (insensible à la casse ; chiffres du téléphone quel que soit le format). Pagination par curseur.',
          querystring: clientListQuerySchema,
          response: { 200: clientListSchema, ...errorResponses },
        },
      },
      async (request) => {
        const auth = requireStudio(request, 'clients.read')
        const { q, sort, limit } = request.query
        const base = and(eq(clients.studioId, auth.membership.studio.id), isNull(clients.deletedAt), searchCondition(q))
        const cursor = decodeCursor(request.query.cursor, 3)
        let keyset: SQL | undefined
        if (cursor) {
          keyset =
            sort === 'name'
              ? sql`(${nameSortKey}, ${firstNameKey}, ${clients.id}) > (${cursor[0]}, ${cursor[1]}, ${cursor[2]}::uuid)`
              : sql`(${clients.createdAt}, ${clients.id}) < (${cursor[0]}::timestamptz, ${cursor[2]}::uuid)`
        }
        const rows = await db
          .select({ client: clients, sortKey: nameSortKey, firstKey: firstNameKey })
          .from(clients)
          .where(and(base, keyset))
          .orderBy(...(sort === 'name' ? [asc(nameSortKey), asc(firstNameKey), asc(clients.id)] : [desc(clients.createdAt), desc(clients.id)]))
          .limit(limit + 1)
        const page = rows.slice(0, limit)
        const [{ value: total } = { value: 0 }] = await db.select({ value: count() }).from(clients).where(base)
        const stats = await eventStats(db, page.map((row) => row.client.id))
        const last = page.at(-1)
        return {
          items: page.map((row) => serialize(row.client, stats.get(row.client.id))),
          total,
          nextCursor:
            rows.length > limit && last
              ? encodeCursor(sort === 'name' ? [last.sortKey, last.firstKey, last.client.id] : [last.client.createdAt.toISOString(), null, last.client.id])
              : null,
        }
      },
    )

    app.post(
      '/',
      {
        schema: {
          tags,
          summary: 'Créer un client',
          description:
            'Si des clients proches existent (email, téléphone ou nom), répond 409 DUPLICATE_SUSPECTED avec la liste. Renvoyer avec `force: true` pour créer quand même : aucune fusion automatique.',
          body: createClientInputSchema,
          response: { 201: clientSchema, 409: duplicateResponseSchema, ...errorResponses },
        },
      },
      async (request, reply) => {
        const auth = requireStudio(request, 'clients.write')
        const { force, ...input } = request.body
        if (!force) {
          const candidates = await findDuplicateCandidates(db, { studioId: auth.membership.studio.id, ...input })
          if (candidates.length > 0) {
            return reply.status(409).send({
              error: {
                code: 'DUPLICATE_SUSPECTED' as const,
                message: 'Un ou plusieurs clients semblables existent déjà. Vérifiez avant de créer un nouveau client.',
                candidates,
              },
            })
          }
        }
        const [row] = await db
          .insert(clients)
          .values({ ...input, studioId: auth.membership.studio.id, createdById: auth.user.id })
          .returning()
        await audit(db, {
          action: 'client.created',
          actorUserId: auth.user.id,
          studioId: auth.membership.studio.id,
          entityType: 'client',
          entityId: row!.id,
          metadata: { forcedDespiteDuplicates: force },
          ipHash: request.ipHash,
        })
        return reply.status(201).send(serialize(row!))
      },
    )

    app.get(
      '/:clientId',
      {
        schema: {
          tags,
          summary: 'Fiche client et prestations liées',
          params: idParams,
          response: { 200: clientDetailSchema, ...errorResponses },
        },
      },
      async (request) => {
        const auth = requireStudio(request, 'clients.read')
        const row = await loadClient(db, auth.membership.studio.id, request.params.clientId)
        const stats = await eventStats(db, [row.id])
        // Seules les prestations visibles par ce membre sont listées.
        const links = await db
          .select({ eventId: eventClients.eventId, role: eventClients.role })
          .from(eventClients)
          .innerJoin(events, eq(events.id, eventClients.eventId))
          .where(and(eq(eventClients.clientId, row.id), visibleEvents(auth)))
          .orderBy(desc(events.eventDate))
          .limit(100)
        const summaries = await loadEventSummaries(db, links.map((link) => link.eventId))
        const roles = new Map(links.map((link) => [link.eventId, link.role]))
        return {
          client: serialize(row, stats.get(row.id)),
          events: summaries.map((summary) => ({ ...summary, role: roles.get(summary.id) ?? null })),
        }
      },
    )

    app.get(
      '/:clientId/history',
      { schema: { tags, summary: 'Historique du client', params: idParams, response: { 200: historySchema, ...errorResponses } } },
      async (request) => {
        const auth = requireStudio(request, 'clients.read')
        const row = await loadClient(db, auth.membership.studio.id, request.params.clientId)
        return { items: await loadHistory(db, auth.membership.studio.id, 'client', row.id) }
      },
    )

    app.patch(
      '/:clientId',
      {
        schema: {
          tags,
          summary: 'Modifier un client',
          params: idParams,
          body: updateClientInputSchema,
          response: { 200: clientSchema, ...errorResponses },
        },
      },
      async (request) => {
        const auth = requireStudio(request, 'clients.write')
        const current = await loadClient(db, auth.membership.studio.id, request.params.clientId)
        const fields = Object.entries(request.body)
          .filter(([key, value]) => value !== undefined && (current as Record<string, unknown>)[key] !== value)
          .map(([key]) => key)
        if (fields.length === 0) return serialize(current, (await eventStats(db, [current.id])).get(current.id))
        const [row] = await db.update(clients).set(request.body).where(eq(clients.id, current.id)).returning()
        await audit(db, {
          action: 'client.updated',
          actorUserId: auth.user.id,
          studioId: auth.membership.studio.id,
          entityType: 'client',
          entityId: current.id,
          metadata: { fields },
          ipHash: request.ipHash,
        })
        return serialize(row!, (await eventStats(db, [current.id])).get(current.id))
      },
    )

    app.delete(
      '/:clientId',
      {
        schema: {
          tags,
          summary: 'Supprimer un client',
          description: 'Suppression logique : la fiche disparaît des listes, les prestations passées restent intactes.',
          params: idParams,
          response: { 200: okResponseSchema, ...errorResponses },
        },
      },
      async (request) => {
        const auth = requireStudio(request, 'clients.write')
        const current = await loadClient(db, auth.membership.studio.id, request.params.clientId)
        await db.update(clients).set({ deletedAt: new Date() }).where(eq(clients.id, current.id))
        await audit(db, {
          action: 'client.deleted',
          actorUserId: auth.user.id,
          studioId: auth.membership.studio.id,
          entityType: 'client',
          entityId: current.id,
          ipHash: request.ipHash,
        })
        return { ok: true as const }
      },
    )
  }
}
