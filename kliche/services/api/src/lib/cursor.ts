import { errors } from './errors'

/** Curseur de pagination opaque (keyset) : base64url d'un tableau JSON. */
export function encodeCursor(values: (string | number | null)[]): string {
  return Buffer.from(JSON.stringify(values), 'utf8').toString('base64url')
}

export function decodeCursor(cursor: string | undefined, length: number): (string | null)[] | null {
  if (!cursor) return null
  try {
    const values = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'))
    if (!Array.isArray(values) || values.length !== length) throw new Error('longueur')
    return values.map((value) => (value === null ? null : String(value)))
  } catch {
    throw errors.validation([{ path: 'cursor', message: 'Curseur invalide' }])
  }
}

/** Échappe %, _ et \ pour une recherche LIKE. */
export function likePattern(term: string): string {
  return `%${term.toLowerCase().replace(/[\\%_]/g, (match) => `\\${match}`)}%`
}
