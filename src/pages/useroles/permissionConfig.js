import {
  Home,
  Users,
  Tag,
  TrendingUp,
  TrendingDown,
  BarChart2,
  GitBranch,
  FileText,
  Edit,
  Clipboard,
  Target,
  CheckSquare,
  BarChart,
  Award,
  MessageSquare,
  MessageCircle,
  Send,
  Calendar,
  Shield,
  Package,
  PlusCircle,
  Eye,
  Percent,
} from "react-feather";

// One entry per sidebar nav item — kept in sync with sidebar.jsx's
// userPermissions.* checks so the Create/Edit Role modals can toggle every
// module the sidebar exposes.
export const permissionGroups = [
  {
    title: "Core Modules",
    theme: "blue",
    permissions: [
      { key: "dashboard", label: "Dashboard", icon: Home },
      { key: "leads", label: "Leads", icon: Users },
      { key: "create_lead", label: "Create Lead", icon: PlusCircle },
      { key: "schedule_view", label: "Calendar", icon: Calendar },
      { key: "documents", label: "Document Hub", icon: FileText },
    ],
  },
  {
    title: "Deals",
    theme: "purple",
    permissions: [
      { key: "deals_all", label: "All Deals", icon: TrendingUp },
      { key: "create_deal", label: "Create Deal", icon: PlusCircle },
      { key: "deals_pipeline", label: "Pipeline View", icon: GitBranch },
      { key: "deals_view_all", label: "View All Deals (read-only)", icon: Eye },
    ],
  },
  {
    title: "Documents",
    theme: "amber",
    permissions: [
      { key: "invoices", label: "Invoices", icon: FileText },
      { key: "create_invoice", label: "Create Invoice", icon: PlusCircle },
      { key: "invoices_view_all", label: "View All Invoices", icon: Eye },
      // Sales Incentives module: see all incentives + analysis, change stages,
      // record payouts (e.g. for Finance). Sales users see their own without it.
      { key: "incentives", label: "Manage Incentives", icon: Percent },
      { key: "proposal", label: "Proposal", icon: Edit },
    ],
  },
  {
    title: "Tasks & Targets",
    theme: "teal",
    permissions: [
      { key: "task_management", label: "Task Management", icon: Clipboard },
      { key: "target_management", label: "Target Management", icon: Target },
      { key: "assigned_tasks", label: "My Tasks", icon: CheckSquare },
      { key: "my_targets", label: "My Targets", icon: Target },
    ],
  },
  {
    title: "Analysis",
    theme: "cyan",
    permissions: [
      { key: "deal_analysis", label: "Deal Analysis", icon: BarChart2 },
      { key: "won_analysis", label: "Won Analysis", icon: TrendingUp },
      { key: "loss_analysis", label: "Loss Analysis", icon: TrendingDown },
    ],
  },
  {
    title: "Analytics & Insights",
    theme: "indigo",
    permissions: [
      { key: "reports", label: "Team Analytics", icon: BarChart },
      { key: "streak_leaderboard", label: "Leaderboard", icon: Award },
    ],
  },
  {
    title: "Communication",
    theme: "pink",
    permissions: [
      { key: "email_chat", label: "Email & Chat", icon: MessageSquare },
      { key: "email_campaigns", label: "Email Campaigns", icon: Send },
      { key: "meetings", label: "Meetings", icon: Calendar },
      { key: "messages", label: "Messages", icon: MessageCircle },
    ],
  },
  {
    title: "Administration",
    theme: "rose",
    permissions: [
      { key: "users_roles", label: "Users & Roles", icon: Shield },
    ],
  },
  {
    title: "Products & Services",
    theme: "purple",
    permissions: [
      { key: "products_services", label: "Products & Services", icon: Tag },
      { key: "manage_catalog_categories", label: "Manage Categories", icon: Shield },
    ],
  },
  {
    title: "Assets",
    theme: "orange",
    permissions: [
      { key: "assets", label: "Assets Management", icon: Package },
      { key: "assets_manage_categories", label: "Manage Asset Categories", icon: Shield },
    ],
  },
];

// Default state for a brand-new role: everything unchecked, so the role sees
// exactly the modules the Admin ticks and nothing else. (Previously 9 keys —
// incl. the Deal/Won/Loss Analysis links — started pre-checked, so a role
// given only Leads + Dashboard still got deal pages.)
export const DEFAULT_PERMISSIONS = permissionGroups.reduce((acc, group) => {
  group.permissions.forEach(({ key }) => {
    acc[key] = false;
  });
  return acc;
}, {});

export const THEME_STYLES = {
  blue:   { icon: "text-blue-600",   header: "text-blue-700",   selectedBg: "bg-blue-50",   selectedBorder: "border-blue-500",   chip: "bg-blue-500",   text: "text-blue-800" },
  purple: { icon: "text-purple-600", header: "text-purple-700", selectedBg: "bg-purple-50", selectedBorder: "border-purple-500", chip: "bg-purple-500", text: "text-purple-800" },
  amber:  { icon: "text-amber-600",  header: "text-amber-700",  selectedBg: "bg-amber-50",  selectedBorder: "border-amber-500",  chip: "bg-amber-500",  text: "text-amber-800" },
  teal:   { icon: "text-teal-600",   header: "text-teal-700",   selectedBg: "bg-teal-50",   selectedBorder: "border-teal-500",   chip: "bg-teal-500",   text: "text-teal-800" },
  cyan:   { icon: "text-cyan-600",   header: "text-cyan-700",   selectedBg: "bg-cyan-50",   selectedBorder: "border-cyan-500",   chip: "bg-cyan-500",   text: "text-cyan-800" },
  indigo: { icon: "text-indigo-600", header: "text-indigo-700", selectedBg: "bg-indigo-50", selectedBorder: "border-indigo-500", chip: "bg-indigo-500", text: "text-indigo-800" },
  pink:   { icon: "text-pink-600",   header: "text-pink-700",   selectedBg: "bg-pink-50",   selectedBorder: "border-pink-500",   chip: "bg-pink-500",   text: "text-pink-800" },
  rose:   { icon: "text-rose-600",   header: "text-rose-700",   selectedBg: "bg-rose-50",   selectedBorder: "border-rose-500",   chip: "bg-rose-500",   text: "text-rose-800" },
  orange: { icon: "text-orange-600", header: "text-orange-700", selectedBg: "bg-orange-50", selectedBorder: "border-orange-500", chip: "bg-orange-500", text: "text-orange-800" },
};
