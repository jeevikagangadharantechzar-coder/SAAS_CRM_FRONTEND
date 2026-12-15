import React, { useState, useEffect } from "react";
import axios from "axios";
import { useTranslation } from "react-i18next";
import { useNotifications } from "../context/NotificationContext";
import { getGlobalSettings, SETTINGS_UPDATED_EVENT } from "../utils/globalSettings";
import {
  Home,
  ChevronRight,
  X,
  Shield,
  TrendingUp,
  TrendingDown,
  ClipboardList,
  Users,
  GitBranch,
  BarChart3,
  Trophy,
  Mail,
  MessageSquare,
  CheckSquare,
  Target,
  Calendar,
  CalendarClock,
  Briefcase,
  Receipt,
  Send,
  ArrowUpCircle,
  ShieldAlert,
  MapPin,
  FileText,
  LifeBuoy,
  Bell,
  Share2,
  Trash2,
  Package,
  Layers,
  Boxes,
  BadgePercent,
} from "lucide-react";
import { canSeeIncentives } from "../pages/incentives/incentiveUtils";

const WhatsAppIcon = ({ size = 18, color = "currentColor" }) => (
  <svg viewBox="0 0 24 24" fill={color} width={size} height={size}>
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
  </svg>
);

const FacebookIcon = ({ size = 18, color = "currentColor" }) => (
  <svg viewBox="0 0 24 24" fill={color} width={size} height={size}>
    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
  </svg>
);

const InstagramIcon = ({ size = 18, color = "currentColor" }) => (
  <svg viewBox="0 0 24 24" fill={color} width={size} height={size}>
    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
  </svg>
);

import { NavLink, useLocation, useParams } from "react-router-dom";
import { useTheme, useBrandLogo } from "../theme";

// A plain startsWith prefix check treats "/deals-document" as part of
// "/deals" (or "/leads" as part of some future "/leads-anything"), since one
// is a literal text prefix of the other despite being unrelated routes.
// Require an actual path-segment boundary — exact match, or followed by "/"
// — so only genuine sub-routes count as active.
const isPathActive = (pathname, prefix) =>
  pathname === prefix || pathname.startsWith(`${prefix}/`);

const IconCircle = ({ children, isActive, sidebarOpen = true }) => (
  <div
    className={`flex items-center justify-center rounded-full transition-all duration-300 ${
      sidebarOpen
        ? `w-10 h-10 shadow-sm ${isActive ? "bg-[#f2fbff]" : "bg-white"}`
        : "w-10 h-10 bg-transparent shadow-none"
    }`}
  >
    {React.cloneElement(children, {
      color: isActive ? "#008ecc" : "var(--theme-text-secondary)",
      size: 18,
    })}
  </div>
);

/* ── Sidebar Item ─────────────────────── */
const SidebarItem = ({
  to,
  icon,
  label,
  exact = false,
  onClick,
  hasPermission = true,
  sidebarOpen = true,
}) => {
  const { tenantSlug } = useParams();
  const location = useLocation();

  if (!hasPermission) return null;

  const resolvedTo =
    tenantSlug && !to.startsWith(`/${tenantSlug}`) && !to.startsWith("http")
      ? `/${tenantSlug}${to.startsWith("/") ? to : "/" + to}`
      : to;

  const isActive = exact
    ? location.pathname === resolvedTo
    : isPathActive(location.pathname, resolvedTo);

  return (
    <NavLink
      to={resolvedTo}
      end={exact}
      onClick={onClick}
      className={
        `flex items-center justify-center transition-all duration-300 ${
          sidebarOpen
            ? `w-full p-2.5 rounded-full justify-between ${
                isActive ? "bg-[#f2fbff]/80 shadow-sm border border-blue-50" : "hover:bg-[#f8f9fb]"
              }`
            : `w-10 h-10 rounded-full ${
                isActive ? "bg-[#f2fbff] shadow-sm border border-blue-100" : "hover:bg-[#f8f9fb]"
              }`
        }`
      }
      title={!sidebarOpen ? label : ""}
    >
      {sidebarOpen ? (
        <div className="flex items-center space-x-3 w-full justify-start">
          <IconCircle isActive={isActive} sidebarOpen={sidebarOpen}>
            {icon}
          </IconCircle>
          <span
            className={`text-sm font-medium transition-opacity duration-200 ${
              isActive ? "text-[#008ecc]" : "text-slate-750"
            }`}
          >
            {label}
          </span>
        </div>
      ) : (
        React.cloneElement(icon, {
          color: isActive ? "#008ecc" : "var(--theme-text-secondary)",
          size: 18,
        })
      )}
    </NavLink>
  );
};

