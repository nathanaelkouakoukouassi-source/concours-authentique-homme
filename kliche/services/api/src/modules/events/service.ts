import { and, asc, eq, inArray, isNull } from 'drizzle-orm'
import type { EventSummary } from '@kliche/contracts'
import { clients, eventClients, eventFinances, events, type Executor } from '@kliche/database'

type EventRow = typeof events.$inferSelect
type FinanceRow = typeof eventFinances.$inferSelect

function clientName(row: { firstName: string; lastName: string | null }) {
  return [row.firstName, row.lastName].filter(Boolean).join(' ')
}

/** Clients de plusieurs prestations en une requête (ordre défini par la prestation). */
export async function loadEventClients(db: Executor, eventIds: string[]) {
  const map = new Map<string, EventSummary['clients']>()
  if (eventIds.length === 0) return map
  const rows = await db
    .select({
      eventId: eventClients.eventId,
      role: eventClients.role,
      id: clients.id,
      firstName: clients.firstName,
      lastName: clients.lastName,
      email: clients.email,
      phone: clients.phone,
    })
    .from(eventClients)
    .innerJoin(clients, and(eq(clients.id, eventClients.clientId), isNull(clients.deletedAt)))
    .where(inArray(eventClients.eventId, eventIds))
    .orderBy(asc(eventClients.position))
  for (const row of rows) {
    const list = map.get(row.eventId) ?? []
    list.push({ id: row.id, displayName: clientName(row), email: row.email, phone: row.phone, role: row.role })
    map.set(row.eventId, list)
  }
  return map
}

export function summarize(row: EventRow, eventClientsList: EventSummary['clients'] = []): EventSummary {
  return {
    id: row.id,
    title: row.title,
    type: row.type,
    customType: row.customType,
    eventDate: row.eventDate,
    startTime: row.startTime ? row.startTime.slice(0, 5) : null,
    locationName: row.locationName,
    status: row.status,
    clients: eventClientsList,
  }
}

/** Résumés de prestations dans l'ordre des identifiants fournis. */
export async function loadEventSummaries(db: Executor, ids: string[]): Promise<EventSummary[]> {
  if (ids.length === 0) return []
  const rows = await db.select().from(events).where(and(inArray(events.id, ids), isNull(events.deletedAt)))
  const linked = await loadEventClients(db, ids)
  const byId = new Map(rows.map((row) => [row.id, row]))
  return ids.flatMap((id) => {
    const row = byId.get(id)
    return row ? [summarize(row, linked.get(id))] : []
  })
}

export function serializeFinance(row: FinanceRow | undefined) {
  if (!row) return null
  return {
    currency: row.currency,
    budgetMinor: row.budgetMinor,
    amountMinor: row.amountMinor,
    depositMinor: row.depositMinor,
    balanceMinor: row.amountMinor == null ? null : row.amountMinor - (row.depositMinor ?? 0),
    notes: row.notes,
  }
}
