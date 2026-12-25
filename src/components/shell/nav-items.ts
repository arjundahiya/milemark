import {
  Import,
  LayoutDashboard,
  List,
  Settings,
  Trophy,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/activities", label: "Activities", icon: List },
  { href: "/import", label: "Import", icon: Import },
  { href: "/records", label: "Records", icon: Trophy },
  { href: "/settings", label: "Settings", icon: Settings },
];