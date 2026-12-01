/**
 * Catalogue central des permissions de Kliché.
 *
 * Les permissions sont définies dans le code (elles correspondent à des
 * contrôles réels côté API). Les rôles, eux, sont des données : chaque studio
 * possède ses rôles en base, initialisés à partir des modèles ci-dessous, et
 * peut à terme créer des rôles personnalisés en combinant ces permissions.
 *
 * Convention : `<module>.<action>`. Le suffixe `.all` donne accès à toutes les
 * ressources du studio ; sans lui, l'accès est limité aux ressources attribuées
 * au membre (prestations, galeries, sélections assignées).
 */
export const STUDIO_PERMISSIONS = {
  'studio.read': 'Consulter les informations du studio',
  'studio.update': 'Modifier les informations et réglages du studio',
  'studio.members.read': 'Consulter les membres de l’équipe',
  'studio.members.manage': 'Inviter, modifier et retirer des membres',
  'studio.roles.manage': 'Créer et modifier les rôles',
  'studio.billing.manage': 'Gérer l’abonnement et la facturation',
  'studio.audit.read': 'Consulter le journal des actions du studio',
  'dashboard.read': 'Consulter le tableau de bord',
  'clients.read': 'Consulter les clients',
  'clients.write': 'Créer et modifier les clients',
  'events.read': 'Consulter les prestations attribuées',
  'events.read.all': 'Consulter toutes les prestations',
  'events.write': 'Créer et modifier des prestations',
  'events.finance.read': 'Voir les informations financières des prestations',
  'galleries.read': 'Consulter les galeries',
  'galleries.write': 'Créer et modifier des galeries',
  'galleries.publish': 'Publier, dépublier et partager des galeries',
  'photos.read': 'Consulter les photos',
  'photos.upload': 'Importer des photos',
  'photos.delete': 'Supprimer des photos',
  'selections.read': 'Consulter les sélections clients',
  'selections.manage': 'Gérer les sélections clients',
  'retouching.read': 'Consulter le suivi des retouches',
  'retouching.manage': 'Mettre à jour les retouches et importer les versions retouchées',
  'deliveries.manage': 'Créer et publier les livraisons',
  'feedback.read': 'Consulter les avis et ressentis',
  'analytics.read': 'Consulter les statistiques',
  'storage.read': 'Consulter l’utilisation du stockage',
} as const

export type StudioPermission = keyof typeof STUDIO_PERMISSIONS

export const ALL_STUDIO_PERMISSIONS = Object.keys(STUDIO_PERMISSIONS) as StudioPermission[]

/** Jeton spécial accordant toutes les permissions (réservé au propriétaire). */
export const WILDCARD = '*' as const

export type GrantedPermission = StudioPermission | typeof WILDCARD

export function isStudioPermission(value: string): value is StudioPermission {
  return Object.prototype.hasOwnProperty.call(STUDIO_PERMISSIONS, value)
}

export type SystemRoleKey =
  | 'owner'
  | 'studio_admin'
  | 'photographer'
  | 'retoucher'
  | 'assistant'
  | 'manager'

export interface RoleTemplate {
  key: SystemRoleKey
  name: string
  description: string
  permissions: readonly GrantedPermission[]
  /** Un rôle verrouillé ne peut être ni modifié ni supprimé. */
  locked: boolean
}

/**
 * Modèles de rôles copiés dans chaque studio à sa création. Une fois copiés,
 * les rôles non verrouillés peuvent être ajustés par le studio.
 */
export const SYSTEM_ROLE_TEMPLATES: readonly RoleTemplate[] = [
  {
    key: 'owner',
    name: 'Propriétaire',
    description: 'Créateur du studio. Accès complet, non modifiable.',
    permissions: [WILDCARD],
    locked: true,
  },
  {
    key: 'studio_admin',
    name: 'Administrateur studio',
    description: 'Gestion complète du studio, sauf la facturation.',
    permissions: ALL_STUDIO_PERMISSIONS.filter((p) => p !== 'studio.billing.manage'),
    locked: false,
  },
  {
    key: 'photographer',
    name: 'Photographe',
    description: 'Prestations, galeries et photos qui lui sont attribuées.',
    permissions: [
      'studio.read',
      'dashboard.read',
      'clients.read',
      'events.read',
      'events.write',
      'galleries.read',
      'galleries.write',
      'galleries.publish',
      'photos.read',
      'photos.upload',
      'selections.read',
      'selections.manage',
      'deliveries.manage',
      'feedback.read',
    ],
    locked: false,
  },
  {
    key: 'retoucher',
    name: 'Retoucheur',
    description: 'Accès aux sélections et fichiers qui lui sont assignés.',
    permissions: [
      'studio.read',
      'dashboard.read',
      'photos.read',
      'selections.read',
      'retouching.read',
      'retouching.manage',
    ],
    locked: false,
  },
  {
    key: 'assistant',
    name: 'Assistant',
    description: 'Gestion limitée : consultation et préparation.',
    permissions: [
      'studio.read',
      'dashboard.read',
      'clients.read',
      'events.read',
      'galleries.read',
      'photos.read',
      'photos.upload',
    ],
    locked: false,
  },
  {
    key: 'manager',
    name: 'Gestionnaire',
    description: 'Clients, prestations et organisation.',
    permissions: [
      'studio.read',
      'studio.members.read',
      'dashboard.read',
      'clients.read',
      'clients.write',
      'events.read',
      'events.read.all',
      'events.write',
      'events.finance.read',
      'galleries.read',
      'analytics.read',
      'feedback.read',
    ],
    locked: false,
  },
]

export function roleTemplate(key: SystemRoleKey): RoleTemplate {
  const template = SYSTEM_ROLE_TEMPLATES.find((role) => role.key === key)
  if (!template) throw new Error(`Rôle système inconnu : ${key}`)
  return template
}

/** Vrai si l'ensemble de permissions accordées couvre la permission demandée. */
export function hasPermission(
  granted: readonly string[],
  required: StudioPermission,
): boolean {
  if (granted.includes(WILDCARD)) return true
  if (granted.includes(required)) return true
  // `x.read.all` implique `x.read` (accès global ⊇ accès aux ressources attribuées).
  if (granted.includes(`${required}.all`)) return true
  return false
}

export function hasAllPermissions(
  granted: readonly string[],
  required: readonly StudioPermission[],
): boolean {
  return required.every((permission) => hasPermission(granted, permission))
}

/** Développe le joker pour obtenir la liste explicite des permissions effectives. */
export function effectivePermissions(granted: readonly string[]): StudioPermission[] {
  if (granted.includes(WILDCARD)) return [...ALL_STUDIO_PERMISSIONS]
  return ALL_STUDIO_PERMISSIONS.filter((permission) => hasPermission(granted, permission))
}

/**
 * Rôles de la plateforme (application Administration). Distincts des rôles de
 * studio : un administrateur Kliché n'est pas membre des studios qu'il supervise.
 */
export const PLATFORM_ROLES = ['super_admin', 'admin', 'support'] as const
export type PlatformRole = (typeof PLATFORM_ROLES)[number]
