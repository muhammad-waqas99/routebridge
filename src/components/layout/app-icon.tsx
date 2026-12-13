import type { LucideIcon } from 'lucide-react'
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bell,
  Building2,
  Bus,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Eye,
  EyeOff,
  Grid2X2,
  House,
  Info,
  Link,
  List,
  Lock,
  LogOut,
  Mail,
  Menu,
  Monitor,
  Moon,
  Route,
  ScrollText,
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
  arrowLeft: ArrowLeft,
  arrowRight: ArrowRight,
  bell: Bell,
  building: Building2,
  bus: Bus,
  check: Check,
  checkCircle: CheckCircle2,
  chevronDown: ChevronDown,
  clipboard: ClipboardCheck,
  eye: Eye,
  eyeOff: EyeOff,
  grid: Grid2X2,
  home: House,
  info: Info,
  link: Link,
  list: List,
  lock: Lock,
  log: ScrollText,
  logout: LogOut,
  mail: Mail,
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
