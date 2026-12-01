/**
 * Configuration lue à l'exécution (et non figée à la compilation) : la même
 * image Docker sert n'importe quelle installation de Kliché.
 */
export function apiBaseUrl(): string {
  const explicit = process.env.API_INTERNAL_URL
  if (explicit) return explicit.replace(/\/$/, '')
  // Render et autres plateformes fournissent « hôte:port » du service privé.
  if (process.env.API_INTERNAL_HOSTPORT) return `http://${process.env.API_INTERNAL_HOSTPORT}`
  return 'http://localhost:4000'
}

/** Adresse du code source publié (obligation de la licence AGPL pour les utilisateurs en réseau). */
export function sourceCodeUrl(): string {
  return process.env.SOURCE_CODE_URL ?? 'https://github.com/nathanaelkouakoukouassi-source/kliche'
}
