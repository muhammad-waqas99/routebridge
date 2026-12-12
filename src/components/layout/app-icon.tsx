import type { LucideIcon } from 'lucide-react'
import {
  Activity,
  AlertTriangle,
  Bell,
  Building2,
  Bus,
  Check,
  ChevronDown,
  ClipboardCheck,
  Grid2X2,
  House,
  Info,
  Link,
  List,
  LogOut,
  Menu,
  Monitor,
  Moon,
  Route,
  ShieldCheck,
  Sun,
  Ticket,
  User,
  Users,
} from 'lucide-react'

type AppIconProps = {
  name: string
  size?: number
}

const icons: Record<string, LucideIcon> = {
  activity: Activity,
  alert: AlertTriangle,
  bell: Bell,
  building: Building2,
  bus: Bus,
  check: Check,
  chevronDown: ChevronDown,
  clipboard: ClipboardCheck,
  grid: Grid2X2,
  home: House,
  info: Info,
  link: Link,
  list: List,
  logout: LogOut,
  menu: Menu,
  moon: Moon,
  route: Route,
  shield: ShieldCheck,
  sun: Sun,
  system: Monitor,
  ticket: Ticket,
  user: User,
  users: Users,
}

export function AppIcon({ name, size = 17 }: AppIconProps) {
  const Icon = icons[name] ?? Grid2X2
  return <Icon aria-hidden="true" size={size} strokeWidth={1.8} />
}