/* ── Collapsible Section ─────────────────────── */
const Collapsible = ({
  label,
  icon,
  open,
  onToggle,
  children,
  hasPermission = true,
  sidebarOpen = true,
  activePaths = [],
}) => {
  const { tenantSlug } = useParams();
  const location = useLocation();

  if (!hasPermission) return null;

  const hasActiveChild = React.Children.toArray(children).some((child) => {
    if (!child) return false;
    const childTo = child.props.to;
    const resolvedChildTo =
      tenantSlug && !childTo.startsWith(`/${tenantSlug}`) && !childTo.startsWith("http")
        ? `/${tenantSlug}${childTo.startsWith("/") ? childTo : "/" + childTo}`
        : childTo;
    return isPathActive(location.pathname, resolvedChildTo);
  });

  // Plain substring match would wrongly light up "Deals" (activePaths
  // includes "/deals") while actually on "/deals-document", since that path
  // literally contains "/deals" as text. Require a real path boundary
  // instead — either an exact match or followed by "/", never mid-word.
  const isChildActive =
    activePaths.some((p) => location.pathname === p || location.pathname.endsWith(p) || location.pathname.includes(`${p}/`)) ||
    hasActiveChild;

  return (
    <div className="w-full flex flex-col items-center">
      <button
        onClick={onToggle}
        className={`flex items-center justify-center transition-all duration-300 cursor-pointer ${
          sidebarOpen
            ? `w-full p-2.5 rounded-full justify-between ${
                open || isChildActive ? "bg-[#f2fbff]/50" : "hover:bg-[#f8f9fb]"
              }`
            : `w-10 h-10 rounded-full ${
                open || isChildActive ? "bg-[#f2fbff] shadow-sm border border-blue-100" : "hover:bg-[#f8f9fb]"
              }`
        }`}
        title={!sidebarOpen ? label : ""}
      >
        {sidebarOpen ? (
          <>
            <div className="flex items-center space-x-3 w-full justify-start">
              <IconCircle isActive={open || isChildActive} sidebarOpen={sidebarOpen}>
                {icon}
              </IconCircle>
              <span
                className={`text-sm font-medium ${
                  isChildActive ? "text-[#008ecc]" : "text-slate-750"
                }`}
              >
                {label}
              </span>
            </div>
            <ChevronRight
              size={16}
              className={`ml-2 text-slate-400 transition-transform duration-250 ${
                open ? "rotate-90 text-[#008ecc]" : ""
              }`}
            />
          </>
        ) : (
          React.cloneElement(icon, {
            color: open || isChildActive ? "#008ecc" : "var(--theme-text-secondary)",
            size: 18,
          })
        )}
      </button>

      {open && (
        <div
          className={`${
            sidebarOpen ? "pl-11 w-full" : "pl-0 flex flex-col items-center"
          } mt-1.5 flex flex-col gap-1.5 transition-all duration-300`}
        >
          {React.Children.map(children, (child) => {
            if (React.isValidElement(child)) {
              return React.cloneElement(child, { sidebarOpen });
            }
            return child;
          })}
        </div>
      )}
    </div>
  );
};

