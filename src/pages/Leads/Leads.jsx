import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { isSalesLike, hasRolePermission, isTeamManager, personLabel } from "../../utils/roles";
import { canUseDataTools } from "../../utils/dataTools";
import useTeamManagers, { managerOptionLabel } from "../../hooks/useTeamManagers";
import ReactDOM from "react-dom";
import { useNavigate, useParams, useLocation, useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import axios from "axios";
import { TourProvider, useTour } from "@reactour/tour";
import { useTranslation } from "react-i18next";

import {
  MoreVertical,
  Ban,
  Edit,
  Handshake,
  Search,
  Plus,
  Eye,
  Calendar,
  Bell,
  MessageSquarePlus,
  Upload,
  Trash2,
  Loader2,
  Download,
  FileSpreadsheet,
  X,
  LayoutGrid,
  List,
  Filter,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Flag,
  Target,
  BarChart,
  Users,
  AlertTriangle,
  Columns3
} from "lucide-react";

import LeadsPipelineView from "./LeadsPipelineView";
import LinkedWorkModal from "../components/LinkedWorkModal";
import LeadLossModal from "./LeadLossModal";
import LeadColumnsModal from "./LeadColumnsModal";
import ImportAssignModeDialog from "../../components/ImportAssignModeDialog";

import { initSocket, getSocket } from "../../utils/socket";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "../../components/ui/dialog";
import { exportRowsToExcel, downloadExcelTemplate, parseExcelFile } from "../../utils/excelImportExport";

const API_URL = import.meta.env.VITE_API_URL;

// Kept in sync with the backend's extension maps (middlewares/upload.js,
// routes/files.routes.js). Browsers don't reliably report audio mimetypes for
// every extension — e.g. a WhatsApp "*.mpeg" voice note comes back as
// "video/mpeg" — so extension is used as the source of truth for voice notes.
const AUDIO_EXT_MIME_MAP = {
  mp3: "audio/mpeg", mpeg: "audio/mpeg", mpga: "audio/mpeg",
  wav: "audio/wav", ogg: "audio/ogg", webm: "audio/webm",
  m4a: "audio/mp4", mp4: "audio/mp4", aac: "audio/aac",
  opus: "audio/opus", amr: "audio/amr", caf: "audio/x-caf", "3gp": "audio/3gpp",
};

const guessAudioMime = (filename = "") => {
  const ext = filename.split(".").pop()?.toLowerCase();
  return AUDIO_EXT_MIME_MAP[ext] || "application/octet-stream";
};

/* ── Leads TABLE columns the Admin can show/hide/reorder (Columns button,
   top right). Checkbox, Lead Name and Actions are always shown and are not
   listed here. Keys + default order/visibility mirror the backend's
   utils/leadTableColumns.js — keep both in sync. The saved layout comes from
   GET /leads/table-columns and applies to every user. ── */
const DEFAULT_LEAD_TABLE_COLUMNS = [
  { key: "phoneNumber",          visible: true  },
  { key: "companyName",          visible: true  },
  { key: "country",              visible: true  },
  { key: "source",               visible: true  },
  { key: "status",               visible: true  },
  { key: "assignTo",             visible: true  },
  { key: "createdAt",            visible: true  },
  { key: "followUpDate",         visible: true  },
  { key: "history",              visible: true  },
  { key: "email",                visible: false },
  { key: "alternatePhoneNumber", visible: false },
  { key: "alternateEmail",       visible: false },
  { key: "clientType",           visible: false },
  { key: "industry",             visible: false },
  { key: "requirement",          visible: false },
  { key: "NumberOfEmployees",    visible: false },
  { key: "address",              visible: false },
  { key: "city",                 visible: false },
  { key: "state",                visible: false },
  { key: "pincode",              visible: false },
];

// i18n = translation key (existing table headings); label = plain fallback.
const LEAD_TABLE_COLUMN_LABELS = {
  phoneNumber:          { i18n: "leads.table.contact",  label: "Contact" },
  companyName:          { i18n: "leads.table.company",  label: "Company" },
  country:              { i18n: "leads.table.country",  label: "Country" },
  source:               { i18n: "leads.table.source",   label: "Source" },
  status:               { i18n: "leads.table.status",   label: "Status" },
  assignTo:             { label: "Assignee" },
  createdAt:            { i18n: "leads.table.created",  label: "Created" },
  followUpDate:         { i18n: "leads.table.followUp", label: "Follow-up" },
  history:              { i18n: "leads.table.history",  label: "History" },
  email:                { label: "Email" },
  alternatePhoneNumber: { label: "Alternate Phone" },
  alternateEmail:       { label: "Alternate Email" },
  clientType:           { label: "Client Type" },
  industry:             { label: "Industry" },
  requirement:          { label: "Requirement" },
  NumberOfEmployees:    { label: "No. of Employees" },
  address:              { label: "Address" },
  city:                 { label: "City" },
  state:                { label: "State" },
  pincode:              { label: "Pincode" },
};

// Plain-text columns: rendered as the raw value or "-".
const LEAD_TEXT_COLUMNS = new Set([
  "companyName", "country", "source", "email", "alternateEmail", "clientType",
  "industry", "NumberOfEmployees", "city", "state", "pincode", "alternatePhoneNumber",
]);
// Long free-text columns: truncated with the full text on hover.
const LEAD_LONG_TEXT_COLUMNS = new Set(["requirement", "address"]);

/* ── Import/Export column definitions — shared between Export, Template,
   and Import so a downloaded template always re-uploads successfully. ── */
// Mirrors the Create Lead form's own field groups/order (CreateLeads.jsx
// `fieldGroups`) exactly, so the template reads like the form itself.
const LEAD_COLUMNS = [
  // Basic Information
  { key: "leadName", label: "Lead Name" },
  { key: "companyName", label: "Company Name" },
  { key: "phoneNumber", label: "Phone Number" },
  { key: "email", label: "Email" },
  { key: "address", label: "Address", wrap: true },
  { key: "country", label: "Country" },
  // Business Details
  { key: "clientType", label: "Client Type (B2B/B2C)" },
  { key: "industry", label: "Industry" },
  { key: "source", label: "Source" },
  { key: "requirement", label: "Requirement", wrap: true },
  // Lead Management
  { key: "status", label: "Status" },
  { key: "assignTo", label: "Assign To (Email or Name)", aliases: ["Assign To (Email)"] },
  { key: "followUpDate", label: "Follow-up Date (YYYY-MM-DD)", type: "date" },
  // Additional Information
  { key: "notes", label: "Notes", wrap: true },
  // Read-only, export only
  { key: "createdAt", label: "Created At", type: "date", exportOnly: true },
];

// "Export Follow-ups" columns — one row PER follow-up note (same entries as
// the eye-icon "Follow-up History" modal), so Follow-up Date is that note's
// own timestamp, not the lead's single next-scheduled-follow-up field.
// A lead with 3 notes produces 3 rows; a lead with none gets one blank row.
const FOLLOWUP_EXPORT_COLUMNS = [
  { key: "leadName", label: "Lead" },
  { key: "companyName", label: "Company" },
  { key: "assignTo", label: "Assign To" },
  { key: "followUpDate", label: "Follow-up Date" },
  { key: "followUpNote", label: "Follow-up Note", wrap: true },
];

/* ── Tour Steps (i18n-aware) ─────────────────────── */
const getTourSteps = (t) => [
  { selector: ".tour-lead-header", content: t("leads.tour.welcome") },
  { selector: ".tour-create-lead", content: t("leads.tour.createLead") },
  { selector: ".tour-search", content: t("leads.tour.search") },
  { selector: ".tour-filters", content: t("leads.tour.filters") },
  { selector: ".tour-lead-table", content: t("leads.tour.table") },
  { selector: ".tour-lead-actions", content: t("leads.tour.actions") },
  { selector: ".tour-finish", content: t("leads.tour.finish") },
];

/* ── Follow-up voice note player ─────────────────────── */
// Fetches the recording through the authenticated /files/preview endpoint
// (a plain <audio src> can't carry the Authorization header) and hands the
// browser a blob URL to play.
function FollowUpAudioPlayer({ audioPath }) {
  const [status, setStatus] = useState("loading"); // loading | done | error
  const [src, setSrc] = useState(null);

  useEffect(() => {
    const ctrl = new AbortController();
    let live = true;
    setStatus("loading");

    (async () => {
      try {
        const token = localStorage.getItem("token");
        const res = await fetch(
          `${API_URL}/files/preview?filePath=${encodeURIComponent(audioPath)}`,
          { headers: { Authorization: `Bearer ${token}` }, signal: ctrl.signal }
        );
        if (!res.ok) throw new Error("Failed to load recording");
        const mime = res.headers.get("Content-Type") || "application/octet-stream";
        const buf = await res.arrayBuffer();
        if (!live) return;
        setSrc(URL.createObjectURL(new Blob([buf], { type: mime })));
        setStatus("done");
      } catch (err) {
        if (!live || err.name === "AbortError") return;
        setStatus("error");
      }
    })();

    return () => {
      live = false;
      ctrl.abort();
      setSrc((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
    };
  }, [audioPath]);

  if (status === "loading") {
    return (
      <p className="text-xs text-gray-400 flex items-center gap-1 mt-2">
        <Loader2 className="w-3 h-3 animate-spin" /> Loading recording…
      </p>
    );
  }
  if (status === "error") {
    return <p className="text-xs text-red-400 mt-2">Could not load recording</p>;
  }
  return <audio controls src={src} className="w-full mt-2 h-9" />;
}

// The Leads page's filters (and whether the filter panel is open) are saved
// here so they survive navigating to another page and back, until the user
// clears them with the panel's X button.
const LEADS_FILTERS_KEY = "leads_filters";

/* ── Lead Table Component ─────────────────────── */
function LeadTableComponent() {
  const navigate = useNavigate();
  const { tenantSlug } = useParams();
  const location = useLocation();
  const { setIsOpen } = useTour();
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();

  // Filters the page starts with: the URL's own, or — when the user comes back
  // to Leads with a bare URL (e.g. from the sidebar) — the ones saved when
  // they left. Computed once on mount.
  const [initParams] = useState(() => {
    if (searchParams.toString()) return new URLSearchParams(searchParams);
    let saved = "";
    try { saved = sessionStorage.getItem(LEADS_FILTERS_KEY) || ""; } catch { /* storage unavailable */ }
    return new URLSearchParams(saved);
  });

  // Put restored filters back into the URL so the rest of the page (which
  // reads/writes filters through the URL) stays in sync with them.
  useEffect(() => {
    if (!searchParams.toString() && initParams.toString()) {
      setSearchParams(initParams, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Save the current filters so coming back to this page restores them.
  useEffect(() => {
    try { sessionStorage.setItem(LEADS_FILTERS_KEY, searchParams.toString()); } catch { /* storage unavailable */ }
  }, [searchParams]);

  const [leads, setLeads] = useState([]);
  const [viewMode, setViewMode] = useState("table"); // 'table' or 'pipeline'
  const [showFilters, setShowFilters] = useState(initParams.get("showFilters") === "true");
  const [pipelineTrigger, setPipelineTrigger] = useState(0);

  // Import / Export
  const importFileInputRef = useRef(null);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportStartDate, setExportStartDate] = useState("");
  const [exportEndDate, setExportEndDate] = useState("");
  const [exportMode, setExportMode] = useState("all"); // "all" | "followups"
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const exportMenuRef = useRef(null);

  const [showRejectModal, setShowRejectModal] = useState(false);
  const [leadToReject, setLeadToReject] = useState(null); // { id, name }
  const [rejectReason, setRejectReason] = useState("");
  const [rejecting, setRejecting] = useState(false);

  // Active Linked Work Filters
  const [activeWorkFilter, setActiveWorkFilter] = useState(
    initParams.get("activeWork") || ""
  );

  // Rejection-reason hover tooltip (portalled so it never gets clipped by the
  // table's horizontal-scroll container)
  const [hoveredRejectedLead, setHoveredRejectedLead] = useState(null);
  const [rejectTooltipCoords, setRejectTooltipCoords] = useState(null);
  const [rejectTooltipTimeout, setRejectTooltipTimeout] = useState(null);

  const handleRejectionHover = (lead, event) => {
    if (rejectTooltipTimeout) clearTimeout(rejectTooltipTimeout);
    const rect = event.currentTarget.getBoundingClientRect();
    setRejectTooltipCoords({ top: rect.bottom + window.scrollY + 6, left: rect.left + window.scrollX });
    setHoveredRejectedLead(lead);
  };

  const handleRejectionLeave = () => {
    const timeout = setTimeout(() => setHoveredRejectedLead(null), 200);
    setRejectTooltipTimeout(timeout);
  };

  const [loading, setLoading] = useState(true);

  const [currentPage, setCurrentPage] = useState(() => parseInt(sessionStorage.getItem("leads_currentPage")) || 1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalLeads, setTotalLeads] = useState(0);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  useEffect(() => {
    sessionStorage.setItem("leads_currentPage", currentPage);
  }, [currentPage]);

  const [menuOpen, setMenuOpen] = useState(null);
  const [menuPosition, setMenuPosition] = useState({ top: 0, left: 1 });

  // Row selection (checkboxes) — used only for bulk "Move to Trash"
  const [selectedLeadIds, setSelectedLeadIds] = useState([]);
  const [bulkTrashing, setBulkTrashing] = useState(false);

  const [userRole, setUserRole] = useState("");
  const [currentUserId, setCurrentUserId] = useState("");
  // Admin bulk "Set Manager" — attach one team manager to the selected leads
  // ("" = remove the manager). They see those leads only.
  const teamManagers = useTeamManagers(userRole === "Admin");
  const [bulkManagerId, setBulkManagerId] = useState("__none__");
  const [bulkSettingManager, setBulkSettingManager] = useState(false);
  // { leads: [...], newName } while the "already has a manager" warning is open
  const [managerReplaceConfirm, setManagerReplaceConfirm] = useState(null);
  const managerFullName = (u) => `${u?.firstName || ""} ${u?.lastName || ""}`.trim();
  const [targetLinkedLeadIds, setTargetLinkedLeadIds] = useState(new Map());

  // Filters
  const [searchQuery, setSearchQuery] = useState(initParams.get("search") || "");
  const [debouncedSearch, setDebouncedSearch] = useState(initParams.get("search") || "");
  // const [assigneeFilter, setAssigneeFilter] = useState("");
  // const [statusFilter, setStatusFilter] = useState("");
  // const [sourceFilter, setSourceFilter] = useState("");
  // const [clientTypeFilter, setClientTypeFilter] = useState("");
  const [assigneeFilter, setAssigneeFilter] = useState(
    initParams.get("assignee") || "");
  const [statusFilter, setStatusFilter] = useState(
    initParams.get("status") || ""
  );
  const [sourceFilter, setSourceFilter] = useState(
    initParams.get("source") || ""
  );
  const [clientTypeFilter, setClientTypeFilter] = useState(
    initParams.get("clientType") || ""
  );
  // const [followUpFilter, setFollowUpFilter] = useState(
  //   location.state?.followUpFilter === "missed" ? "missed" : "all"
  // );
  const [followUpFilter, setFollowUpFilter] = useState(
    initParams.get("followUp") || "all"
  );
  // General Start/End Date filter — plain createdAt range; leaving either
  // blank (or both) shows every record, same as every other filter here.
  const [dateFilterFrom, setDateFilterFrom] = useState(
    initParams.get("startDate") || ""
  );
  const [dateFilterTo, setDateFilterTo] = useState(
    initParams.get("endDate") || ""
  );

  // Store users with their IDs for assignee filter
  const [usersList, setUsersList] = useState([]);

  // Convert Deal Modal
  const [convertModalOpen, setConvertModalOpen] = useState(false);
  const [selectedLead, setSelectedLead] = useState(null);
  const [converting, setConverting] = useState(false);

  // Linked Work Modal
  const [linkedWorkModalOpen, setLinkedWorkModalOpen] = useState(false);
  const [linkedWorkData, setLinkedWorkData] = useState(null);

  const [dealData, setDealData] = useState({
    value: 0,
    currency: "USD",
    notes: "",
    stage: "Qualification",
  });

  // Inline follow-up editor state
  const dateInputRefs = useRef({});
  const [editingFollowUpId, setEditingFollowUpId] = useState(null);
  const [followUpSavingId, setFollowUpSavingId] = useState(null);
  const [openBellTooltipId, setOpenBellTooltipId] = useState(null);

  // Add Follow-up Note modal
  const [addNoteModalOpen, setAddNoteModalOpen] = useState(false);
  const [noteLead, setNoteLead] = useState(null);
  const [noteText, setNoteText] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  // Voice note upload for follow-up note
  const [audioFile, setAudioFile] = useState(null);
  const [audioFileUrl, setAudioFileUrl] = useState(null);
  const [audioFileError, setAudioFileError] = useState("");

  // Follow-up History modal
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [historyLead, setHistoryLead] = useState(null);

  const startTour = () => setIsOpen(true);
const updateFilter = (key, value, setter) => {
  setter(value);
  setCurrentPage(1);

    const params = new URLSearchParams(searchParams);

    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }

    setSearchParams(params);
  };

  // X on the filter panel: reset every filter, close the panel, and forget
  // the saved filters so they aren't restored next time.
  const clearAllFilters = () => {
    setSearchQuery("");
    setAssigneeFilter("");
    setStatusFilter("");
    setSourceFilter("");
    setClientTypeFilter("");
    setFollowUpFilter("all");
    setDateFilterFrom("");
    setDateFilterTo("");
    setActiveWorkFilter("");
    setShowFilters(false);
    setCurrentPage(1);
    try { sessionStorage.removeItem(LEADS_FILTERS_KEY); } catch { /* storage unavailable */ }
    setSearchParams({});
  };
  // user role
  useEffect(() => {
    const userData = localStorage.getItem("user");
    if (userData) {
      const user = JSON.parse(userData);
      setUserRole(user.role?.name || "");
      setCurrentUserId(user._id || user.id || "");
    }
  }, []);

  // Fetch users for assignee filter
  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const token = localStorage.getItem("token");
        // A team manager's assignee filter lists only their own team.
        const response = await axios.get(`${API_URL}/users${isTeamManager() ? "/my-team" : ""}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setUsersList(response.data.users || []);
      } catch (error) {
        console.error("Failed to fetch users:", error);
      }
    };
    fetchUsers();
  }, []);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch((prev) => {
        if (prev !== searchQuery) {
          setCurrentPage(1);
        }
        return searchQuery;
      });
    }, 500);
    return () => clearTimeout(timer);
  }, [searchQuery]);


  // currencies
  const allowedCurrencies = [
    { code: "USD", symbol: "$", name: "US Dollar" },
    { code: "EUR", symbol: "€", name: "Euro" },
    { code: "INR", symbol: "₹", name: "Indian Rupee" },
    { code: "GBP", symbol: "£", name: "British Pound" },
    { code: "JPY", symbol: "¥", name: "Japanese Yen" },
    { code: "AUD", symbol: "A$", name: "Australian Dollar" },
    { code: "CAD", symbol: "C$", name: "Canadian Dollar" },
    { code: "CHF", symbol: "CHF", name: "Swiss Franc" },
    { code: "MYR", symbol: "RM", name: "Malaysian Ringgit" },
    { code: "AED", symbol: "د.إ", name: "UAE Dirham" },
    { code: "SGD", symbol: "S$", name: "Singapore Dollar" },
    { code: "ZAR", symbol: "R", name: "South African Rand" },
    { code: "SAR", symbol: "﷼", name: "Saudi Riyal" },
  ];

  useEffect(() => {
    initSocket();
  }, []);

  // When Admin rejects a lead, it disappears from the sales person's own
  // account immediately instead of waiting for their next list refresh.
  useEffect(() => {
    if (userRole === "Admin") return;
    const socket = getSocket();
    if (!socket) return;
    const handler = ({ leadId, leadName }) => {
      setLeads((prev) => prev.filter((l) => l._id !== leadId));
      toast.info(`Lead "${leadName}" was rejected by Admin and removed from your list.`);
    };
    socket.on("lead_rejected", handler);
    return () => socket.off("lead_rejected", handler);
  }, [userRole]);

  /* ── Table column layout (Admin picks, everyone sees) ── */
  const [tableColumns, setTableColumns] = useState(DEFAULT_LEAD_TABLE_COLUMNS);
  const [showColumnsModal, setShowColumnsModal] = useState(false);
  const [savingColumns, setSavingColumns] = useState(false);

  const getColumnLabel = useCallback((key) => {
    const def = LEAD_TABLE_COLUMN_LABELS[key];
    if (!def) return key;
    return def.i18n ? t(def.i18n, { defaultValue: def.label }) : def.label;
  }, [t]);

  // Only keys this frontend knows how to render (ignores anything newer).
  const visibleTableColumns = useMemo(
    () => tableColumns.filter((c) => c.visible && LEAD_TABLE_COLUMN_LABELS[c.key]),
    [tableColumns]
  );

  useEffect(() => {
    const token = localStorage.getItem("token");
    axios
      .get(`${API_URL}/leads/table-columns`, { headers: { Authorization: `Bearer ${token}` } })
      .then(({ data }) => {
        if (Array.isArray(data?.columns)) setTableColumns(data.columns);
      })
      .catch((err) => console.error("Failed to load lead table columns:", err));
  }, []);

  // Admin saved a new layout — every open Leads page switches straight away.
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const handler = ({ columns }) => {
      if (Array.isArray(columns)) setTableColumns(columns);
    };
    socket.on("lead_columns_updated", handler);
    return () => socket.off("lead_columns_updated", handler);
  }, [userRole]);

  const saveTableColumns = async (body) => {
    setSavingColumns(true);
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.put(`${API_URL}/leads/table-columns`, body, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (Array.isArray(data?.columns)) setTableColumns(data.columns);
      setShowColumnsModal(false);
      toast.success(body.reset ? "Columns reset to default" : "Table columns updated for all users");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to save table columns");
    } finally {
      setSavingColumns(false);
    }
  };

  // When Admin converts one of the sales person's leads to a deal, reflect that
  // live: Sales sees it flip to "Converted" (it's still their lead), any other
  // non-Admin/non-Sales role loses visibility the same way getAllLead does.
  // (Also fires for the sales person's own conversions — harmless no-op there
  // since handleConvertDeal already applied the same update optimistically.)
  useEffect(() => {
    if (userRole === "Admin") return;
    const socket = getSocket();
    if (!socket) return;
    const handler = ({ leadId }) => {
      if (isSalesLike(userRole)) {
        setLeads((prev) => prev.map((l) => (l._id === leadId ? { ...l, status: "Converted" } : l)));
      } else {
        setLeads((prev) => prev.filter((l) => l._id !== leadId));
      }
    };
    socket.on("lead_converted", handler);
    return () => socket.off("lead_converted", handler);
  }, [userRole]);

  // fetch leads
  const fetchLeads = useCallback(async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("token");

      const params = new URLSearchParams({
        page: currentPage,
        limit: itemsPerPage,
      });

      // Search filter - make sure it's properly trimmed
      if (debouncedSearch && debouncedSearch.trim()) {
        params.append("search", debouncedSearch.trim());
      }

      // Status filter - send only if not empty
      if (statusFilter && statusFilter !== "") {
        params.append("status", statusFilter);
      }

      // Source filter - send only if not empty
      if (sourceFilter && sourceFilter !== "") {
        params.append("source", sourceFilter);
      }

      // client filter 
      if (clientTypeFilter && clientTypeFilter !== "") {
        params.append("clientType", clientTypeFilter);
      }

      // Assignee filter - send the user ID directly
      if (assigneeFilter && assigneeFilter !== "") {
        params.append("assignee", assigneeFilter);
      }

      // Follow-up filter
      if (followUpFilter === "missed" || followUpFilter === "completed" || followUpFilter === "today") {
        params.append("followUpStatus", followUpFilter);
      }

      // Active Linked Work Filters
      if (activeWorkFilter === "task") {
        params.append("activeTask", "true");
      }
      if (activeWorkFilter === "target") {
        params.append("activeTarget", "true");
      }

      if (dateFilterFrom) {
        params.append("start", dateFilterFrom);
      }
      if (dateFilterTo) {
        params.append("end", dateFilterTo);
      }

      console.log("Fetching leads with params:", Object.fromEntries(params));

      const { data } = await axios.get(
        `${API_URL}/leads/getAllLead?${params.toString()}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const isNew = data && !Array.isArray(data) && Array.isArray(data.leads);
      let leadsArr = isNew ? data.leads : (Array.isArray(data) ? data : []);
      let total = isNew ? data.totalLeads : leadsArr.length;
      let pages = isNew ? data.totalPages : Math.ceil(leadsArr.length / itemsPerPage);

      setLeads(leadsArr);
      setTotalLeads(total);
      setTotalPages(pages);
      setSelectedLeadIds([]);

    } catch (err) {
      console.error("Fetch leads error:", err);
      toast.error(t("leads.toast.fetchFailed"));
    } finally {
      setLoading(false);
    }
  }, [currentPage, debouncedSearch, statusFilter, sourceFilter, assigneeFilter, clientTypeFilter, followUpFilter, dateFilterFrom, dateFilterTo, itemsPerPage, activeWorkFilter, t]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  /* ── Export Leads to Excel ─────────────────────── */
  const handleExportLeads = async ({ startDate, endDate } = {}) => {
    try {
      setExporting(true);
      const token = localStorage.getItem("token");

      // The /leads/export endpoint only honors startDate/endDate — it ignores
      // status/source/assignee/etc. So instead of using it, pull the filtered
      // set from /leads/getAllLead (same endpoint the table uses, which does
      // honor all the filters), just without pagination.
      const params = new URLSearchParams({ page: 1, limit: 100000 });
      if (debouncedSearch && debouncedSearch.trim()) params.append("search", debouncedSearch.trim());
      if (statusFilter) params.append("status", statusFilter);
      if (sourceFilter) params.append("source", sourceFilter);
      if (clientTypeFilter) params.append("clientType", clientTypeFilter);
      if (assigneeFilter) params.append("assignee", assigneeFilter);
      if (followUpFilter === "missed" || followUpFilter === "completed" || followUpFilter === "today") {
        params.append("followUpStatus", followUpFilter);
      }
      
      const fromVal = startDate || dateFilterFrom;
      const toVal = endDate || dateFilterTo;
      if (fromVal) params.append("start", fromVal);
      if (toVal) params.append("end", toVal);

      const { data } = await axios.get(`${API_URL}/leads/getAllLead?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const isNew = data && !Array.isArray(data) && Array.isArray(data.leads);
      let exportRows = isNew ? data.leads : (Array.isArray(data) ? data : []);

      if (!exportRows.length) {
        toast.info("No data found for the selected criteria. There is nothing to export.");
        return;
      }

      // getAllLead returns a populated assignTo object ({firstName, lastName,
      // email, ...}), but the export column expects a plain email string —
      // flatten it here so the sheet matches what /leads/export used to produce.
      const isFollowUpExport = exportMode === "followups";

      // Same date+time format as the on-screen Follow-up History modal
      // ("Jul 15, 2026 at 01:12 PM"), so the export matches what the eye
      // icon shows exactly.
      const formatNoteStamp = (createdAt) => {
        const created = createdAt ? new Date(createdAt) : null;
        if (!created || isNaN(created.getTime())) return "";
        const datePart = created.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
        const timePart = created.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
        return `${datePart} at ${timePart}`;
      };

      const flattenedRows = isFollowUpExport
        ? exportRows.flatMap((lead) => {
          const assignee = lead.assignTo
            ? `${lead.assignTo.firstName || ""} ${lead.assignTo.lastName || ""}`.trim()
            : "";
          const notes = Array.isArray(lead.followUpNotes) ? lead.followUpNotes : [];

          if (!notes.length) {
            return [{
              leadName: lead.leadName || "",
              companyName: lead.companyName || "",
              assignTo: assignee,
              followUpDate: formatNoteStamp(lead.followUpDate),
              followUpNote: "",
            }];
          }

          return [...notes]
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
            .map((n) => ({
              leadName: lead.leadName || "",
              companyName: lead.companyName || "",
              assignTo: assignee,
              followUpDate: formatNoteStamp(n.createdAt),
              followUpNote: n.note || "",
            }));
        })
        : exportRows.map((lead) => ({
          ...lead,
          assignTo: lead.assignTo?.email || "",
        }));

      const columns = isFollowUpExport ? FOLLOWUP_EXPORT_COLUMNS : LEAD_COLUMNS;
      const filenamePrefix = isFollowUpExport ? "leads_followups" : "leads";

      await exportRowsToExcel(flattenedRows, columns, `${filenamePrefix}_${new Date().toISOString().slice(0, 10)}.xlsx`, isFollowUpExport ? "Follow-ups" : "Leads");
      toast.success(
        isFollowUpExport
          ? `Exported ${flattenedRows.length} follow-up entr${flattenedRows.length === 1 ? "y" : "ies"} for ${exportRows.length} lead(s)`
          : `Exported ${exportRows.length} lead(s)`
      );
      setShowExportModal(false);
      setExportStartDate("");
      setExportEndDate("");
      setExportMode("all");
    } catch (err) {
      console.error("Export leads error:", err);
      toast.error("Failed to export leads");
    } finally {
      setExporting(false);
    }
  };

  /* ── Download Leads Import Template ─────────────────────── */
  const handleDownloadTemplate = () => {
    downloadExcelTemplate(LEAD_COLUMNS, "leads_import_template.xlsx", "Leads Template");
  };

  /* ── Import Leads from Excel ─────────────────────── */
  const handleImportButtonClick = () => {
    importFileInputRef.current?.click();
  };

  // Admin import of a file that already has assignees waits here until they
  // pick "as per the file" or "use the rotation" (ImportAssignModeDialog).
  const [pendingLeadImport, setPendingLeadImport] = useState(null); // { rows, filledCount }

  const sendLeadImport = async (rows, assignMode) => {
    try {
      setImporting(true);
      const token = localStorage.getItem("token");
      const { data } = await axios.post(
        `${API_URL}/leads/bulk-import`,
        { leads: rows, assignMode },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (data.created > 0) {
        const a = data.assignment;
        const how = a
          ? ` — ${[a.fromFile && `${a.fromFile} as per file`, a.fromRotation && `${a.fromRotation} by rotation`, a.unassigned && `${a.unassigned} unassigned`].filter(Boolean).join(", ")}`
          : "";
        toast.success(`Imported ${data.created} lead(s)${data.failed ? `, ${data.failed} failed` : ""}${how}`);
      }
      if (data.failed > 0) {
        console.warn("Lead import errors:", data.errors);
        toast.error(`${data.failed} row(s) failed — see console for details`);
      }
      fetchLeads();
    } catch (err) {
      console.error("Import leads error:", err);
      toast.error(err.response?.data?.message || "Failed to import leads");
    } finally {
      setImporting(false);
    }
  };

  const handleImportFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file later
    if (!file) return;

    let rows;
    try {
      setImporting(true);
      rows = await parseExcelFile(file, LEAD_COLUMNS);
    } catch (err) {
      console.error("Import leads error:", err);
      toast.error("Couldn't read that file");
      setImporting(false);
      return;
    }
    setImporting(false);
    if (!rows.length) {
      toast.error("No rows found in the uploaded file");
      return;
    }

    // Only the Admin's and a team manager's import use the Assign To column (a
    // Sales-type user's import is always assigned to themselves), so only ask them.
    const filledCount = rows.filter((r) => String(r.assignTo || "").trim()).length;
    if ((userRole === "Admin" || isTeamManager()) && filledCount > 0) {
      setPendingLeadImport({ rows, filledCount });
      return;
    }
    await sendLeadImport(rows, "rotation");
  };

  // Fetch target-linked lead IDs for sales users
  useEffect(() => {
    const userData = localStorage.getItem("user");
    const role = userData ? (JSON.parse(userData)?.role?.name || "") : "";
    if (role === "Admin") return;
    const token = localStorage.getItem("token");
    const tenantSlugVal = window.location.pathname.split("/")[1];
    const si = import.meta.env.VITE_SI_URI || "http://localhost:5000";
    axios.get(`${si}/${tenantSlugVal}/api/targets/my`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => {
        const map = new Map();
        (r.data || []).forEach(t => (t.linkedLeads || []).forEach(l => {
          map.set(String(l._id || l), { startDate: t.startDate, endDate: t.endDate, assignedAt: t.createdAt });
        }));
        setTargetLinkedLeadIds(map);
      })
      .catch(() => { });
  }, []);

  // Pagination helpers
  const goToPage = (page) => {
    if (page < 1 || page > totalPages) return;
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleMenuToggle = (leadId, e) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const menuHeight = 120;
    const viewportHeight = window.innerHeight;

    let top = rect.bottom + 4; // Use fixed positioning instead of absolute for portal
    let left = rect.right - 208; // 208px is w-52. Align right edge of menu with right edge of button.

    if (top + menuHeight > viewportHeight) {
      top = rect.top - menuHeight - 4;
    }

    // Ensure it doesn't go off the left side of screen
    if (left < 10) left = 10;

    setMenuPosition({ top, left });
    setMenuOpen(menuOpen === leadId ? null : leadId);
  };

  const handleEdit = (leadId) => {
    navigate(`/${tenantSlug}/createleads?id=${leadId}`);
    setMenuOpen(null);
  };

  // Reject and move-to-Cold both open LeadLossModal so a real reason is
  // picked from the dropdown — Loss Analytics groups by that reason.
  const handleRejectClick = (lead) => {
    setLeadToReject({ id: lead._id || lead.id, name: lead.leadName, isDowngrade: !!lead.isDowngrade });
    setRejectReason("");
    setShowRejectModal(true);
    setMenuOpen(null);
  };

  const handleRejectSubmit = async (lossData) => {
    if (!leadToReject) return;
    setRejecting(true);
    try {
      const token = localStorage.getItem("token");
      if (leadToReject.isDowngrade) {
        await axios.put(
          `${API_URL}/leads/updateLead/${leadToReject.id}`,
          { status: "Cold", rejectionReason: lossData.customReason || lossData.reason },
          { headers: { Authorization: `Bearer ${token}` } }
        );
        toast.success("Lead downgraded to Cold");
      } else {
        await axios.patch(
          `${API_URL}/leads/${leadToReject.id}/reject`,
          { reason: lossData.reason, customReason: lossData.customReason },
          { headers: { Authorization: `Bearer ${token}` } }
        );
        toast.success("Lead rejected");
      }
      setShowRejectModal(false);
      setLeadToReject(null);
      setRejectReason("");
      setPipelineTrigger((prev) => prev + 1);
      fetchLeads();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to reject lead");
    } finally {
      setRejecting(false);
    }
  };

  const handleTrashClick = async (lead) => {
    setMenuOpen(null);
    if (!window.confirm("Are you sure you want to move this lead to trash?")) return;

    try {
      const token = localStorage.getItem("token");
      await axios.patch(
        `${API_URL}/leads/${lead._id}/trash`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success("Lead moved to trash");
      setLeads((prev) => prev.filter((l) => l._id !== lead._id));
      setSelectedLeadIds((prev) => prev.filter((id) => id !== lead._id));
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to move lead to trash");
    }
  };

  /* ── Sticky horizontal scrollbar ──
     The table's own scrollbar sits at the very bottom of the table, so with
     many rows the user had to scroll all the way down to reach it. Instead
     its own bar is hidden and a copy is pinned to the bottom of the screen
     (sticky) while the table is in view; both stay in sync. */
  const stickyScrollRef = useRef(null);
  const tableBoxRef = useRef(null);
  const tableResizeObserverRef = useRef(null);
  const [tableScrollWidth, setTableScrollWidth] = useState(0);
  const [tableHasOverflow, setTableHasOverflow] = useState(false);

  const syncScrollLeft = (from, to) => {
    if (from && to && Math.abs(to.scrollLeft - from.scrollLeft) > 1) to.scrollLeft = from.scrollLeft;
  };

  // Callback ref: the table box mounts/unmounts with table ↔ pipeline view.
  const setTableBoxRef = useCallback((node) => {
    tableResizeObserverRef.current?.disconnect();
    tableResizeObserverRef.current = null;
    tableBoxRef.current = node;
    if (!node) return;
    const measure = () => {
      setTableScrollWidth(node.scrollWidth);
      setTableHasOverflow(node.scrollWidth > node.clientWidth + 1);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    if (node.firstElementChild) observer.observe(node.firstElementChild); // the <table>: columns/rows change its width
    tableResizeObserverRef.current = observer;
  }, []);

  useEffect(() => () => tableResizeObserverRef.current?.disconnect(), []);

  // When the sticky bar (re)appears, start it at the table's current position.
  useEffect(() => {
    if (tableHasOverflow) syncScrollLeft(tableBoxRef.current, stickyScrollRef.current);
  }, [tableHasOverflow]);

  // Checkbox selection helpers — selection is scoped to the current page's rows
  const isAllOnPageSelected =
    leads.length > 0 && leads.every((l) => selectedLeadIds.includes(l._id));

  const toggleSelectAllOnPage = () => {
    if (isAllOnPageSelected) {
      setSelectedLeadIds((prev) => prev.filter((id) => !leads.some((l) => l._id === id)));
    } else {
      setSelectedLeadIds((prev) => [...new Set([...prev, ...leads.map((l) => l._id)])]);
    }
  };

  const toggleSelectLead = (leadId) => {
    setSelectedLeadIds((prev) =>
      prev.includes(leadId) ? prev.filter((id) => id !== leadId) : [...prev, leadId]
    );
  };

  // "Apply" — a lead can have only one manager, so if any selected lead
  // already has a different one, show the in-app warning dialog first.
  const handleBulkSetManager = () => {
    if (!selectedLeadIds.length || bulkManagerId === "__none__") return;
    const manager = bulkManagerId === "__remove__" ? null : bulkManagerId;
    if (manager) {
      const alreadyManaged = leads.filter(
        (l) => selectedLeadIds.includes(l._id) && l.manager &&
          String(l.manager._id || l.manager) !== String(manager)
      );
      if (alreadyManaged.length) {
        setManagerReplaceConfirm({
          leads: alreadyManaged,
          newName: managerFullName(teamManagers.find((m) => m._id === manager)) || "the selected manager",
        });
        return;
      }
    }
    applyBulkManager();
  };

  const applyBulkManager = async () => {
    setManagerReplaceConfirm(null);
    if (!selectedLeadIds.length || bulkManagerId === "__none__") return;
    const manager = bulkManagerId === "__remove__" ? null : bulkManagerId;
    setBulkSettingManager(true);
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.post(
        `${API_URL}/leads/bulk-manager`,
        { ids: selectedLeadIds, manager },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const managerObj = manager ? teamManagers.find((m) => m._id === manager) || { _id: manager } : null;
      setLeads((prev) => prev.map((l) => (selectedLeadIds.includes(l._id) ? { ...l, manager: managerObj } : l)));
      toast.success(data?.message || "Manager updated");
      setSelectedLeadIds([]);
      setBulkManagerId("__none__");
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to set manager");
    } finally {
      setBulkSettingManager(false);
    }
  };

  const handleBulkTrash = async () => {
    if (!selectedLeadIds.length) return;
    if (!window.confirm(`Are you sure you want to move ${selectedLeadIds.length} lead(s) to trash?`)) return;

    setBulkTrashing(true);
    try {
      const token = localStorage.getItem("token");
      await Promise.all(
        selectedLeadIds.map((id) =>
          axios.patch(`${API_URL}/leads/${id}/trash`, {}, { headers: { Authorization: `Bearer ${token}` } })
        )
      );
      toast.success(`${selectedLeadIds.length} lead(s) moved to trash`);
      setLeads((prev) => prev.filter((l) => !selectedLeadIds.includes(l._id)));
      setSelectedLeadIds([]);
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to move leads to trash");
    } finally {
      setBulkTrashing(false);
    }
  };

  // Convert Modal
  const openConvertModal = (lead) => {
    setSelectedLead(lead);
    setDealData({
      value: lead.value || 0,
      currency: lead.currency || "USD",
      notes: lead.notes || "",
      stage: "Qualification",
    });
    setConvertModalOpen(true);
    setMenuOpen(null);
  };

  const handleDealFieldChange = (field, value) => {
    setDealData((prev) => ({ ...prev, [field]: value }));
  };

  const handleConvertDeal = async () => {
    if (!selectedLead) return;

    try {
      setConverting(true);
      const token = localStorage.getItem("token");
      const toastId = toast.loading(t("leads.toast.convertingLoad"));

      const response = await axios.patch(
        `${API_URL}/leads/${selectedLead._id}/convert`,
        { ...dealData },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      toast.update(toastId, {
        render: response.data.message || t("leads.toast.convertingLoad"),
        type: "success",
        isLoading: false,
        autoClose: 3000,
      });

      // The lead always keeps a "Converted" copy server-side. Admin sees every
      // conversion; a Sales user sees it too, but only for their own leads
      // (getAllLead already scopes non-Admins to leads assigned to them).
      if (userRole === "Admin" || isSalesLike(userRole) || isTeamManager()) {
        setLeads((prev) => prev.map((l) => (l._id === selectedLead._id ? { ...l, status: "Converted" } : l)));
      } else {
        setLeads((prev) => prev.filter((l) => l._id !== selectedLead._id));
      }
      setConvertModalOpen(false);
      setSelectedLead(null);
      setPipelineTrigger((prev) => prev + 1);
      fetchLeads();

    } catch (err) {
      toast.dismiss();
      console.error("Conversion error:", err);
      toast.error(err.response?.data?.message || t("leads.toast.convertFailed"));
    } finally {
      setConverting(false);
    }
  };

  // A follow-up is "missed" only once its calendar day has fully passed
  // (today's follow-ups are never "missed" yet), the lead is still open,
  // and no follow-up note has been logged for it yet.
  const isFollowUpMissed = (lead) => {
    if (!lead.followUpDate) return false;
    if (lead.status === "Converted" || lead.status === "Junk") return false;
    const followUpDay = new Date(lead.followUpDate);
    followUpDay.setHours(0, 0, 0, 0);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const isPastDue = followUpDay < today;
    const hasNotes = Array.isArray(lead.followUpNotes) && lead.followUpNotes.length > 0;
    return isPastDue && !hasNotes;
  };

  const formatDate = (dateString) => {
    if (!dateString) return "-";
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const toDateInputValue = (dateString) => {
    if (!dateString) return "";
    const d = new Date(dateString);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
      .toISOString()
      .split("T")[0];
  };

  const updateFollowUpDateInline = async (leadId, newDate) => {
    if (!newDate) return;

    try {
      setFollowUpSavingId(leadId);
      const token = localStorage.getItem("token");

      await axios.patch(
        `${API_URL}/leads/${leadId}/followup`,
        { followUpDate: newDate },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setLeads((prev) =>
        prev.map((l) => (l._id === leadId ? { ...l, followUpDate: newDate } : l))
      );

      toast.success(t("leads.toast.followUpSuccess"));
      setPipelineTrigger((prev) => prev + 1);
    } catch (err) {
      console.error("Follow-up update error:", err);
      toast.error(err.response?.data?.message || t("leads.toast.followUpFailed"));
    } finally {
      setFollowUpSavingId(null);
      setEditingFollowUpId(null);
    }
  };

  const openFollowUpPicker = (leadId) => {
    setEditingFollowUpId(leadId);

    setTimeout(() => {
      const el = dateInputRefs.current[leadId];
      if (!el) return;

      el.focus();
      el.click();

      if (typeof el.showPicker === "function") {
        el.showPicker();
      }
    }, 0);
  };

  const discardAudioFile = () => {
    setAudioFileUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setAudioFile(null);
    setAudioFileError("");
  };

  const openAddNoteModal = (lead) => {
    setNoteLead(lead);
    setNoteText("");
    discardAudioFile();
    setAddNoteModalOpen(true);
    setMenuOpen(null);
  };

  const closeAddNoteModal = () => {
    setAddNoteModalOpen(false);
    setNoteLead(null);
    setNoteText("");
    discardAudioFile();
  };

  const handleAudioFileChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file later
    if (!file) return;

    setAudioFileError("");
    const mime = guessAudioMime(file.name);
    if (!file.type.startsWith("audio/") && mime === "application/octet-stream") {
      setAudioFileError("Please choose an audio file");
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setAudioFileError("Audio file must be under 20MB");
      return;
    }

    setAudioFileUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      // Re-wrap with the extension-derived mime so the preview player isn't
      // stuck with a wrong/generic type the browser guessed from the name.
      return URL.createObjectURL(new Blob([file], { type: mime || file.type }));
    });
    setAudioFile(file);
  };

  const handleAddFollowUpNote = async () => {
    if (!noteText.trim() || !noteLead) return;

    try {
      setSavingNote(true);
      const token = localStorage.getItem("token");

      let payload;
      if (audioFile) {
        payload = new FormData();
        payload.append("note", noteText.trim());
        payload.append("audio", audioFile);
      } else {
        payload = { note: noteText.trim() };
      }

      const res = await axios.post(
        `${API_URL}/leads/${noteLead._id}/followup-notes`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setLeads((prev) =>
        prev.map((l) =>
          l._id === noteLead._id ? { ...l, followUpNotes: res.data.lead.followUpNotes } : l
        )
      );

      toast.success("Follow-up note added");
      closeAddNoteModal();
      setPipelineTrigger((prev) => prev + 1);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to add follow-up note");
    } finally {
      setSavingNote(false);
    }
  };

  const openHistoryModal = (lead) => {
    setHistoryLead(lead);
    setHistoryModalOpen(true);
  };

  const handleStatusChange = async (leadId, newStatus) => {
    const lead = leads.find(l => l._id === leadId);
    if (newStatus === "Cold" && lead && lead.status !== "Cold") {
      handleRejectClick({ ...lead, isDowngrade: true });
      return;
    }

    try {
      const token = localStorage.getItem("token");

      const res = await axios.patch(
        `${API_URL}/leads/${leadId}/status`,
        { status: newStatus },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (res.status === 200) {
        setLeads((prev) =>
          prev.map((l) => (l._id === leadId ? { ...l, status: newStatus } : l))
        );
        toast.success(t("leads.toast.statusSuccess"));
        setPipelineTrigger((prev) => prev + 1);
      }
    } catch (error) {
      toast.error(t("leads.toast.statusFailed"));
    }
  };

  const statusClasses = {
    New: "bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100",
    Hot: "bg-red-50 text-red-700 border-red-200 hover:bg-red-100",
    Warm: "bg-yellow-50 text-yellow-700 border-yellow-200 hover:bg-yellow-100",
    Cold: "bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100",
    Junk: "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100",
    Converted: "bg-green-50 text-green-700 border-green-200 hover:bg-green-100",
  };

  const getStatusSelectClass = (status) => {
    return `w-full px-3 py-1.5 rounded-full text-xs font-medium border transition-all duration-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-offset-1 ${statusClasses[status] ||
      "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"
      } ${status === "New"
        ? "focus:ring-indigo-300"
        : status === "Hot"
          ? "focus:ring-red-300"
          : status === "Warm"
            ? "focus:ring-yellow-300"
            : status === "Cold"
              ? "focus:ring-blue-300"
              : status === "Junk"
                ? "focus:ring-gray-300"
                : "focus:ring-green-300"
      }`;
  };

  // One <td> per configurable column (see DEFAULT_LEAD_TABLE_COLUMNS). The
  // locked columns (checkbox, Lead Name, Actions) are rendered inline in the
  // table body and never go through here.
  const renderLeadCell = (key, lead, { isDisabled, isActiveDisabled }) => {
    if (LEAD_TEXT_COLUMNS.has(key)) {
      const value = lead[key];
      return (
        <td key={key} className="px-4 py-3 text-sm text-gray-700">
          {value !== undefined && value !== null && value !== "" ? String(value) : "-"}
        </td>
      );
    }

    if (LEAD_LONG_TEXT_COLUMNS.has(key)) {
      const value = lead[key];
      return (
        <td key={key} className="px-4 py-3 text-sm text-gray-700">
          {value ? (
            <span className="block max-w-[220px] truncate" title={value}>{value}</span>
          ) : "-"}
        </td>
      );
    }

    switch (key) {
      case "phoneNumber":
        return (
          <td key={key} className="px-4 py-3 text-sm text-gray-700">
            {lead.phoneNumber ? (
              <a
                href={`tel:${lead.phoneNumber.startsWith("+") ? lead.phoneNumber : `+${lead.phoneNumber}`}`}
                className="text-blue-600 hover:underline font-medium"
                onClick={(e) => e.stopPropagation()}
              >
                {lead.phoneNumber.startsWith("+") ? lead.phoneNumber : `+${lead.phoneNumber}`}
              </a>
            ) : (
              "-"
            )}
          </td>
        );

      case "status":
        return (
          <td key={key} className="px-4 py-3">
            {lead.status === "Rejected" ? (
              <span
                className="text-xs px-3 py-1.5 rounded-full font-medium bg-red-50 text-red-700 border border-red-200 cursor-default pointer-events-auto inline-block"
                onMouseEnter={(e) => lead.rejectionReason && handleRejectionHover(lead, e)}
                onMouseLeave={handleRejectionLeave}
              >
                Rejected
              </span>
            ) : lead.status === "Converted" ? (
              <span className="text-xs px-3 py-1.5 rounded-full font-medium bg-green-50 text-green-700 border border-green-200">
                Converted
              </span>
            ) : (
              <select
                value={lead.status}
                disabled={isDisabled}
                onChange={(e) =>
                  handleStatusChange(lead._id, e.target.value)
                }
                className={`${getStatusSelectClass(lead.status)} ${isDisabled ? "cursor-not-allowed opacity-70" : ""}`}
              >
                <option value="New">New</option>
                <option value="Hot">Hot</option>
                <option value="Warm">Warm</option>
                <option value="Cold">Cold</option>
                <option value="Junk">Junk</option>
              </select>
            )}
          </td>
        );

      case "assignTo":
        return (
          <td key={key} className="px-4 py-3 text-sm text-gray-700">
            {lead.assignTo && typeof lead.assignTo === "object"
              ? `${lead.assignTo.firstName || ""} ${lead.assignTo.lastName || ""}`.trim() || "-"
              : "-"}
            {/* Team manager the Admin attached to just this lead */}
            {lead.manager?.firstName && (userRole === "Admin" || isTeamManager()) && (
              <span
                className="mt-1 flex w-fit items-center gap-1 rounded bg-indigo-50 px-1.5 py-0.5 text-xs font-medium text-indigo-700"
                title="Manager attached to this lead"
              >
                <Users className="h-3 w-3" />
                Manager: {`${lead.manager.firstName} ${lead.manager.lastName || ""}`.trim()}
              </span>
            )}
          </td>
        );

      case "createdAt":
        return <td key={key} className="px-4 py-3 text-sm text-gray-700">{formatDate(lead.createdAt)}</td>;

      case "followUpDate":
        return (
          <td key={key} className="px-4 py-3 text-sm text-gray-700">
            <div className="relative flex items-center gap-2">
              <button
                type="button"
                onClick={() => !isActiveDisabled && openFollowUpPicker(lead._id)}
                className={`inline-flex items-center gap-2 px-2 py-1 rounded-md transition ${isActiveDisabled ? "cursor-not-allowed" : "hover:bg-gray-100"}`}
                title={isActiveDisabled ? "Disabled pending admin reassignment" : "Click to update follow-up date"}
                disabled={followUpSavingId === lead._id || isActiveDisabled}
              >
                <Calendar className="w-4 h-4 text-gray-500" />
                <span className="text-sm">
                  {followUpSavingId === lead._id
                    ? t("leads.table.saving")
                    : formatDate(lead.followUpDate)}
                </span>
              </button>

              {isFollowUpMissed(lead) && (
                <span className="px-1.5 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-600 border border-red-200 whitespace-nowrap">
                  Missed
                </span>
              )}

              {editingFollowUpId === lead._id && (
                <input
                  ref={(el) => (dateInputRefs.current[lead._id] = el)}
                  type="date"
                  defaultValue={toDateInputValue(lead.followUpDate)}
                  className="absolute left-0 top-0 w-0 h-0 opacity-0"
                  onChange={(e) => updateFollowUpDateInline(lead._id, e.target.value)}
                  onBlur={() => setEditingFollowUpId(null)}
                />
              )}
            </div>
          </td>
        );

      case "history":
        return (
          <td key={key} className="px-4 py-3 text-center">
            <button
              type="button"
              onClick={() => openHistoryModal(lead)}
              // pointer-events-auto: history stays viewable on rejected (disabled) rows
              className={`pointer-events-auto inline-flex items-center justify-center p-2 rounded-lg hover:bg-gray-100 transition-colors ${isFollowUpMissed(lead) ? "text-red-500 hover:text-red-600" : "text-gray-500 hover:text-blue-600"
                }`}
              title={isFollowUpMissed(lead) ? "Missed follow-up — view history" : "View follow-up history"}
            >
              <Eye className="w-4 h-4" />
            </button>
          </td>
        );

      default:
        return <td key={key} className="px-4 py-3 text-sm text-gray-700">-</td>;
    }
  };

  useEffect(() => {
    const handleClickOutside = () => setMenuOpen(null);
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, []);

  useEffect(() => {
    const handleExportMenuClickOutside = (e) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target)) {
        setExportMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleExportMenuClickOutside);
    return () => document.removeEventListener("mousedown", handleExportMenuClickOutside);
  }, []);

  const firstItem = totalLeads === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;
  const lastItem = Math.min(currentPage * itemsPerPage, totalLeads);

  if (loading && leads.length === 0) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500" />
      </div>
    );
  }

  return (
    <div className="p-6">

      {/* Page Title */}
      <div className="mb-5">
        <h1 className="text-gray-900  flex items-center gap-3"> <Users /> Leads </h1>
        <p className="text-base text-slate-600 mt-1">Manage and track your potential customers</p>
      </div>

      {/* Compact Toolbar Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between bg-white border-b border-gray-200 px-6 py-3 mb-4 shadow-sm rounded-t-lg">
        {/* Left Side: Filter Dropdown Button */}
        <div className="flex items-center gap-3">
          <div className="relative">
            <button
              onClick={() => {
                const next = !showFilters;
                setShowFilters(next);
                const params = new URLSearchParams(searchParams);
                if (next) params.set("showFilters", "true");
                else params.delete("showFilters");
                setSearchParams(params);
              }}
              className="flex items-center gap-2 px-3 py-1.5 text-gray-700 hover:bg-gray-100 rounded-md font-medium text-sm transition-colors border border-gray-200 bg-white"
            >
              <Filter className="w-4 h-4" />
              <span>Leads Filter</span>
              <ChevronDown className={`w-4 h-4 transition-transform ${showFilters ? "rotate-180" : ""}`} />
            </button>
          </div>
        </div>

        {/* Right Side: Actions */}
        <div className="flex flex-wrap items-center gap-2 mt-3 md:mt-0">
          <button
            onClick={startTour}
            className="text-gray-500 hover:text-gray-700 p-1.5 rounded-md hover:bg-gray-100 transition-colors"
            title="Take Tour"
          >
            <Eye className="w-4 h-4" />
          </button>

          {/* Rejected Leads page — same roles the /leads/rejected API allows */}
          {(userRole === "Admin" || isSalesLike(userRole) || isTeamManager()) && (
            <button
              onClick={() => navigate(`/${tenantSlug}/leads/rejected`)}
              className="text-red-500 hover:text-red-700 p-1.5 rounded-md hover:bg-red-50 transition-colors"
              title="View Rejected Leads"
            >
              <Ban className="w-4 h-4" />
            </button>
          )}

          {/* Same check as the createleads route guard, so the button never leads to a redirect */}
          {hasRolePermission("create_lead") && (
            <button
              className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-md text-sm font-medium shadow-sm flex items-center gap-2"
              onClick={() => navigate(`/${tenantSlug}/createleads`)}
            >
              <Plus className="w-4 h-4" /> {t("leads.buttons.createLead")}
            </button>
          )}

          {userRole === "Admin" && viewMode === "table" && (
            <button
              onClick={() => setShowColumnsModal(true)}
              className="bg-gray-200 hover:bg-gray-300 text-gray-700 px-3 py-2 rounded-lg text-sm font-medium flex items-center gap-2"
              title="Choose which columns every user sees in the leads table"
            >
              <Columns3 className="w-4 h-4" /> Columns
            </button>
          )}

          <div className="flex items-center bg-gray-100 rounded-md p-0.5 border border-gray-200">
            <button
              onClick={() => setViewMode("table")}
              className={`p-1 rounded transition-colors ${viewMode === "table" ? "bg-white text-blue-600 shadow-sm" : "text-gray-500 hover:text-gray-700"}`}
              title="Table View"
            >
              <List className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode("pipeline")}
              className={`p-1 rounded transition-colors ${viewMode === "pipeline" ? "bg-white text-blue-600 shadow-sm" : "text-gray-500 hover:text-gray-700"}`}
              title="Pipeline View"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>

          {(userRole === "Admin" || isSalesLike(userRole) || isTeamManager()) && canUseDataTools() && (
            <>
              <input
                ref={importFileInputRef}
                type="file"
                accept=".xlsx,.xls"
                onChange={handleImportFileChange}
                className="hidden"
              />
              <button
                onClick={handleDownloadTemplate}
                className="bg-gray-200 hover:bg-gray-300 text-gray-700 px-3 py-2 rounded-lg text-sm font-medium flex items-center gap-2"
                title="Download an Excel template with all required columns"
              >
                <FileSpreadsheet className="w-4 h-4" /> Download Template
              </button>
              <button
                onClick={handleImportButtonClick}
                disabled={importing}
                className="bg-gray-200 hover:bg-gray-300 text-gray-700 px-3 py-2 rounded-lg text-sm font-medium flex items-center gap-2 disabled:opacity-60"
              >
                <Download className="w-4 h-4" /> {importing ? "Importing..." : "Import"}
              </button>
              <div className="relative inline-block text-left" ref={exportMenuRef}>
                <button
                  onClick={() => setExportMenuOpen((prev) => !prev)}
                  disabled={exporting}
                  className="bg-gray-200 hover:bg-gray-300 text-gray-700 px-3 py-2 rounded-lg text-sm font-medium flex items-center gap-2 disabled:opacity-60"
                >
                  <Upload className="w-4 h-4" /> {exporting ? "Exporting..." : "Export"}
                </button>

                {exportMenuOpen && (
                  <div className="absolute right-0 z-20 mt-1 w-52 bg-white rounded-lg shadow-xl border border-gray-200 py-1">
                    <button
                      onClick={() => {
                        setExportMode("all");
                        setExportMenuOpen(false);
                        setShowExportModal(true);
                      }}
                      className="flex items-center w-full px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 whitespace-nowrap"
                    >
                      <Download className="w-4 h-4 mr-2" /> Export All
                    </button>
                    <button
                      onClick={() => {
                        setExportMode("followups");
                        setExportMenuOpen(false);
                        setShowExportModal(true);
                      }}
                      className="flex items-center w-full px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 whitespace-nowrap"
                    >
                      <MessageSquarePlus className="w-4 h-4 mr-2" /> Export Follow-ups
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Collapsible Filters */}
      {showFilters && (
        <div className="mb-6 bg-white border border-gray-200 rounded-lg p-4 shadow-sm animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex justify-end -mt-1 mb-2">
            <button
              type="button"
              onClick={clearAllFilters}
              title="Clear all filters and close"
              aria-label="Clear all filters and close"
              className="p-1 rounded-md text-gray-500 hover:text-gray-800 hover:bg-gray-100 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 tour-filters">
            <div className="relative w-full tour-search">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
              <input
                type="text"
                placeholder={t("leads.filters.searchPlaceholder")}
                value={searchQuery}
                onChange={(e) => {
                  const value = e.target.value;
                  setSearchQuery(value);
                  // Page reset is handled by the debounce effect.
                  const params = new URLSearchParams(searchParams);
                  if (value) params.set("search", value);
                  else params.delete("search");
                  setSearchParams(params);
                }}
                className="w-11/12 md:w-full mx-auto pl-10 pr-4 py-2 border border-gray-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 block text-sm"
              />
            </div>

            {(userRole === "Admin" || isTeamManager()) && (
              <div>
                <select
                  value={assigneeFilter}
                  // onChange={(e) => setAssigneeFilter(e.target.value)}
                  onChange={(e) =>
                    updateFilter("assignee", e.target.value, setAssigneeFilter)
                  }
                  className="w-11/12 md:w-full mx-auto p-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white block text-sm"
                >
                  <option value="">{t("leads.filters.allAssignees")}</option>
                  {usersList.map((user) => (
                    <option key={user._id} value={user._id}>
                      {user.firstName} {user.lastName}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <select
                value={statusFilter}
                // onChange={(e) => setStatusFilter(e.target.value)}
                onChange={(e) =>
                  updateFilter("status", e.target.value, setStatusFilter)
                }
                className="w-11/12 md:w-full mx-auto p-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white block text-sm"
              >
                <option value="">{t("leads.filters.allStatus")}</option>
                <option value="Hot">{t("leads.status.hot")}</option>
                <option value="Warm">{t("leads.status.warm")}</option>
                <option value="Cold">{t("leads.status.cold")}</option>
                <option value="Junk">{t("leads.status.junk")}</option>
                <option value="Converted">{t("leads.status.converted")}</option>
                <option value="Rejected">{t("leads.status.rejected")}</option>
              </select>
            </div>

            <div>
              <select
                value={sourceFilter}
                // onChange={(e) => setSourceFilter(e.target.value)}
                onChange={(e) =>
                  updateFilter("source", e.target.value, setSourceFilter)
                }
                className="w-11/12 md:w-full mx-auto p-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white block text-sm"
              >
                <option value="">{t("leads.filters.allSources")}</option>
                <option value="Website">{t("leads.source.website")}</option>
                <option value="Referral">{t("leads.source.referral")}</option>
                <option value="Social Media">{t("leads.source.socialMedia")}</option>
                <option value="Email">{t("leads.source.email")}</option>
                <option value="Phone">{t("leads.source.phone")}</option>
                <option value="Other">{t("leads.source.other")}</option>
              </select>
            </div>

            <div>
              <select
                value={clientTypeFilter}
                // onChange={(e) => setClientTypeFilter(e.target.value)}
                onChange={(e) =>
                  updateFilter("clientType", e.target.value, setClientTypeFilter)
                }
                className="w-11/12 md:w-full mx-auto p-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white block text-sm"
              >
                <option value="">{t("leads.filters.allClientTypes")}</option>
                <option value="B2B">B2B</option>
                <option value="B2C">B2C</option>
              </select>
            </div>

            <div>
              <select
                value={followUpFilter}
                // onChange={(e) => setFollowUpFilter(e.target.value)}
                onChange={(e) => {
                  const value = e.target.value;

                  setFollowUpFilter(value);

                  const params = new URLSearchParams(searchParams);

                  if (value === "all") {
                    params.delete("followUp"); // don't store the default value
                  } else {
                    params.set("followUp", value);
                  }

                  setSearchParams(params);
                }}
                className="w-11/12 md:w-full mx-auto p-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white block text-sm"
              >
                <option value="all">All Follow-ups</option>
                <option value="today">Today's Follow-ups</option>
                <option value="completed">Completed Follow-ups</option>
                <option value="missed">Missed Follow-ups</option>
              </select>
            </div>

            {/* General Date Range filter */}
            <div className="col-span-1 md:col-span-2 flex items-center gap-2 w-full">
              <input
                type="date"
                value={dateFilterFrom}
                onChange={(e) => updateFilter("startDate", e.target.value, setDateFilterFrom)}
                onKeyDown={(e) => e.preventDefault()}
                max={dateFilterTo || undefined}
                title="Start Date"
                className="border border-gray-200 rounded-lg px-3 py-2 bg-white text-sm w-full flex-1 min-w-[110px] focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <span className="text-gray-400 text-sm flex-shrink-0">to</span>
              <input
                type="date"
                value={dateFilterTo}
                onChange={(e) => updateFilter("endDate", e.target.value, setDateFilterTo)}
                onKeyDown={(e) => e.preventDefault()}
                min={dateFilterFrom || undefined}
                title="End Date"
                className="border border-gray-200 rounded-lg px-3 py-2 bg-white text-sm w-full flex-1 min-w-[110px] focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {(dateFilterFrom || dateFilterTo) && (
                <button
                  type="button"
                  onClick={() => {
                    updateFilter("startDate", "", setDateFilterFrom);
                    updateFilter("endDate", "", setDateFilterTo);
                  }}
                  className="text-gray-400 hover:text-gray-600 flex-shrink-0"
                  title="Clear date filter"
                >
                  <X size={16} />
                </button>
              )}
            </div>

            {/* Active Linked Work Filters */}
            {viewMode !== "pipeline" && (
              <div className="col-span-1 md:col-span-2 flex items-center w-full">
                <select
                  value={activeWorkFilter}
                  // onChange={(e) => setActiveWorkFilter(e.target.value)}
                  onChange={(e) => updateFilter("activeWork", e.target.value, setActiveWorkFilter)}
                  className="w-11/12 md:w-full mx-auto p-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white block text-sm h-10"
                >
                  <option value="">All Linked Work</option>
                  <option value="task">Active Task</option>
                  <option value="target">Active Target</option>
                </select>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Content Area: Conditional Table or Pipeline View */}
      {viewMode === "pipeline" ? (
        <LeadsPipelineView
          filters={{
            search: debouncedSearch,
            status: statusFilter,
            source: sourceFilter,
            clientType: clientTypeFilter,
            assignee: assigneeFilter,
            followUpStatus: followUpFilter,
            startDate: dateFilterFrom,
            endDate: dateFilterTo
          }}
          onRejectClick={handleRejectClick}
          onTrashClick={isTeamManager() ? undefined : handleTrashClick}
          onConvertClick={openConvertModal}
          onEditClick={handleEdit}
          onLinkedWorkClick={(data) => {
            setLinkedWorkData(data);
            setLinkedWorkModalOpen(true);
          }}
          userRole={userRole}
          userId={currentUserId}
          onAddNoteClick={openAddNoteModal}
          onViewHistoryClick={openHistoryModal}
          onFollowUpClick={openFollowUpPicker}
          editingFollowUpId={editingFollowUpId}
          setEditingFollowUpId={setEditingFollowUpId}
          updateFollowUpDateInline={updateFollowUpDateInline}
          followUpSavingId={followUpSavingId}
          onLeadClick={(leadId) => navigate(`/${tenantSlug}/leads/view/${leadId}${location.search}`)}
          pipelineTrigger={pipelineTrigger}
        />
      ) : (
        <div className="tour-lead-table">
          {selectedLeadIds.length > 0 && !isTeamManager() && (
            <div className="flex items-center justify-between bg-blue-50 border border-blue-200 rounded-lg px-4 py-2 mb-3">
              <span className="text-sm font-medium text-blue-700">
                {selectedLeadIds.length} lead{selectedLeadIds.length === 1 ? "" : "s"} selected
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setSelectedLeadIds([])}
                  className="text-sm text-gray-600 hover:text-gray-800 px-3 py-1.5"
                >
                  Clear
                </button>
                {userRole === "Admin" && (
                  <div className="flex items-center gap-2">
                    <select
                      value={bulkManagerId}
                      onChange={(e) => setBulkManagerId(e.target.value)}
                      className="border border-gray-300 rounded-md px-2 py-1.5 text-sm bg-white"
                      title="Attach a team manager to the selected leads (they see these leads only)"
                    >
                      <option value="__none__">Set Manager…</option>
                      {teamManagers.map((m) => (
                        <option key={m._id} value={m._id}>{managerOptionLabel(m)}</option>
                      ))}
                      <option value="__remove__">— Remove manager —</option>
                    </select>
                    <button
                      onClick={handleBulkSetManager}
                      disabled={bulkSettingManager || bulkManagerId === "__none__"}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-md text-sm font-medium disabled:opacity-60"
                    >
                      {bulkSettingManager ? "Saving..." : "Apply"}
                    </button>
                  </div>
                )}
                <button
                  onClick={handleBulkTrash}
                  disabled={bulkTrashing}
                  className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-md text-sm font-medium disabled:opacity-60"
                >
                  <Trash2 className="w-4 h-4" />
                  {bulkTrashing ? "Moving..." : `Move to Trash (${selectedLeadIds.length})`}
                </button>
              </div>
            </div>
          )}
          {/* Own scrollbar hidden — the sticky bar below the table replaces it.
              Hidden with Tailwind arbitrary classes (Firefox + Chrome/Edge/Safari)
              right here, not a global CSS class, so theme/CSS rewrites can't drop it. */}
          <div
            ref={setTableBoxRef}
            onScroll={(e) => syncScrollLeft(e.currentTarget, stickyScrollRef.current)}
            className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
          <table className="min-w-max w-full table-auto divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr className="whitespace-nowrap">
                <th className="w-10 px-4 py-3 sticky left-0 z-20 bg-gray-50">
                  <input
                    type="checkbox"
                    checked={isAllOnPageSelected}
                    onChange={toggleSelectAllOnPage}
                    className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                  />
                </th>
                <th className={`px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase sticky z-20 bg-gray-50 shadow-[1px_0_0_0_#e5e7eb] max-w-[140px] sm:max-w-none left-10`}>{t("leads.table.lead")}</th>
                {visibleTableColumns.map((col) => (
                  <th
                    key={col.key}
                    className={`px-4 py-3 ${col.key === "history" ? "text-center" : "text-left"} text-xs font-semibold text-gray-600 uppercase`}
                  >
                    {getColumnLabel(col.key)}
                  </th>
                ))}
                <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase tour-lead-actions">{t("leads.table.actions")}</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-200">
              {leads.length > 0 ? (
                leads.map((lead, idx) => {
                  const isTerminal = lead.status === "Rejected";
                  const isActiveDisabled = false; // Overdue items no longer disabled here
                  const isDisabled = isTerminal;
                  const rejectedByObj = lead.rejectedBy && typeof lead.rejectedBy === 'object' ? lead.rejectedBy : usersList.find(u => String(u._id) === String(lead.rejectedBy));
                  const convertedByObj = lead.convertedBy && typeof lead.convertedBy === 'object' ? lead.convertedBy : usersList.find(u => String(u._id) === String(lead.convertedBy));
                  const rejectedByName = rejectedByObj ? `${rejectedByObj.firstName || ""} ${rejectedByObj.lastName || ""}`.trim() : "";
                  const convertedByName = convertedByObj ? `${convertedByObj.firstName || ""} ${convertedByObj.lastName || ""}`.trim() : "";
                  const isSelfRejected = rejectedByObj && String(rejectedByObj._id) === String(currentUserId);
                  const isSelfConverted = convertedByObj && String(convertedByObj._id) === String(currentUserId);
                  const rejectedBadgeText = isSelfRejected ? "You rejected the lead" : `${rejectedByName || "Admin"} rejected the lead`;
                  const convertedBadgeText = isSelfConverted ? "You converted lead to deal" : `${convertedByName || "Someone"} converted lead to deal`;
                  return (
                    <tr
                      key={lead._id}
                      title={isActiveDisabled ? "Disabled — pending admin reassignment" : undefined}
                      className={`group ${idx % 2 === 0 ? "bg-white" : "bg-gray-50"
                        } hover:bg-gray-50 whitespace-nowrap ${isActiveDisabled ? "opacity-50 grayscale pointer-events-none select-none"
                          : isTerminal ? "pointer-events-none select-none"
                            : ""
                        }`}
                    >
                      <td className={`w-10 px-4 py-3 sticky left-0 z-10 ${idx % 2 === 0 ? "bg-white group-hover:bg-gray-50" : "bg-gray-50 group-hover:bg-gray-50"
                        }`}>
                        <input
                          type="checkbox"
                          checked={selectedLeadIds.includes(lead._id)}
                          onChange={() => toggleSelectLead(lead._id)}
                          onClick={(e) => e.stopPropagation()}
                          className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                        />
                      </td>
                      <td className={`px-4 py-3 sticky z-10 transition-colors shadow-[1px_0_0_0_#e5e7eb] max-w-[150px] sm:max-w-[250px] lg:max-w-none left-10 ${idx % 2 === 0 ? "bg-white group-hover:bg-gray-50" : "bg-gray-50 group-hover:bg-gray-50"
                        }`}>
                        <div className="flex items-center gap-2">
                          <div className="h-8 w-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-semibold shrink-0">
                            {lead.leadName?.charAt(0) || "L"}
                          </div>
                          <div className="flex flex-col min-w-0">
                            <div className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:gap-1.5 min-w-0">
                              <span
                                onClick={() => navigate(`/${tenantSlug}/leads/view/${lead._id}${location.search}`, {
                                  state: { leadSequence: leads.map((l) => ({ _id: l._id, leadName: l.leadName })) },
                                })}
                                className="group relative inline-flex font-medium text-blue-600 text-sm cursor-pointer hover:underline truncate max-w-[90px] sm:max-w-[160px] lg:max-w-none"
                              >
                                {lead.leadName || t("leads.table.unnamedLead")}
                                <div className="absolute bottom-full left-0 mb-1.5 hidden group-hover:flex items-center gap-1.5 whitespace-nowrap px-2.5 py-1.5 rounded-lg bg-gray-900 text-white text-xs font-normal shadow-lg z-50 pointer-events-none">
                                  <Calendar size={12} className="text-gray-300 shrink-0" />
                                  {lead.followUpDate
                                    ? `Follow-up: ${formatDate(lead.followUpDate)}`
                                    : "No follow-up scheduled"}
                                </div>
                              </span>
                              {lead.status === "Rejected" ? (
                                <span title={rejectedBadgeText} className="text-xs bg-red-100 text-red-700 font-bold px-2 py-0.5 rounded-full border border-red-200 pointer-events-auto truncate max-w-[90px] sm:max-w-[200px]">
                                  {rejectedBadgeText}
                                </span>
                              ) : lead.status === "Converted" ? (
                                <span title={convertedBadgeText} className="text-xs bg-emerald-100 text-emerald-700 font-bold px-2 py-0.5 rounded-full border border-emerald-200 pointer-events-auto truncate max-w-[90px] sm:max-w-[200px]">
                                  {convertedBadgeText}
                                </span>
                              ) : isActiveDisabled ? (
                                <span className="text-xs bg-gray-200 text-gray-600 font-bold px-1.5 py-0.5 rounded-full uppercase" title="Overdue — pending admin reassignment">
                                  Pending Reassignment
                                </span>
                              ) : null}
                              {/* Task / Target Icons */}
                              {((lead.activeTasks && lead.activeTasks.length > 0) || (lead.activeTargets && lead.activeTargets.length > 0)) && (
                                <div className="flex items-center gap-1 ml-1 cursor-pointer" onClick={(e) => {
                                  e.stopPropagation();
                                  setLinkedWorkData({
                                    activeTasks: lead.activeTasks || [],
                                    activeTargets: lead.activeTargets || [],
                                    itemName: lead.leadName || t("leads.table.unnamedLead")
                                  });
                                  setLinkedWorkModalOpen(true);
                                }}>
                                  {(lead.activeTasks && lead.activeTasks.length > 0) && (
                                    <Flag size={14} className="text-blue-500 hover:text-blue-600 transition-colors" />
                                  )}
                                  {(lead.activeTargets && lead.activeTargets.length > 0) && (
                                    <Target size={14} className="text-purple-500 hover:text-purple-600 transition-colors" />
                                  )}
                                </div>
                              )}

                              {targetLinkedLeadIds.has(String(lead._id)) && (() => {
                                const tInfo = targetLinkedLeadIds.get(String(lead._id));
                                const fmtD = (d) => d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";
                                const fmtT = (d) => d ? new Date(d).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "";
                                const isBellClicked = openBellTooltipId === lead._id;
                                return (
                                  <div className="relative inline-flex ml-1">
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setOpenBellTooltipId(isBellClicked ? null : lead._id);
                                      }}
                                      className="focus:outline-none transition-transform hover:scale-110"
                                    >
                                      <Bell size={16} className="text-orange-500 animate-pulse drop-shadow-sm" />
                                    </button>
                                    {isBellClicked && (
                                      <div className="absolute top-full left-0 mt-1.5 flex flex-col min-w-[200px] shadow-xl z-50" style={{ borderRadius: "10px", overflow: "hidden", border: "1px solid #fed7aa" }}>
                                        <div style={{ background: "#f97316" }} className="px-3 py-2 flex justify-between items-center">
                                          <span className="text-white text-xs font-bold">🎯 This is your target</span>
                                          <button onClick={(e) => { e.stopPropagation(); setOpenBellTooltipId(null); }} className="text-white hover:text-orange-200">
                                            <X size={12} />
                                          </button>
                                        </div>
                                        <div className="bg-white px-3 py-2 space-y-1.5">
                                          <div className="flex items-center gap-1.5">
                                            <span className="text-xs text-gray-400 w-16 shrink-0">Assigned</span>
                                            <span className="text-xs font-semibold text-gray-700">{fmtD(tInfo?.assignedAt)} {fmtT(tInfo?.assignedAt)}</span>
                                          </div>
                                          <div className="flex items-center gap-1.5">
                                            <span className="text-xs text-gray-400 w-16 shrink-0">Due Date</span>
                                            <span className="text-xs font-semibold text-orange-600">{fmtD(tInfo?.endDate)}</span>
                                          </div>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                );
                              })()}
                            </div>
                            <span className="text-gray-400 text-xs truncate max-w-[100px] sm:max-w-[180px] lg:max-w-none">{lead.email || "-"}</span>
                          </div>
                        </div>
                      </td>

                      {visibleTableColumns.map((col) => renderLeadCell(col.key, lead, { isDisabled, isActiveDisabled }))}

                      <td className="px-4 py-3 text-right relative">
                        <div className="relative inline-block text-left">
                          <button
                            className="p-2 rounded-lg hover:bg-gray-200 transition-colors"
                            onClick={(e) => handleMenuToggle(lead._id, e)}
                          >
                            <MoreVertical className="w-5 h-5 text-gray-600" />
                          </button>
                        </div>

                        {menuOpen === lead._id && ReactDOM.createPortal(
                          <div
                            className="fixed z-[9999] w-52 bg-white rounded-lg shadow-xl border border-gray-200 py-1"
                            style={{ top: `${menuPosition.top}px`, left: `${menuPosition.left}px` }}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                if (isActiveDisabled) return;
                                handleEdit(lead._id);
                              }}
                              disabled={isActiveDisabled}
                              className={`flex items-center w-full px-3 py-2 text-sm whitespace-nowrap ${isActiveDisabled ? "text-gray-300 cursor-not-allowed" : "text-gray-700 hover:bg-gray-100"}`}
                            >
                              <Edit className="w-4 h-4 mr-2" /> {t("leads.actions.edit")}
                            </button>

                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                if (isActiveDisabled) return;
                                openAddNoteModal(lead);
                              }}
                              disabled={isActiveDisabled}
                              className={`flex items-center w-full px-3 py-2 text-sm whitespace-nowrap ${isActiveDisabled ? "text-gray-300 cursor-not-allowed" : "text-blue-600 hover:bg-gray-100"}`}
                            >
                              <MessageSquarePlus className="w-4 h-4 mr-2" /> Add Follow-up Note
                            </button>

                            {lead.status !== "Converted" && (
                              <button
                                onClick={(e) => { e.stopPropagation(); openConvertModal(lead); }}
                                disabled={isDisabled}
                                className={`flex items-center w-full px-3 py-2 text-sm whitespace-nowrap ${isDisabled ? "text-gray-300 cursor-not-allowed" : "text-green-600 hover:bg-gray-100"}`}
                              >
                                <Handshake className="w-4 h-4 mr-2" /> {t("leads.actions.convert")}
                              </button>
                            )}

                            {/* Reject — opens LeadLossModal to pick the reason */}
                            {!isTerminal && lead.status !== "Converted" &&
                              (userRole === "Admin" || isSalesLike(userRole) || isTeamManager()) && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRejectClick(lead);
                                }}
                                className="flex items-center w-full px-3 py-2 text-sm whitespace-nowrap text-red-600 hover:bg-gray-100"
                              >
                                <Ban className="w-4 h-4 mr-2" /> Reject
                              </button>
                            )}

                            {/* Team managers supervise but never delete/trash */}
                            {!isTeamManager() && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleTrashClick(lead);
                                }}
                                className="flex items-center w-full px-3 py-2 text-sm whitespace-nowrap text-red-600 hover:bg-gray-100"
                              >
                                <Trash2 className="w-4 h-4 mr-2" /> Move to Trash
                              </button>
                            )}
                          </div>,
                          document.body
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={visibleTableColumns.length + 3} className="px-4 py-12 text-center text-gray-500 text-sm">
                    {t("leads.table.noLeads")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          </div>

          {/* Sticky horizontal scrollbar — stays at the bottom of the screen
              while the table is in view, so users needn't scroll to the end
              of the list to scroll sideways. Hidden when nothing overflows. */}
          {tableHasOverflow && (
            <div
              ref={stickyScrollRef}
              onScroll={(e) => syncScrollLeft(e.currentTarget, tableBoxRef.current)}
              className="sticky bottom-0 z-30 overflow-x-auto overflow-y-hidden bg-white border-t border-gray-100"
              style={{ height: 12 }}
              aria-hidden="true"
            >
              <div style={{ width: tableScrollWidth, height: 1 }} />
            </div>
          )}

        <div className="flex items-center justify-end gap-6 border-t border-gray-200 bg-white px-4 py-2 text-sm text-gray-600">
          <div className="flex items-center gap-2">
            <span>Rows per page:</span>
            <select
              value={itemsPerPage}
              onChange={(e) => {
                setItemsPerPage(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="border-none bg-transparent text-sm font-medium text-gray-700 outline-none cursor-pointer"
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>

            <span>
              {t("leads.pagination.showing")} {firstItem}–{lastItem} {t("leads.pagination.of")} {totalLeads}
            </span>

            <div className="flex items-center gap-1">
              <button
                onClick={() => goToPage(currentPage - 1)}
                disabled={currentPage === 1}
                className="p-1.5 rounded-full hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                aria-label="Previous page"
              >
                <ChevronLeft size={18} />
              </button>
              <button
                onClick={() => goToPage(currentPage + 1)}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded-full hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                aria-label="Next page"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rejection reason tooltip — portalled so it's never clipped by the table's scroll container */}
      {hoveredRejectedLead?.rejectionReason && rejectTooltipCoords && ReactDOM.createPortal(
        <div
          className="fixed z-50 w-80 max-h-72 overflow-y-auto bg-white border border-gray-200 rounded-lg shadow-xl p-3"
          style={{ top: rejectTooltipCoords.top, left: rejectTooltipCoords.left }}
          onMouseEnter={() => { if (rejectTooltipTimeout) clearTimeout(rejectTooltipTimeout); }}
          onMouseLeave={handleRejectionLeave}
        >
          <div className="flex items-center justify-between mb-1.5">
            <p className="text-xs font-bold text-gray-400 uppercase tracking-wide">Rejection Reason</p>
            {hoveredRejectedLead.rejectedAt && (
              <p className="text-xs text-gray-400 font-medium shrink-0 ml-2">
                {new Date(hoveredRejectedLead.rejectedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                {" "}
                {new Date(hoveredRejectedLead.rejectedAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
              </p>
            )}
          </div>
          <p className="text-xs text-gray-700 whitespace-pre-wrap leading-relaxed">{hoveredRejectedLead.rejectionReason}</p>
        </div>,
        document.body
      )}

      {/* Admin import with assignees in the file: as per file, or the rotation? */}
      <ImportAssignModeDialog
        open={!!pendingLeadImport}
        entity="leads"
        rowCount={pendingLeadImport?.rows.length || 0}
        filledCount={pendingLeadImport?.filledCount || 0}
        onCancel={() => setPendingLeadImport(null)}
        onConfirm={(mode) => {
          const rows = pendingLeadImport.rows;
          setPendingLeadImport(null);
          sendLeadImport(rows, mode);
        }}
      />

      {/* Table Columns picker (Admin only) — applies to every user */}
      {userRole === "Admin" && (
        <LeadColumnsModal
          open={showColumnsModal}
          onOpenChange={setShowColumnsModal}
          columns={tableColumns.filter((c) => LEAD_TABLE_COLUMN_LABELS[c.key])}
          getLabel={getColumnLabel}
          lockedLabels={["Select (checkbox)", t("leads.table.lead", { defaultValue: "Lead" }), t("leads.table.actions", { defaultValue: "Actions" })]}
          onSave={(columns) => saveTableColumns({ columns })}
          onReset={() => saveTableColumns({ reset: true })}
          saving={savingColumns}
        />
      )}

      {/* Export Modal */}
      <Dialog open={showExportModal} onOpenChange={setShowExportModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-gray-800">
              <Download className="w-5 h-5" />
              {exportMode === "followups" ? "Export Follow-ups" : "Export Leads"}
            </DialogTitle>
          </DialogHeader>

          <p className="text-sm text-gray-500 mb-3">
            {exportMode === "followups"
              ? "Exports Lead, Company, Assign To, Follow-up Date and Follow-up History for leads matching the current filters."
              : "Optionally filter by date range. Leave both blank to export all leads."}
          </p>

          <div className="grid grid-cols-2 gap-3 mb-4">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Start Date</label>
              <input
                type="date"
                value={exportStartDate}
                onChange={(e) => setExportStartDate(e.target.value)}
                max={exportEndDate || undefined}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">End Date</label>
              <input
                type="date"
                value={exportEndDate}
                onChange={(e) => setExportEndDate(e.target.value)}
                min={exportStartDate || undefined}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3">
            <button
              onClick={() => {
                setShowExportModal(false);
                setExportStartDate("");
                setExportEndDate("");
                setExportMode("all");
              }}
              className="px-4 py-2 rounded-lg border hover:bg-gray-100 text-gray-700"
            >
              Cancel
            </button>
            <button
              onClick={() => handleExportLeads({ startDate: exportStartDate, endDate: exportEndDate })}
              disabled={exporting}
              className="px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 flex items-center gap-2 disabled:opacity-60"
            >
              <Download className="w-4 h-4" />
              {exporting ? "Exporting..." : "Export"}
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Reject Modal */}
      <LeadLossModal
        isOpen={showRejectModal}
        onClose={() => {
          setShowRejectModal(false);
          setLeadToReject(null);
          setRejectReason("");
        }}
        onSubmit={handleRejectSubmit}
        leadName={leadToReject?.name}
        isDowngrade={leadToReject?.isDowngrade}
        isSubmitting={rejecting}
      />

      {/* Convert Modal */}
      <Dialog open={convertModalOpen} onOpenChange={setConvertModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-green-600">
              <Handshake className="w-5 h-5" />
              {t("leads.convertModal.title")}
            </DialogTitle>
          </DialogHeader>

          {selectedLead && (
            <>
              <div className="mb-4 p-3 bg-blue-50 rounded-lg">
                <p className="text-sm text-blue-800">
                  {t("leads.convertModal.convertingPrefix")}{" "}
                  <strong>{selectedLead.leadName}</strong>
                  {selectedLead.companyName &&
                    ` ${t("leads.convertModal.fromLabel")} ${selectedLead.companyName}`}
                </p>
              </div>

              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {t("leads.convertModal.dealValue")}
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={dealData.value}
                    onChange={(e) => handleDealFieldChange("value", e.target.value)}
                    placeholder={t("leads.convertModal.valuePlaceholder")}
                    className="flex-1 px-3 py-2 border rounded-md focus:ring-2 focus:ring-green-500 focus:outline-none"
                  />
                  <select
                    value={dealData.currency}
                    onChange={(e) => handleDealFieldChange("currency", e.target.value)}
                    className="px-3 py-2 border rounded-md focus:ring-2 focus:ring-green-500 focus:outline-none"
                  >
                    {allowedCurrencies.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.symbol} {c.code}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {t("leads.convertModal.stage")}
                </label>
                <div className="w-full px-3 py-2 border rounded-md bg-gray-50 text-gray-700">
                  {dealData.stage || "Qualification"}
                </div>
              </div>

              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {t("leads.convertModal.notes")}
                </label>
                <textarea
                  name="notes"
                  value={dealData.notes}
                  onChange={(e) => handleDealFieldChange("notes", e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-green-500 focus:outline-none"
                  placeholder={t("leads.convertModal.notesPlaceholder")}
                />
              </div>

              <div className="flex justify-end gap-3">
                <button
                  onClick={() => setConvertModalOpen(false)}
                  className="px-4 py-2 rounded-lg border hover:bg-gray-100 text-gray-700"
                  disabled={converting}
                >
                  {t("leads.convertModal.cancel")}
                </button>

                <button
                  onClick={handleConvertDeal}
                  className="px-4 py-2 rounded-lg bg-green-600 text-white hover:bg-green-700 flex items-center gap-2 disabled:opacity-50"
                  disabled={converting}
                >
                  {converting ? t("leads.convertModal.convertingBtn") : t("leads.convertModal.convert")}
                </button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Add Follow-up Note Modal */}
      <Dialog open={addNoteModalOpen} onOpenChange={(open) => (open ? setAddNoteModalOpen(true) : closeAddNoteModal())}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-blue-600">
              <MessageSquarePlus className="w-5 h-5" />
              Add Follow-up Note
            </DialogTitle>
          </DialogHeader>

          {noteLead && (
            <p className="text-sm text-gray-500 mb-3">
              {noteLead.leadName}
              {noteLead.companyName && ` · ${noteLead.companyName}`}
            </p>
          )}

          <textarea
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            rows={4}
            placeholder="What happened during this follow-up?"
            className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:outline-none resize-none"
          />

          {/* Voice note upload */}
          <div className="mt-3">
            <div className="flex items-center gap-3">
              <label
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 text-sm cursor-pointer ${savingNote ? "opacity-50 pointer-events-none" : ""}`}
              >
                <Upload className="w-4 h-4" />
                {audioFile ? "Replace audio file" : "Upload audio file"}
                <input
                  type="file"
                  accept="audio/*"
                  onChange={handleAudioFileChange}
                  disabled={savingNote}
                  className="hidden"
                />
              </label>

              {audioFile && (
                <button
                  type="button"
                  onClick={discardAudioFile}
                  className="text-gray-400 hover:text-red-500"
                  title="Remove audio file"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>

            {audioFileError && (
              <p className="text-xs text-red-500 mt-2">{audioFileError}</p>
            )}

            {audioFile && (
              <p className="text-xs text-gray-500 mt-2 truncate">{audioFile.name}</p>
            )}

            {audioFileUrl && (
              <audio controls src={audioFileUrl} className="w-full mt-2 h-9" />
            )}
          </div>

          <div className="flex justify-end gap-3 mt-4">
            <button
              onClick={closeAddNoteModal}
              className="px-4 py-2 rounded-lg border hover:bg-gray-100 text-gray-700"
              disabled={savingNote}
            >
              Cancel
            </button>

            <button
              onClick={handleAddFollowUpNote}
              disabled={!noteText.trim() || savingNote}
              className="px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
            >
              {savingNote ? "Saving..." : "Save Note"}
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Bulk "Set Manager" — some selected leads already have a manager */}
      <Dialog open={!!managerReplaceConfirm} onOpenChange={(o) => { if (!o) setManagerReplaceConfirm(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-amber-700">
              <AlertTriangle className="w-5 h-5" /> Lead already has a manager
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-gray-700">
            You can assign only one manager for a lead.{" "}
            <strong>{managerReplaceConfirm?.leads.length}</strong> of the selected lead
            {managerReplaceConfirm?.leads.length === 1 ? "" : "s"} already{" "}
            {managerReplaceConfirm?.leads.length === 1 ? "has" : "have"} a manager:
          </p>
          <ul className="mt-2 max-h-48 overflow-y-auto rounded-lg border border-amber-100 bg-amber-50 divide-y divide-amber-100">
            {(managerReplaceConfirm?.leads || []).map((l) => (
              <li key={l._id} className="flex items-center justify-between gap-2 px-3 py-1.5 text-sm">
                <span className="truncate text-gray-800">{l.leadName}</span>
                <span className="shrink-0 text-xs text-amber-800">{managerFullName(l.manager) || "a manager"}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm text-gray-700">
            Replace {managerReplaceConfirm?.leads.length === 1 ? "it" : "them"} with{" "}
            <strong>{managerReplaceConfirm?.newName}</strong>?
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <button
              onClick={() => setManagerReplaceConfirm(null)}
              className="px-4 py-2 rounded-lg border text-gray-700 hover:bg-gray-100 text-sm"
            >
              Cancel
            </button>
            <button
              onClick={applyBulkManager}
              disabled={bulkSettingManager}
              className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium disabled:opacity-60"
            >
              Replace manager
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Follow-up History Modal */}
      <Dialog open={historyModalOpen} onOpenChange={setHistoryModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-blue-600">
              <Eye className="w-5 h-5" />
              Follow-up History{historyLead ? ` — ${historyLead.leadName}` : ""}
            </DialogTitle>
          </DialogHeader>

          <div className="max-h-[60vh] overflow-y-auto space-y-3 mt-2">
            {!historyLead?.followUpNotes?.length ? (
              <p className={`text-sm text-center py-8 ${historyLead && isFollowUpMissed(historyLead) ? "text-red-500 font-medium" : "text-gray-500"
                }`}>
                {historyLead && isFollowUpMissed(historyLead)
                  ? "No follow-up notes logged — this follow-up was missed."
                  : "No follow-up notes yet."}
              </p>
            ) : (
              [...historyLead.followUpNotes]
                .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
                .map((n, i) => (
                  <div key={n._id || i} className="border border-gray-200 rounded-lg p-3">
                    <p className="text-sm text-gray-800 whitespace-pre-wrap">{n.note}</p>
                    {n.audioPath && <FollowUpAudioPlayer audioPath={n.audioPath} />}
                    <p className="text-xs text-gray-400 mt-2">
                      {personLabel(n.createdBy) && (
                        <span className="text-gray-500 font-medium">{personLabel(n.createdBy)} · </span>
                      )}
                      {new Date(n.createdAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                      {" at "}
                      {new Date(n.createdAt).toLocaleTimeString("en-US", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                ))
            )}
          </div>

          <div className="flex justify-end mt-4">
            <button
              onClick={() => setHistoryModalOpen(false)}
              className="px-4 py-2 rounded-lg border hover:bg-gray-100 text-gray-700"
            >
              Close
            </button>
          </div>
        </DialogContent>
      </Dialog>
      {/* Linked Work Modal */}
      <LinkedWorkModal
        isOpen={linkedWorkModalOpen}
        onClose={() => {
          setLinkedWorkModalOpen(false);
          setLinkedWorkData(null);
        }}
        data={linkedWorkData}
      />
    </div>
  );
}

export default function LeadTable() {
  const { t, i18n } = useTranslation();
  return (
    <TourProvider
      key={i18n.language}
      steps={getTourSteps(t)}
      afterOpen={() => (document.body.style.overflow = "hidden")}
      beforeClose={() => (document.body.style.overflow = "unset")}
      styles={{
        popover: (base) => ({ ...base, backgroundColor: "var(--theme-surface)", color: "var(--theme-text)" }),
        maskArea: (base) => ({ ...base, rx: 8 }),
        badge: (base) => ({ ...base, display: "none" }),
        close: (base) => ({ ...base, right: "auto", left: 8, top: 8 }),
      }}
    >
      <LeadTableComponent />
    </TourProvider>
  );
}
