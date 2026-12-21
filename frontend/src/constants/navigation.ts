import {
  BellRing,
  LayoutDashboard,
  MapPin,
  ShieldCheck,
  Waves,
  type LucideIcon,
} from 'lucide-react'
import type { NavTabId } from '../types/telemetry'

export interface SidebarNavItem {
  id: NavTabId
  label: string
  subtitle: string
  icon: LucideIcon
}

export const SIDEBAR_NAV_ITEMS: SidebarNavItem[] = [
  {
    id: 'overview',
    label: 'Overview',
    subtitle: 'Unified Ward 5 Yelahanka command & telemetry synthesis',
    icon: LayoutDashboard,
  },
  {
    id: 'drainage',
    label: 'Drainage Node',
    subtitle: 'DRAIN-01 storm-drain hydrograph & rate-of-rise telemetry',
    icon: Waves,
  },
  {
    id: 'borewell',
    label: 'Borewell Node',
    subtitle: 'BORE-01 Community Borewell #3 magnetic reed lock monitor',
    icon: ShieldCheck,
  },
  {
    id: 'map',
    label: 'Map',
    subtitle: 'Interactive Leaflet GIS sensor topology • Yelahanka',
    icon: MapPin,
  },
  {
    id: 'alerts',
    label: 'Alerts',
    subtitle: 'Live threshold breaches & acknowledgement audit log',
    icon: BellRing,
  },
]
