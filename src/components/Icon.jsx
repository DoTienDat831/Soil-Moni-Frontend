import {
  ArrowRight,
  Bell,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Droplet,
  Eye,
  EyeOff,
  FastForward,
  FlaskConical,
  Home,
  Info,
  Layers,
  LayoutGrid,
  Leaf,
  Lock,
  LogOut,
  Mail,
  Menu,
  Plug,
  Plus,
  Radio,
  RefreshCw,
  Ruler,
  Search,
  ShieldCheck,
  Signal,
  SlidersHorizontal,
  Sprout,
  Thermometer,
  TrendingUp,
  User,
  Wifi,
  X,
} from "lucide-react";

const ICONS = {
  sprout: Sprout,
  grid: LayoutGrid,
  home: Home,
  chart: TrendingUp,
  radio: Radio,
  settings: SlidersHorizontal,
  bell: Bell,
  logout: LogOut,
  user: User,
  mail: Mail,
  lock: Lock,
  eye: Eye,
  eyeOff: EyeOff,
  droplet: Droplet,
  flask: FlaskConical,
  thermometer: Thermometer,
  check: Check,
  checkCircle: CheckCircle2,
  shield: ShieldCheck,
  wifi: Wifi,
  plug: Plug,
  clock: Clock,
  refresh: RefreshCw,
  ruler: Ruler,
  leaf: Leaf,
  arrow: ArrowRight,
  chevron: ChevronRight,
  signal: Signal,
  info: Info,
  x: X,
  menu: Menu,
  plus: Plus,
  search: Search,
  fastForward: FastForward,
  layers: Layers,
};

export default function Icon({ name, size = 18, strokeWidth = 1.75, className = "" }) {
  const Component = ICONS[name] || Info;
  return (
    <Component
      size={size}
      strokeWidth={strokeWidth}
      className={className}
      aria-hidden="true"
    />
  );
}