/* ── Small Link ─────────────────────── */
const SmallLink = ({ to, icon, label, hasPermission = true, sidebarOpen = true, badge = 0 }) => {
  const { tenantSlug } = useParams();
  const location = useLocation();

  if (!hasPermission) return null;

  const resolvedTo =
    tenantSlug && !to.startsWith(`/${tenantSlug}`) && !to.startsWith("http")
      ? `/${tenantSlug}${to.startsWith("/") ? to : "/" + to}`
      : to;

  const isResolvedActive = isPathActive(location.pathname, resolvedTo);

  return (
    <NavLink
      to={resolvedTo}
      end={false}
      className={
        `flex items-center justify-center transition-all duration-300 w-full ${
          sidebarOpen
            ? `p-2 rounded-full justify-start gap-2.5 ${
                isResolvedActive ? "bg-[#f2fbff]/80 shadow-sm border border-blue-50" : "hover:bg-[#f8f9fb]"
              }`
            : `w-10 h-10 rounded-full ${
                isResolvedActive ? "bg-[#f2fbff] shadow-sm border border-blue-100" : "hover:bg-[#f8f9fb]"
              }`
        }`
      }
      title={!sidebarOpen ? label : ""}
    >
      {sidebarOpen ? (
        <>
          <div className="relative w-8 h-8 flex items-center justify-center rounded-full shadow-sm bg-white">
            {React.cloneElement(icon, {
              color: isResolvedActive ? "#008ecc" : "var(--theme-text-secondary)",
              size: 15,
            })}
            {badge > 0 && (
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white" />
            )}
          </div>
          <span
            className={`text-sm font-medium ${
              isResolvedActive ? "text-[#008ecc]" : "text-slate-600"
            }`}
          >
            {label}
          </span>
          {badge > 0 && (
            <span className="ml-auto bg-red-500 text-white text-xs font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1">
              {badge > 99 ? "99+" : badge}
            </span>
          )}
        </>
      ) : (
        <div className="relative">
          {React.cloneElement(icon, {
            color: isResolvedActive ? "#008ecc" : "var(--theme-text-secondary)",
            size: 18,
          })}
          {badge > 0 && (
            <span className="absolute -top-1.5 -right-1.5 bg-red-500 text-white text-xs font-bold rounded-full w-3.5 h-3.5 flex items-center justify-center">
              {badge > 9 ? "9+" : badge}
            </span>
          )}
        </div>
      )}
    </NavLink>
  );
};

