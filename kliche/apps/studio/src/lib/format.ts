export function formatDateTime(iso: string, timeZone?: string): string {
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short', timeZone }).format(new Date(iso))
}

export function formatDate(iso: string, timeZone?: string): string {
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone }).format(new Date(iso))
}

const relative = new Intl.RelativeTimeFormat('fr', { numeric: 'auto' })

export function formatRelative(iso: string, now = Date.now()): string {
  const seconds = Math.round((new Date(iso).getTime() - now) / 1000)
  const abs = Math.abs(seconds)
  if (abs < 60) return 'à l’instant'
  if (abs < 3600) return relative.format(Math.round(seconds / 60), 'minute')
  if (abs < 86400) return relative.format(Math.round(seconds / 3600), 'hour')
  if (abs < 86400 * 30) return relative.format(Math.round(seconds / 86400), 'day')
  return relative.format(Math.round(seconds / (86400 * 30)), 'month')
}

/** Libellés de la chronologie (actions journalisées par l'API). */
export function activityLabel(action: string, metadata: Record<string, unknown>): string {
  switch (action) {
    case 'account.created':
      return 'Compte Kliché créé'
    case 'auth.email_verified':
      return 'Adresse email confirmée'
    case 'auth.password_changed':
      return 'Mot de passe modifié'
    case 'auth.password_reset':
      return 'Mot de passe réinitialisé'
    case 'auth.sessions_revoked':
      return `Déconnexion de ${metadata.revoked ?? 'plusieurs'} appareil(s)`
    case 'profile.updated':
      return 'Profil professionnel mis à jour'
    case 'studio.updated':
      return 'Informations du studio mises à jour'
    case 'onboarding.completed':
      return 'Configuration initiale terminée'
    case 'client.created':
      return 'Nouveau client ajouté'
    case 'event.created':
      return metadata.title ? `Prestation créée : ${metadata.title}` : 'Prestation créée'
    case 'event.status_changed':
      return metadata.title ? `${metadata.title} : statut mis à jour` : 'Statut d’une prestation mis à jour'
    default:
      return action
  }
}
