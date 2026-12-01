import {
  Aperture,
  Bell,
  CalendarRange,
  ChartColumn,
  CreditCard,
  HardDrive,
  Images,
  LayoutDashboard,
  MessageSquareHeart,
  MousePointerClick,
  Send,
  Settings,
  Users,
  UsersRound,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  label: string
  icon: LucideIcon
  /** Présent si le module est livré ; sinon l'entrée est affichée comme « à venir ». */
  href?: string
  phase?: number
}

/** Menu principal de Kliché Studio (cahier des charges §4.1), dans l'ordre prévu. */
export const NAV_ITEMS: NavItem[] = [
  { label: 'Tableau de bord', icon: LayoutDashboard, href: '/' },
  { label: 'Prestations', icon: CalendarRange, href: '/prestations' },
  { label: 'Galeries', icon: Images, phase: 2 },
  { label: 'Studio Photo', icon: Aperture, phase: 2 },
  { label: 'Sélections clients', icon: MousePointerClick, phase: 3 },
  { label: 'Clients', icon: Users, href: '/clients' },
  { label: 'Livraisons', icon: Send, phase: 5 },
  { label: 'Avis et ressentis', icon: MessageSquareHeart, phase: 6 },
  { label: 'Statistiques', icon: ChartColumn, phase: 6 },
  { label: 'Stockage', icon: HardDrive, phase: 2 },
  { label: 'Notifications', icon: Bell, phase: 5 },
  { label: 'Équipe', icon: UsersRound, phase: 7 },
  { label: 'Abonnement', icon: CreditCard, phase: 8 },
  { label: 'Paramètres', icon: Settings, href: '/parametres' },
]
