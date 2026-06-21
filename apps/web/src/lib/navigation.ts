import {
  LayoutDashboard,
  Briefcase,
  KanbanSquare,
  Building2,
  FileText,
  Users,
  CalendarClock,
  SlidersHorizontal,
  Sparkles,
  Settings,
  UserRound,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Optional grouping for the sidebar. */
  group: "Overview" | "Pipeline" | "Growth" | "Account";
  description: string;
}

/** Single source of truth for primary navigation (sidebar + command palette). */
export const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, group: "Overview", description: "KPIs, pipeline, alerts" },
  { label: "Jobs", href: "/jobs", icon: Briefcase, group: "Pipeline", description: "Add & match jobs" },
  { label: "Applications", href: "/applications", icon: KanbanSquare, group: "Pipeline", description: "Kanban pipeline" },
  { label: "Companies", href: "/companies", icon: Building2, group: "Pipeline", description: "Per-company hubs" },
  { label: "Documents", href: "/documents", icon: FileText, group: "Pipeline", description: "Tailored CVs & letters" },
  { label: "Outreach", href: "/outreach", icon: Users, group: "Growth", description: "LinkedIn contacts" },
  { label: "Interviews", href: "/interviews", icon: CalendarClock, group: "Growth", description: "Schedule & reminders" },
  { label: "Insights", href: "/insights", icon: Sparkles, group: "Growth", description: "What's working" },
  { label: "Profile", href: "/profile", icon: UserRound, group: "Account", description: "Your career graph" },
  { label: "Preferences", href: "/preferences", icon: SlidersHorizontal, group: "Account", description: "Targeting & toggles" },
  { label: "Settings", href: "/settings", icon: Settings, group: "Account", description: "Accounts & AI keys" },
];

export const NAV_GROUPS = ["Overview", "Pipeline", "Growth", "Account"] as const;
