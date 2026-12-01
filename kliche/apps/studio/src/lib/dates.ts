/** Date seule (AAAA-MM-JJ) : formatée sans décalage de fuseau. */
export function formatEventDate(date: string, style: 'long' | 'short' = 'long'): string {
  const value = new Date(`${date}T12:00:00Z`)
  return new Intl.DateTimeFormat('fr-FR', style === 'long' ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' } : { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(value)
}

export function dateParts(date: string) {
  const value = new Date(`${date}T12:00:00Z`)
  return {
    day: new Intl.DateTimeFormat('fr-FR', { day: '2-digit', timeZone: 'UTC' }).format(value),
    month: new Intl.DateTimeFormat('fr-FR', { month: 'short', timeZone: 'UTC' }).format(value).replace('.', ''),
    weekday: new Intl.DateTimeFormat('fr-FR', { weekday: 'short', timeZone: 'UTC' }).format(value).replace('.', ''),
    year: value.getUTCFullYear(),
  }
}

/** Date du jour au format AAAA-MM-JJ dans le fuseau de l'utilisateur. */
export function todayIn(timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date())
}