/* ── Messages Sidebar Item with unread badge ─ */
const MessagesItem = ({ to, sidebarOpen = true, hasPermission = true }) => {
  const [unread, setUnread] = useState(0);
  const { t } = useTranslation();
  const { tenantSlug } = useParams();
  const location = useLocation();

  useEffect(() => {
    if (!hasPermission) return;
    const API_URL = import.meta.env.VITE_API_URL;
    const activeSlug = localStorage.getItem("tenantSlug") || tenantSlug;
    const token = localStorage.getItem("token");
    if (!activeSlug || !token) return;

    const BASE = `${API_URL.replace("/api", "")}/${tenantSlug}/api`;
    const headers = { Authorization: `Bearer ${token}` };

    const fetchUnread = async () => {
      try {
        const [dmRes, grpRes] = await Promise.allSettled([
          axios.get(`${BASE}/chat/unread-count`, { headers }),
          axios.get(`${BASE}/groups`, { headers }),
        ]);
        const dmUnread = dmRes.status === "fulfilled" ? (dmRes.value.data.unreadCount || 0) : 0;
        const grpUnread =
          grpRes.status === "fulfilled"
            ? (grpRes.value.data.groups || []).reduce((s, g) => s + (g.unreadCount || 0), 0)
            : 0;
        setUnread(dmUnread + grpUnread);
      } catch (_e) {}
    };

    fetchUnread();

    const handleLive = (e) => setUnread(e.detail.count);
    window.addEventListener("crm:chat_unread", handleLive);

    return () => {
      window.removeEventListener("crm:chat_unread", handleLive);
    };
  }, [tenantSlug, hasPermission]);

  if (!hasPermission) return null;

  const resolvedTo =
    tenantSlug && !to.startsWith(`/${tenantSlug}`) && !to.startsWith("http")
      ? `/${tenantSlug}${to.startsWith("/") ? to : "/" + to}`
      : to.startsWith("/") ? to : `/${to}`;

  const isActive = isPathActive(location.pathname, resolvedTo);

  return (
    <NavLink
      to={resolvedTo}
      className={
        `flex items-center justify-center transition-all duration-300 ${
          sidebarOpen
            ? `w-full p-2.5 rounded-full justify-between ${
                isActive ? "bg-[#f2fbff]/80 shadow-sm border border-blue-50" : "hover:bg-[#f8f9fb]"
              }`
            : `w-10 h-10 rounded-full ${
                isActive ? "bg-[#f2fbff] shadow-sm border border-blue-100" : "hover:bg-[#f8f9fb]"
              }`
        }`
      }
      title={!sidebarOpen ? t("sidebar.messages") : ""}
    >
      {sidebarOpen ? (
        <>
          <div className="flex items-center space-x-3 flex-1 justify-start">
            <div className="relative">
              <IconCircle isActive={isActive} sidebarOpen={sidebarOpen}>
                <MessageSquare />
              </IconCircle>
              {unread > 0 && (
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white" />
              )}
            </div>
            <span className={`text-sm font-medium ${isActive ? "text-[#008ecc]" : "text-gray-700"}`}>
              {t("sidebar.messages")}
            </span>
          </div>
          {unread > 0 && (
            <span className="bg-red-500 text-white text-xs font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </>
      ) : (
        <div className="relative">
          <MessageSquare color={isActive ? "#008ecc" : "currentColor"} size={18} />
          {unread > 0 && (
            <span className="absolute -top-1.5 -right-1.5 bg-[#008ecc] text-white text-xs font-bold rounded-full w-3.5 h-3.5 flex items-center justify-center">
              !
            </span>
          )}
        </div>
      )}
    </NavLink>
  );
};

/* ── Sidebar Component ─────────────────────── */
const Sidebar = ({ isOpen, toggleSidebar }) => {
  const { t } = useTranslation();
  const API_URL = import.meta.env.VITE_API_URL;
  const [logo, setLogo] = useState(null);
  const [logoDark, setLogoDark] = useState(null);
  const { isDark } = useTheme();
  const brandLogo = useBrandLogo();
  // Default TZI CRM logo: same colours, "TZI CRM" wording turns white in dark theme
  const defaultLogo = isDark ? "/images/TZI-Logo-dark.svg" : "/images/TZI-Logo.svg";
  const [showDeals, setShowDeals] = useState(false);
  const [showDocument, setShowDocument] = useState(false);
  const [showAnalysis, setShowAnalysis] = useState(false);
  const [showEmail, setShowEmail] = useState(false);
  const [showTasks, setShowTasks] = useState(false);
  const [showMeta, setShowMeta] = useState(false);

  const { notifications } = useNotifications();
  const location = useLocation();
  const { tenantSlug } = useParams();

  const [userPermissions, setUserPermissions] = useState({});
  const [isAdmin, setIsAdmin] = useState(false);
  const [planFeatures, setPlanFeatures] = useState(null);

  // A feature is only blocked when the tenant's plan explicitly disables it
  // (`false`). Missing/null keeps legacy sessions and plans without a
  // features object fully working.
  const hasPlanFeature = (key) => planFeatures?.[key] !== false;

  useEffect(() => {
    const _user = (() => {
      try {
        return JSON.parse(localStorage.getItem("user") || "{}");
      } catch {
        return {};
      }
    })();

    setPlanFeatures(_user?.planFeatures || null);

    const adminStatus = _user?.role?.name === "Admin";
    setIsAdmin(adminStatus);

    if (adminStatus) {
      setUserPermissions({
        dashboard: true,
        leads: true,
        deals_all: true,
        deals_pipeline: true,
        invoices: true,
        proposal: true,
        documents: true,
        activities_list: true,
        users_roles: true,
        products_services: true,
        manage_catalog_categories: true,
        email_chat: true,
        whatsapp_chat: true,
        reports: true,
        task_management: true,
        target_management: true,
        assigned_tasks: true,
        meetings: true,
        streak_leaderboard: true,
        email_campaigns: true,
        deal_analysis: true,
        won_analysis: true,
        loss_analysis: true,
        messages: true,
      });
    } else if (_user?.role?.permissions) {
      setUserPermissions(_user.role.permissions);
    }
  }, []);

  const adminTaskBadge = isAdmin
    ? notifications.filter(
        (n) =>
          n.type === "task" &&
          (n.meta?.taskCompleted || n.meta?.taskNoteAdded) &&
          !n.read &&
          !n.isRead
      ).length
    : 0;

  const salesTaskBadge = !isAdmin
    ? notifications.filter(
        (n) =>
          n.type === "task" &&
          (n.meta?.taskAssigned || n.meta?.taskApproved) &&
          !n.read &&
          !n.isRead
      ).length
    : 0;

  // Plain "target" notifications (lead converted by Admin, deal stage moved by
  // Admin, new target assigned, etc.) belong in the My Targets/Target
  // Management badge too, live, not just the header bell.
  // "reason_note" is deliberately excluded — it already has its own pending
  // count on the Reason Notes tab badge itself; counting it here too made the
  // sidebar nav badge and the Reason Notes tab badge both show the same "1"
  // for the same single reported issue, reading as a duplicate/mismatch.
  const TARGET_NOTIF_TYPES = ["target", "target_reminder", "target_due_today", "target_expired", "target_reassign"];

  const salesTargetBadge = !isAdmin
    ? notifications.filter(
        (n) => TARGET_NOTIF_TYPES.includes(n.type) && !n.read && !n.isRead
      ).length
    : 0;

  const adminTargetBadge = isAdmin
    ? notifications.filter(
        (n) => TARGET_NOTIF_TYPES.includes(n.type) && !n.read && !n.isRead
      ).length
    : 0;

  const p = location.pathname;
  const isTaskMgmtActive = p.includes("/task-management");
  const isTargetMgmtActive = p.includes("/target-management");
  const isAssignedActive = p.includes("/assigned-tasks");
  const isMyTargetsActive = p.includes("/my-targets");
  const isAnyTaskActive =
    isTaskMgmtActive || isTargetMgmtActive || isAssignedActive || isMyTargetsActive;

  useEffect(() => {
    const fetchLogo = async () => {
      try {
        const data = await getGlobalSettings();
        const toUrl = (pth) =>
          pth ? `${API_URL.replace("/api", "")}/${pth.replace(/\\/g, "/")}` : null;
        setLogo(toUrl(data?.logo));
        setLogoDark(toUrl(data?.logoDark));
      } catch (err) {
        console.error("Failed to load company logo:", err);
      }
    };
    fetchLogo();
    window.addEventListener(SETTINGS_UPDATED_EVENT, fetchLogo);
    return () => window.removeEventListener(SETTINGS_UPDATED_EVENT, fetchLogo);
  }, []);

  useEffect(() => {
    if (p.includes("/deals") || p.includes("/Pipelineview")) {
      setShowDeals(true);
    }
    if (
      p.includes("/DealAnalysis") ||
      p.includes("/LossAnalysis") ||
      p.includes("/cltv")
    ) {
      setShowAnalysis(true);
    }
    if (p.includes("/emailchat") || p.includes("/mass-email")) {
      setShowEmail(true);
    }
    if (isAnyTaskActive) {
      setShowTasks(true);
    }
    if (p.includes("/whatsapp") || p.includes("/instagram") || p.includes("/facebook")) {
      setShowMeta(true);
    }
  }, [p, isAnyTaskActive]);

  return (
    <aside
      className={`app-chrome fixed lg:relative top-0 left-0 h-full bg-white transition-all duration-300 overflow-y-auto sidebar-scroll z-50 shadow-[4px_0_24px_rgba(0,0,0,0.02)] border-r border-slate-100
        ${isOpen ? "w-64 p-4" : "w-20 p-2"}
        ${isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"} lg:translate-x-0`}
      id="main-sidebar"
    >
      {/* Header - Logo */}
      <div className="mb-8 flex flex-col items-center justify-center relative">
        <NavLink to="dashboard" className="cursor-pointer block">
          <img
            src={(isDark && logoDark) || logo || defaultLogo}
            alt="Company Logo"
            className={`w-auto object-contain mx-auto hover:opacity-80 transition-all duration-300 ${
              isOpen ? "h-16" : "h-7"
            }`}
            onError={(e) => {
              e.target.onerror = null;
              e.target.src = brandLogo;
            }}
          />
        </NavLink>

        {isOpen && (
          <div className="relative group lg:hidden absolute top-0 right-0">
            <button
              onClick={toggleSidebar}
              className="p-1.5 hover:bg-gray-100 rounded-full cursor-pointer"
            >
              <X size={18} className="text-gray-600" />
            </button>
          </div>
        )}
      </div>

      <nav className={`flex flex-col gap-2.5 ${isOpen ? "px-1.5" : "px-0.5 items-center"}`}>
        {/* Dashboard */}
        <SidebarItem
          to="dashboard"
          icon={<Home />}
          label={t("sidebar.dashboard")}
          hasPermission={(isAdmin || userPermissions.dashboard) && hasPlanFeature("dashboard")}
          sidebarOpen={isOpen}
        />

        {/* Notifications — visible to every logged-in user, same as the bell
            icon in the header (no permission gate today). Admins see the
            tenant-wide feed here; Sales see only their own. */}


        {/* Leads */}
        <SidebarItem
          to="leads"
          icon={<Users />}
          label={t("sidebar.leads")}
          hasPermission={(isAdmin || userPermissions.leads) && hasPlanFeature("leads")}
          sidebarOpen={isOpen}
        />

        {/* Deals (Collapsible) */}
        <Collapsible
          label={t("sidebar.deals")}
          icon={<Briefcase />}
          open={showDeals}
          onToggle={() => setShowDeals((s) => !s)}
          sidebarOpen={isOpen}
          activePaths={["/deals", "/Pipelineview"]}
          hasPermission={
            (isAdmin || userPermissions.deals_all || userPermissions.deals_pipeline) &&
            (hasPlanFeature("deals_all") || hasPlanFeature("deals_pipeline"))
          }
        >
          <SmallLink
            to="Pipelineview"
            icon={<GitBranch />}
            label={t("sidebar.pipelineView")}
            hasPermission={(isAdmin || userPermissions.deals_pipeline) && hasPlanFeature("deals_pipeline")}
          />
          <SmallLink
            to="deals"
            icon={<TrendingUp />}
            label={t("sidebar.allDeals")}
            hasPermission={(isAdmin || userPermissions.deals_all) && hasPlanFeature("deals_all")}
          />
        </Collapsible>

        {/* Trash — Admin-only, covers both trashed Leads and Deals via an
            in-page toggle rather than two separate sidebar links. */}
 

        {/* Document Hub */}
        <SidebarItem
          to="documents"
          icon={<FileText />}
          label="Document Hub"
          hasPermission={(isAdmin || userPermissions.documents) && hasPlanFeature("documents")}
          sidebarOpen={isOpen}
        />

        {/* Tasks (Collapsible) — the container itself must also respect plan
            features, otherwise it shows as an empty expandable group once every
            child feature underneath it has been disabled on the plan. */}
        {(isAdmin ||
          userPermissions.task_management ||
          userPermissions.target_management ||
          userPermissions.assigned_tasks ||
          (!isAdmin && userPermissions.my_targets)) &&
          (hasPlanFeature("task_management") ||
            hasPlanFeature("target_management") ||
            hasPlanFeature("assigned_tasks")) && (
          <Collapsible
            label={t("sidebar.tasks")}
            icon={<CheckSquare />}
            open={showTasks}
            onToggle={() => setShowTasks((s) => !s)}
            sidebarOpen={isOpen}
            activePaths={[
              "/task-management",
              "/target-management",
              "/assigned-tasks",
              "/my-targets",
            ]}
          >
            {(isAdmin || userPermissions.task_management) && hasPlanFeature("task_management") && (
              <SmallLink
                to="task-management"
                icon={<ClipboardList />}
                label={t("sidebar.taskManagement")}
              />
            )}

            {(isAdmin || userPermissions.target_management) && hasPlanFeature("target_management") && (
              <SmallLink
                to="target-management"
                icon={<Target />}
                label={t("sidebar.targetManagement")}
              />
            )}

            {!isAdmin && userPermissions.assigned_tasks && hasPlanFeature("assigned_tasks") && (
              <SmallLink
                to="assigned-tasks"
                icon={<CheckSquare />}
                label={t("sidebar.myTasks")}
              />
            )}

            {!isAdmin && userPermissions.my_targets && hasPlanFeature("target_management") && (
              <SmallLink
                to="my-targets"
                icon={<Target />}
                label={t("sidebar.myTargets")}
              />
            )}
          </Collapsible>
        )}

        {/* Proposal */}
        <SidebarItem
          to="proposal"
          icon={<ClipboardList />}
          label={t("sidebar.proposal")}
          hasPermission={(isAdmin || userPermissions.proposal) && hasPlanFeature("proposal")}
          sidebarOpen={isOpen}
        />

        {/* Invoice */}
        <SidebarItem
          to="invoices"
          exact
          icon={<Receipt />}
          label={t("sidebar.invoices")}
          hasPermission={(isAdmin || userPermissions.invoices) && hasPlanFeature("invoices")}
          sidebarOpen={isOpen}
        />

        {/* Sales Incentives — own module under Invoices. Shown to the
            "incentives" permission (all), team managers (team) and Sales (own),
            even without the Invoices permission. */}
        <SidebarItem
          to="incentives"
          icon={<BadgePercent />}
          label={t("sidebar.incentives", "Incentives")}
          hasPermission={canSeeIncentives() && hasPlanFeature("invoices")}
          sidebarOpen={isOpen}
        />

        {/* Analysis (Collapsible Group) */}
        <Collapsible
          label={t("sidebar.analysis")}
          icon={<BarChart3 />}
          open={showAnalysis}
          onToggle={() => setShowAnalysis((s) => !s)}
          sidebarOpen={isOpen}
          activePaths={["/DealAnalysis", "/LossAnalysis", "/cltv", "/leads/lead-loss-analysis"]}
          hasPermission={
            (isAdmin || userPermissions.deal_analysis || userPermissions.won_analysis || userPermissions.loss_analysis) &&
            (hasPlanFeature("deal_analysis") || hasPlanFeature("won_analysis") || hasPlanFeature("loss_analysis"))
          }
        >
          <SmallLink
            to="DealAnalysis"
            icon={<BarChart3 />}
            label={t("sidebar.dealAnalysis")}
            hasPermission={isAdmin || userPermissions.deal_analysis}
          />
          <SmallLink
            to="cltv/dashboard"
            icon={<TrendingUp />}
            label={t("sidebar.wonAnalysis")}
            hasPermission={isAdmin || userPermissions.won_analysis}
          />
          <SmallLink
            to="LossAnalysis"
            icon={<TrendingDown />}
            label={t("sidebar.lossAnalysis")}
            hasPermission={isAdmin || userPermissions.loss_analysis}
          />
          <SmallLink
            to="leads/lead-loss-analysis"
            icon={<TrendingDown />}
            label="Lead Loss Analysis"
            hasPermission={isAdmin || userPermissions.loss_analysis}
          />
        </Collapsible>

        {/* Streak Leaderboard */}
        <SidebarItem
          to="leaderboard"
          icon={<Trophy />}
          label={t("sidebar.leaderboard")}
          hasPermission={(isAdmin || userPermissions.streak_leaderboard) && hasPlanFeature("streak_leaderboard")}
          sidebarOpen={isOpen}
        />

        {/* Email (Collapsible Group) */}
        <Collapsible
          label={t("sidebar.email")}
          icon={<Mail />}
          open={showEmail}
          onToggle={() => setShowEmail((s) => !s)}
          sidebarOpen={isOpen}
          hasPermission={
            (isAdmin || userPermissions.email_chat || userPermissions.email_campaigns) &&
            (hasPlanFeature("email_chat") || hasPlanFeature("email_campaigns"))
          }
        >
          <SmallLink
            to="emailchat"
            icon={<Mail />}
            label={t("sidebar.emailChat")}
            hasPermission={isAdmin || userPermissions.email_chat}
          />
          <SmallLink
            to="mass-email"
            icon={<Send />}
            label={t("sidebar.emailCampaign")}
            hasPermission={isAdmin || userPermissions.email_campaigns}
          />
        </Collapsible>

        {/* Internal Messages */}
        {hasPlanFeature("messages") && (
         <MessagesItem to="messages" sidebarOpen={isOpen} hasPermission={isAdmin || userPermissions.messages} />
        )}

        {/* Meta Integrations (WhatsApp, Instagram, Facebook) — Admin only */}
        {isAdmin && (hasPlanFeature("integration_whatsapp") || hasPlanFeature("integration_instagram") || hasPlanFeature("integration_facebook")) && (
          <Collapsible
            label="Meta Integrations"
            icon={<Share2 />}
            open={showMeta}
            onToggle={() => setShowMeta((s) => !s)}
            sidebarOpen={isOpen}
            activePaths={["/whatsapp", "/instagram", "/facebook"]}
          >
            {hasPlanFeature("integration_whatsapp") && (
              <SmallLink
                to="whatsapp"
                icon={<WhatsAppIcon />}
                label="WhatsApp"
              />
            )}
            {hasPlanFeature("integration_instagram") && (
              <SmallLink
                to="instagram"
                icon={<InstagramIcon />}
                label="Instagram"
              />
            )}
            {hasPlanFeature("integration_facebook") && (
              <SmallLink
                to="facebook"
                icon={<FacebookIcon />}
                label="Facebook"
              />
            )}
          </Collapsible>
        )}

        {/* Meetings */}
        <SidebarItem
          to="meetings"
          icon={<Calendar />}
          label={t("sidebar.meetings")}
          hasPermission={(isAdmin || userPermissions.meetings) && hasPlanFeature("meetings")}
          sidebarOpen={isOpen}
        />

        {/* Product Catalog */}
        <SidebarItem
          to="products-catalog"
          icon={<Boxes />}
          label={t("sidebar.productCatalog", "Product Catalog")}
          hasPermission={(isAdmin || userPermissions.products_services) && hasPlanFeature("products_services")}
          sidebarOpen={isOpen}
        />

        {/* Service Catalog */}
        <SidebarItem
          to="services-catalog"
          icon={<Briefcase />}
          label={t("sidebar.serviceCatalog", "Service Catalog")}
          hasPermission={(isAdmin || userPermissions.products_services) && hasPlanFeature("products_services")}
          sidebarOpen={isOpen}
        />

        {/* Assets Management */}
        <SidebarItem
          to="assets"
          icon={<Package />}
          label={t("sidebar.assets")}
          hasPermission={(isAdmin || userPermissions.assets) && hasPlanFeature("assets")}
          sidebarOpen={isOpen}
        />

        {/* Calendar — unified view across tasks/targets/follow-ups/
            invoices/proposals/meetings/emails, distinct from the older
            Activities page above (single-source, manual entries) */}
        <SidebarItem
          to="schedule"
          icon={<CalendarClock />}
          label={t("sidebar.schedule", "Calendar")}
          hasPermission={(isAdmin || userPermissions.schedule_view) && hasPlanFeature("schedule_view")}
          sidebarOpen={isOpen}
        />

        {/* Team Analytics */}
        <SidebarItem
          to="team-analytics"
          icon={<BarChart3 />}
          label={t("sidebar.teamAnalytics")}
          hasPermission={isAdmin || userPermissions.reports}
          sidebarOpen={isOpen}
        />

        {/* Users & Roles */}
        <SidebarItem
          to="user&roles"
          icon={<Shield />}
          label={t("sidebar.usersRoles")}
          hasPermission={(isAdmin || userPermissions.users_roles) && hasPlanFeature("users_roles")}
          sidebarOpen={isOpen}
        />

        {/* Device Login Requests — Admin-only, and togglable per subscription plan. */}
        {isAdmin && hasPlanFeature("device_login_requests") && (
          <SidebarItem
            to="device-requests"
            icon={<ShieldAlert />}
            label={t("sidebar.deviceRequests", "Device Requests")}
            sidebarOpen={isOpen}
          />
        )}

        {/* Live Team Locations — Admin-only, and togglable per subscription plan. */}
        {isAdmin && hasPlanFeature("live_tracking") && (
          <SidebarItem
            to="live-locations"
            icon={<MapPin />}
            label={t("sidebar.liveLocations", "Live Locations")}
            sidebarOpen={isOpen}
          />
        )}

        {/* Support — only the tenant Admin raises tickets to Techzar support */}
        {isAdmin && (
          <SidebarItem
            to={`/${tenantSlug}/support`}
            icon={<LifeBuoy />}
            label={t("sidebar.support", "Support")}
            sidebarOpen={isOpen}
          />
        )}
              <SidebarItem
          to="trash"
          icon={<Trash2 />}
          label={t("sidebar.trash")}
          hasPermission={isAdmin}
          sidebarOpen={isOpen}
        />
        {/* Upgrade Plan */}
        {isAdmin && (
          <SidebarItem
            to={`/${tenantSlug}/plans`}
            icon={<ArrowUpCircle />}
            label={t("sidebar.upgradePlan")}
            sidebarOpen={isOpen}
          />
        )}

 
      </nav>
    </aside>
  );
};

export default Sidebar;
