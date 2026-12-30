import React, { useState, useEffect, useRef } from "react";
import DatePicker from "react-datepicker";
import {
  FaEllipsisV,
  FaRupeeSign,
  FaDollarSign,
  FaEuroSign,
  FaPoundSign,
  FaChevronLeft,
  FaChevronRight,
} from "react-icons/fa";
import { useModal } from "../../context/ModalContext.jsx";
import InvoiceModal from "./InvoiceModal.jsx";
import InvoicePreviewModal from "./InvoicePreviewModal.jsx";
import SendInvoiceEmailModal from "./SendInvoiceEmailModal.jsx";
import axios from "axios";
import ReactDOM from "react-dom";
import { MagnifyingGlassIcon } from "@heroicons/react/24/solid";
import "react-datepicker/dist/react-datepicker.css";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "../../components/ui/dialog";
import { toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { useNavigate, useSearchParams, useParams, useLocation } from "react-router-dom";
import { Receipt, CheckCircle, Clock, FileText, Trash2, List, LayoutGrid, Download, Filter, ChevronDown, ChevronLeft, ChevronRight, Columns3, Eye, Plus, Calendar, X } from "lucide-react";
import LeadColumnsModal from "../Leads/LeadColumnsModal";
import { getSocket } from "../../utils/socket";
import InvoicePipelineView from "./InvoicePipelineView";
import { BadgePercent } from "lucide-react";
import {
  INCENTIVE_STATUS, INCENTIVE_CHANGED_EVENT, incentiveApi, money as incentiveMoney, canSeeIncentives,
} from "../incentives/incentiveUtils";

// Small icon left of the invoice number: this paid invoice has a sales
// incentive. Colour follows its stage (pending amber, paid green, ...);
// hover shows who, how much and the stage. Cancelled ones show nothing.
const IncentiveIndicator = ({ incentive }) => {
  if (!incentive || incentive.status === "cancelled") return null;
  const st = INCENTIVE_STATUS[incentive.status] || INCENTIVE_STATUS.pending;
  return (
    <span
      className={`inline-flex items-center justify-center w-5 h-5 rounded-full ${st.badge} ${incentive.needsReview ? "ring-2 ring-red-400" : ""}`}
      title={`Incentive ${st.label}: ${incentiveMoney(incentive.tenantCurrency, incentive.tenantAmount)} (${incentive.percentage}%)${incentive.salesPerson ? ` — ${incentive.salesPerson}` : ""}${incentive.needsReview ? " · needs review" : ""}`}
    >
      <BadgePercent className="w-3.5 h-3.5" />
    </span>
  );
};

// Action-menu entry → opens the incentive in the Incentives module
const IncentiveMenuItem = ({ incentive, onOpen }) => {
  if (!incentive) return null;
  const st = INCENTIVE_STATUS[incentive.status] || INCENTIVE_STATUS.pending;
  return (
    <button className="block w-full text-left px-4 py-2 text-sm hover:bg-emerald-50 border-t" onClick={onOpen}>
      <span className="flex items-center gap-1.5 text-emerald-700">
        <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
        View incentive · {incentiveMoney(incentive.tenantCurrency, incentive.tenantAmount)}
      </span>
      <span className="block text-xs text-gray-400 ml-3">{st.label}</span>
    </button>
  );
};
import { exportRowsToExcel } from "../../utils/excelImportExport";
import { canUseDataTools } from "../../utils/dataTools";

const INVOICE_EXPORT_COLUMNS = [
  { key: "invoicenumber", label: "Invoice #" },
  { key: "deal", label: "Deal" },
  { key: "status", label: "Status" },
  { key: "amount", label: "Amount", type: "number" },
  { key: "currency", label: "Currency" },
  { key: "paid", label: "Paid", type: "number" },
  { key: "balance", label: "Balance Due", type: "number" },
  { key: "assignedTo", label: "Assigned To" },
  { key: "dueDate", label: "Due Date", type: "date" },
];

const CustomCalendarInput = React.forwardRef(({ value, onClick, placeholder }, ref) => (
  <div
    onClick={onClick}
    ref={ref}
    className="flex items-center justify-between bg-white border border-gray-200 rounded-2xl px-5 py-2.5 cursor-pointer shadow-sm hover:border-blue-400 transition-all w-full h-[48px]"
  >
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
    <span className="text-gray-600 text-base font-normal">
      {value || placeholder}
    </span>
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-black" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
  </div>
));

const CURRENCY_SYMBOLS = {
  USD: "$", EUR: "€", INR: "₹", GBP: "£", JPY: "¥",
  AUD: "A$", CAD: "C$", CHF: "CHF", MYR: "RM", AED: "د.إ",
  SGD: "S$", ZAR: "R", SAR: "﷼",
};

/* ── Invoices TABLE columns the Admin can show/hide/reorder (Columns button,
   same as the Leads table). Checkbox, Invoice # and Action are always shown
   and are not listed here. Keys + default order/visibility mirror the
   backend's utils/invoiceTableColumns.js — keep both in sync. The saved layout
   comes from GET /invoices/table-columns and applies to every user. ── */
const DEFAULT_INVOICE_TABLE_COLUMNS = [
  { key: "deal",             visible: true  },
  { key: "status",           visible: true  },
  { key: "total",            visible: true  },
  { key: "paid",             visible: true  },
  { key: "balance",          visible: true  },
  { key: "preferredValue",   visible: true  },
  { key: "preferredPaid",    visible: true  },
  { key: "preferredBalance", visible: true  },
  { key: "assignTo",         visible: true  },
  { key: "dueDate",          visible: true  },
  { key: "invoiceType",      visible: false },
  { key: "issueDate",        visible: false },
  { key: "createdAt",        visible: false },
  { key: "clientName",       visible: false },
  { key: "clientEmail",      visible: false },
  { key: "clientPhone",      visible: false },
  { key: "companyName",      visible: false },
  { key: "poNumber",         visible: false },
  { key: "clientTaxId",      visible: false },
  { key: "clientState",      visible: false },
  { key: "currency",         visible: false },
  { key: "emailSentAt",      visible: false },
  { key: "paidAt",           visible: false },
  { key: "createdBy",        visible: false },
];
// "{cur}" is replaced with the user's currency (e.g. "INR Value")
const INVOICE_TABLE_COLUMN_LABELS = {
  deal: "Deal", status: "Status", total: "Amount", paid: "Paid", balance: "Balance Due",
  preferredValue: "{cur} Value", preferredPaid: "Paid {cur}", preferredBalance: "Balance {cur} Due",
  assignTo: "Assigned To", dueDate: "Due Date", invoiceType: "Type", issueDate: "Issue Date",
  createdAt: "Created On", clientName: "Client Name", clientEmail: "Client Email", clientPhone: "Client Phone",
  companyName: "Company", poNumber: "PO Number", clientTaxId: "Client Tax ID", clientState: "State",
  currency: "Currency", emailSentAt: "Email Sent On", paidAt: "Paid On", createdBy: "Created By",
};
// Plain-text columns: the invoice's own value, or "-"
const INVOICE_TEXT_COLUMNS = new Set(["clientEmail", "clientPhone", "poNumber", "clientTaxId", "clientState", "currency"]);
// Date columns: "05 Dec 2026", or "-"
const INVOICE_DATE_COLUMNS = new Set(["dueDate", "issueDate", "createdAt", "emailSentAt", "paidAt"]);
const fmtInvoiceDate = (v) => {
  if (!v) return "-";
  const d = new Date(v);
  return isNaN(d) ? "-" : d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
};

/* ── Month filter (table's top-right): "2026-12" + which date it reads ── */
const thisMonthKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
const shiftMonthKey = (key, step) => {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(y, m - 1 + step, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};
const monthKeyLabel = (key) => {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-GB", { month: "short", year: "numeric" });
};
const inMonth = (value, key) => {
  if (!value) return false;
  const d = new Date(value);
  return !isNaN(d) && `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}` === key;
};

const InvoiceHead = () => {
  const API_URL = import.meta.env.VITE_API_URL;

  const { openModal } = useModal();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const statusFilter = searchParams.get("status") || "";

  const updateFilter = (key, value, setter) => {
    setter(value);
    const params = new URLSearchParams(searchParams);
    if (value) params.set(key, value);
    else params.delete(key);
    setSearchParams(params);
  };

  const [showFilters, setShowFilters] = useState(searchParams.get("showFilters") === "true");
  const [dateFilter, setDateFilter] = useState(() => searchParams.get("startDate") || "");
  // Month filter: "" = all months; monthBy "issue" (Issue date) or "due" (Due date)
  const [monthFilter, setMonthFilter] = useState(() => (/^\d{4}-\d{2}$/.test(searchParams.get("month") || "") ? searchParams.get("month") : ""));
  const [monthBy, setMonthBy] = useState(() => (searchParams.get("monthBy") === "due" ? "due" : "issue"));
  const [invoices, setInvoices] = useState([]);
  const [invoicesLoaded, setInvoicesLoaded] = useState(false);
  const [filteredInvoices, setFilteredInvoices] = useState([]);
  const [statsInvoices, setStatsInvoices] = useState([]);
  const [searchTerm, setSearchTerm] = useState(searchParams.get("search") || "");
  const [filterAssignTo, setFilterAssignTo] = useState(searchParams.get("assignedTo") || "");
  const [filterStatus, setFilterStatus] = useState(searchParams.get("status") || "");
  const [filterMethod, setFilterMethod] = useState("");
  const [openIndex, setOpenIndex] = useState(null);
  const [viewMode, setViewMode] = useState("list");
  const [sendingEmailId, setSendingEmailId] = useState(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [editingInvoice, setEditingInvoice] = useState(null);
  const [previewInvoice, setPreviewInvoice] = useState(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [invoiceToDelete, setInvoiceToDelete] = useState(null);
  const [selectedInvoices, setSelectedInvoices] = useState([]);
  const [isBulkDeleteModalOpen, setIsBulkDeleteModalOpen] = useState(false);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [dropdownButton, setDropdownButton] = useState(null);
  const [exporting, setExporting] = useState(false);

  // Summary stats — always computed from statsInvoices (unaffected by the status dropdown)
  const [summaryStats, setSummaryStats] = useState({
    total: 0,
    paid: 0,
    unpaid: 0,
    partiallyPaid: 0,
    totalAmount: 0,
    paidAmount: 0,
    unpaidAmount: 0,
    partiallyPaidAmount: 0,
  });

  // Pagination — only affects the TABLE, not the cards
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // modal state for email sending
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [emailMessage, setEmailMessage] = useState("Sending invoice email...");
  const [emailStatus, setEmailStatus] = useState("loading");

  const [downloadModalOpen, setDownloadModalOpen] = useState(false);
  const [downloadMessage, setDownloadMessage] = useState("Downloading invoice...");
  const [downloadStatus, setDownloadStatus] = useState("loading");

  const dropdownRef = useRef(null);
  const navigate = useNavigate();
  const { tenantSlug } = useParams();

  // ─── FIX 1: Fetch ALL invoices once — no page/limit params ───────────────
  const fetchInvoices = async () => {
    try {
      const token = localStorage.getItem("token");

      const response = await axios.get(`${API_URL}/invoices/getInvoice`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = response.data.invoices || response.data;
      setInvoices(data);
      setInvoicesLoaded(true);
      // filteredInvoices will be set by applyFilters via its useEffect
    } catch (error) {
      toast.error("Error fetching invoices!");
      console.error("Error fetching invoices:", error.response?.data || error);
    }
  };

  // ─── Only re-fetch when data actually changes, NOT on page change ──
  useEffect(() => {
    fetchInvoices();
  }, [refreshTrigger]);

  // Sales incentives (own module): invoiceId → { status, amount, ... } for the
  // list icon + action menu. Re-read whenever the invoice list reloads (an
  // invoice just marked paid gets its incentive) or an incentive changes.
  const showIncentiveInfo = canSeeIncentives();
  const [incentiveByInvoice, setIncentiveByInvoice] = useState({});
  useEffect(() => {
    if (!showIncentiveInfo) return;
    let cancelled = false;
    incentiveApi("get", "/invoice-map")
      .then((m) => { if (!cancelled) setIncentiveByInvoice(m || {}); })
      .catch(() => { if (!cancelled) setIncentiveByInvoice({}); });
    return () => { cancelled = true; };
  }, [showIncentiveInfo, invoices]);
  // ?waiting=1 (from the sales person's "Waiting on client payment"): only the
  // invoices behind that amount. null = still loading.
  const waitingOnly = searchParams.get("waiting") === "1" && showIncentiveInfo;
  const [waitingIds, setWaitingIds] = useState(null);
  useEffect(() => {
    if (!waitingOnly) return;
    let cancelled = false;
    incentiveApi("get", "/potential")
      .then((p) => { if (!cancelled) setWaitingIds(new Set((p.invoices || []).map((i) => String(i._id)))); })
      .catch(() => {
        if (cancelled) return;
        setWaitingIds(new Set());
        toast.error("Could not load the invoices waiting on payment");
      });
    return () => { cancelled = true; };
  }, [waitingOnly, invoices]);
  // Same rule as the Invoices list: only invoices assigned to / created by the user are in it
  const waitingHidden = waitingOnly && waitingIds && invoicesLoaded
    ? [...waitingIds].filter((wid) => !invoices.some((inv) => String(inv._id) === wid)).length
    : 0;
  useEffect(() => {
    const onChanged = () => setRefreshTrigger((prev) => prev + 1);
    window.addEventListener(INCENTIVE_CHANGED_EVENT, onChanged);
    return () => window.removeEventListener(INCENTIVE_CHANGED_EVENT, onChanged);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpenIndex(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleStatusChange = async (id, newStatus) => {
    const currentInvoice = invoices.find((inv) => inv._id === id);
    if (!currentInvoice) return;

    // If moving to or between paid statuses, or any status that requires manual amount entry
    if (newStatus === "paid" || newStatus === "partially_paid" || currentInvoice.status === "paid" || currentInvoice.status === "partially_paid") {
      // `status` must stay the saved one — the modal uses it to know whether the
      // invoice is already paid (locked) or still needs an amount entered
      setEditingInvoice({ ...currentInvoice, pendingStatus: newStatus });
      openModal();
      return;
    }

    try {
      const token = localStorage.getItem("token");

      const updateData = { status: newStatus };

      await axios.put(
        `${API_URL}/invoices/updateInvoice/${id}`,
        updateData,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      setInvoices((prev) =>
        prev.map((inv) =>
          inv._id === id ? { ...inv, status: newStatus } : inv
        )
      );
      setRefreshTrigger((prev) => prev + 1);
      toast.success(`Status updated to ${newStatus}`);
    } catch (error) {
      toast.error("Failed to update invoice status.");
      console.error("Status Update Error:", error);
    }
  };

  // ───  Reset to page 1 whenever filters change ──────────────────────
  useEffect(() => {
    applyFilters();
    setCurrentPage(1);
  }, [searchTerm, dateFilter, monthFilter, monthBy, filterAssignTo, filterStatus, filterMethod, invoices, statusFilter, waitingOnly, waitingIds]);

  // ─── Summary stats computed from statsInvoices (all statuses) ─────────────
  useEffect(() => {
    let total = 0, paid = 0, unpaid = 0, partiallyPaid = 0;
    let totalAmount = 0, paidAmount = 0, unpaidAmount = 0, partiallyPaidAmount = 0, partiallyPaidDueAmount = 0;

    statsInvoices.forEach((inv) => {
      total++;
      const amount = Number(inv.total) || 0;
      totalAmount += amount;

      if (inv.status === "paid") {
        paid++;
        paidAmount += amount;
      } else if (inv.status === "unpaid") {
        unpaid++;
        unpaidAmount += amount;
      } else if (inv.status === "partially_paid") {
        partiallyPaid++;
        const paidSoFar = Number(inv.amountPaid) || 0;
        partiallyPaidAmount += paidSoFar;
        partiallyPaidDueAmount += Math.max(amount - paidSoFar, 0);
      }
    });

    setSummaryStats({
      total, paid, unpaid, partiallyPaid,
      totalAmount, paidAmount, unpaidAmount, partiallyPaidAmount, partiallyPaidDueAmount,
    });
  }, [statsInvoices]);

  const user = JSON.parse(localStorage.getItem("user"));
  const userCurrency = user?.currency || "USD";
  const currencySymbol = CURRENCY_SYMBOLS[userCurrency] || userCurrency;
  const isAdmin = user?.role?.name?.toLowerCase() === "admin";

  /* ── Table column layout (Admin picks, everyone sees — like Leads) ── */
  const [tableColumns, setTableColumns] = useState(DEFAULT_INVOICE_TABLE_COLUMNS);
  const [showColumnsModal, setShowColumnsModal] = useState(false);
  const [savingColumns, setSavingColumns] = useState(false);
  const getColumnLabel = (key) => (INVOICE_TABLE_COLUMN_LABELS[key] || key).replace("{cur}", userCurrency);
  // Only keys this frontend knows how to render (ignores anything newer)
  const visibleTableColumns = tableColumns.filter((c) => c.visible && INVOICE_TABLE_COLUMN_LABELS[c.key]);

  useEffect(() => {
    const token = localStorage.getItem("token");
    axios
      .get(`${API_URL}/invoices/table-columns`, { headers: { Authorization: `Bearer ${token}` } })
      .then(({ data }) => { if (Array.isArray(data?.columns)) setTableColumns(data.columns); })
      .catch((err) => console.error("Failed to load invoice table columns:", err));
  }, [API_URL]);

  // Admin saved a new layout — every open Invoices page switches straight away
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return undefined;
    const handler = ({ columns }) => { if (Array.isArray(columns)) setTableColumns(columns); };
    socket.on("invoice_columns_updated", handler);
    return () => socket.off("invoice_columns_updated", handler);
  }, []);

  const saveTableColumns = async (body) => {
    setSavingColumns(true);
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.put(`${API_URL}/invoices/table-columns`, body, {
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

  // Month filter — kept in the URL like the other filters
  const setMonth = (key) => updateFilter("month", key, setMonthFilter);
  const setMonthDate = (by) => updateFilter("monthBy", by === "due" ? "due" : "", (v) => setMonthBy(v || "issue"));

  /* ── Handle Send Email Function ─────────────────────── */
  // Menu "Send to Email" only opens the confirmation popup (To + CC);
  // sendInvoiceEmail below runs when Send is clicked there.
  const [emailConfirmId, setEmailConfirmId] = useState(null);
  const handleSendEmail = (invoiceId) => { setOpenIndex(null); setEmailConfirmId(invoiceId); };

  const sendInvoiceEmail = async (invoiceId, recipients = {}) => {
    try {
      setSendingEmailId(invoiceId);
      setEmailModalOpen(true);
      setEmailStatus("loading");
      setEmailMessage("📨 Sending invoice email...");

      const token = localStorage.getItem("token");
      await axios.post(`${API_URL}/invoices/sendEmail/${invoiceId}`, recipients, {
        headers: { Authorization: `Bearer ${token}` },
      });

      // The email has been sent successfully at this point. Advancing the
      // deal's stage is a best-effort follow-up — e.g. it's a no-op/rejected
      // when the deal is already in a terminal stage (Closed Won/Rejected) —
      // so its failure must not be reported as a failure to send the email.
      const invoice = invoices.find((inv) => inv._id === invoiceId);
      const dealId = invoice?.items?.[0]?.deal?._id;
      // Closed Won deals stay Closed Won when an invoice is (re)sent for them.
      const dealIsWon = invoice?.items?.[0]?.deal?.stage === "Closed Won";

      if (dealId && !dealIsWon) {
        try {
          await axios.patch(
            `${API_URL}/deals/update-deal/${dealId}`,
            { stage: "Invoice Sent" },
            { headers: { Authorization: `Bearer ${token}` } }
          );
        } catch (stageError) {
          console.warn("Could not update deal stage after sending invoice:", stageError.response?.data?.message || stageError.message);
        }
      }

      setEmailStatus("success");
      setEmailMessage(" Invoice sent to customer email!");
    } catch (error) {
      setEmailStatus("error");
      setEmailMessage(" Failed to send email. Please try again.");
      const serverErr = error.response?.data?.details || error.response?.data?.error || "Failed to send invoice email.";
      toast.error(serverErr);
      console.error("Error sending invoice:", error);
    } finally {
      setSendingEmailId(null);
      setOpenIndex(null);
      setTimeout(() => setEmailModalOpen(false), 2000);
    }
  };

  /* ── Apply Filters Function ─────────────────────── */
  const applyFilters = () => {
    let filtered = [...invoices];

    if (waitingOnly) {
      filtered = filtered.filter((inv) => waitingIds?.has(String(inv._id)));
    }

    if (searchTerm) {
      filtered = filtered.filter((inv) =>
        inv.invoicenumber?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (dateFilter) {
      const matchDate = new Date(dateFilter);
      const mDay = matchDate.getDate();
      const mMonth = matchDate.getMonth();
      const mYear = matchDate.getFullYear();

      filtered = filtered.filter((invoice) => {
        const createdDate = invoice.createdAt ? new Date(invoice.createdAt) : null;
        if (!createdDate) return false;
        return (
          createdDate.getDate() === mDay &&
          createdDate.getMonth() === mMonth &&
          createdDate.getFullYear() === mYear
        );
      });
    }

    if (monthFilter) {
      filtered = filtered.filter((inv) => inMonth(monthBy === "due" ? inv.dueDate : inv.issueDate, monthFilter));
    }

    // URL query param filter (e.g. ?status=pending)
    if (statusFilter === "pending") {
      filtered = filtered.filter((inv) =>
        ["pending", "unpaid"].includes(inv.status?.toLowerCase())
      );
    }

    if (filterAssignTo) {
      filtered = filtered.filter((inv) => inv.assignTo?._id === filterAssignTo);
    }

    // Summary cards should reflect the full breakdown (Total/Paid/Pending/Unpaid),
    // so they must not be narrowed down by the status dropdown itself.
    setStatsInvoices(filtered);

    if (filterStatus) {
      filtered = filtered.filter((inv) => inv.status === filterStatus);
    }

    setFilteredInvoices(filtered);
  };

  useEffect(() => {
    if (statusFilter === "pending") {
      setFilterStatus("unpaid");
    }
  }, [statusFilter]);

  /* ── Handle Delete Function ─────────────────────── */
  const handleDelete = async (invoiceId) => {
    try {
      await axios.delete(`${API_URL}/invoices/delete/${invoiceId}`);
      toast.success("Invoice deleted successfully!");
      setRefreshTrigger((prev) => prev + 1);
      setDeleteConfirmOpen(false);
    } catch (error) {
      console.error("Error deleting invoice:", error);
      toast.error("Failed to delete invoice.");
    }
  };

  /* ── Handle Edit Function ─────────────────────── */
  const handleEdit = (invoice) => {
    setEditingInvoice(invoice);
    openModal();
  };

  /* ── Confirm Delete Function ─────────────────────── */
  const confirmDelete = (invoice) => {
    setInvoiceToDelete(invoice);
    setDeleteConfirmOpen(true);
    setOpenIndex(null);
  };

  /* ── Handle Checkbox Change Function ─────────────────────── */
  const handleCheckboxChange = (id) =>
    setSelectedInvoices((prev) =>
      prev.includes(id) ? prev.filter((inv) => inv !== id) : [...prev, id]
    );

  // Invoices a team manager may only view can't be selected (select = delete)
  const selectableInvoices = filteredInvoices.filter((inv) => !inv.readOnly);

  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedInvoices(selectableInvoices.map((inv) => inv._id));
    } else {
      setSelectedInvoices([]);
    }
  };

  const isAllSelected =
    selectableInvoices.length > 0 &&
    selectableInvoices.every((inv) => selectedInvoices.includes(inv._id));

  const handleBulkDelete = () => {
    if (!selectedInvoices.length) return toast.info("Select invoices to delete");
    setIsBulkDeleteModalOpen(true);
  };

  /* ── Handle Bulk Delete Confirm Function ─────────────────────── */
  const handleBulkDeleteConfirm = async () => {
    try {
      setIsBulkDeleting(true);
      const token = localStorage.getItem("token");
      await axios.delete(`${API_URL}/invoices/bulk-delete`, {
        headers: { Authorization: `Bearer ${token}` },
        data: { ids: selectedInvoices },
      });
      toast.success(`Successfully deleted ${selectedInvoices.length} invoice(s)`);
      setSelectedInvoices([]);
      setIsBulkDeleteModalOpen(false);
      await fetchInvoices();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete invoices");
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const handleClearSelection = () => setSelectedInvoices([]);

  /* ── Handle Invoice Saved Function ─────────────────────── */
  const handleInvoiceSaved = () => {
    setRefreshTrigger((prev) => prev + 1);
    setEditingInvoice(null);
  };

  /* ── Download Invoice Function ─────────────────────── */
  const downloadInvoice = async (invoiceId, invoiceNumber) => {
    try {
      setDownloadModalOpen(true);
      setDownloadStatus("loading");
      setDownloadMessage("📥 Downloading invoice PDF...");

      const response = await axios.get(`${API_URL}/invoices/download/${invoiceId}`, {
        responseType: "blob",
      });

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `Invoice_${invoiceNumber}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();

      setDownloadStatus("success");
      setDownloadMessage("Invoice downloaded successfully!");
    } catch (error) {
      setDownloadStatus("error");
      setDownloadMessage("Failed to download invoice.");
      toast.error("Failed to download invoice.");
      console.error("Error downloading invoice:", error);
    } finally {
      setTimeout(() => setDownloadModalOpen(false), 2000);
    }
  };

  const handleInvoiceClick = (invoiceId) => navigate(`/${tenantSlug}/invoices/${invoiceId}${location.search}`);

  // ─── Pagination — slices filteredInvoices for TABLE only ─────────────────
  const totalPages = Math.ceil(filteredInvoices.length / itemsPerPage);

  const handlePageChange = (page) => setCurrentPage(page);

  const paginatedInvoices = filteredInvoices.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const formatCurrency = (amount) =>
    amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  // Paid / balance breakdown for a single invoice row — total never changes,
  // amountPaid is the cumulative figure tracked separately on the backend
  const getPaymentBreakdown = (invoice) => {
    const total = Number(invoice.total) || 0;
    const isPaidFamily = ["paid", "partially_paid"].includes(invoice.status);
    const paid = isPaidFamily ? Number(invoice.amountPaid) || 0 : 0;
    const balance = Math.max(total - paid, 0);
    return { paid, balance };
  };

  /* ── Export currently filtered invoices to Excel ─────────────────────── */
  const handleExportInvoices = async () => {
    if (!filteredInvoices.length) {
      toast.info("No invoices to export");
      return;
    }
    try {
      setExporting(true);

      const rows = filteredInvoices.map((invoice) => {
        const { paid, balance } = getPaymentBreakdown(invoice);
        return {
          invoicenumber: invoice.invoicenumber || "-",
          deal: invoice.items?.[0]?.deal?.dealName || "N/A",
          status: invoice.status === "partially_paid" ? "Partially Paid" : invoice.status,
          amount: Number(invoice.total) || 0,
          currency: invoice.currency || "-",
          paid,
          balance,
          assignedTo: invoice.assignTo
            ? `${invoice.assignTo.firstName} ${invoice.assignTo.lastName}`
            : "N/A",
          dueDate: invoice.dueDate || "",
        };
      });

      // Amounts are only comparable within the same currency, so totals are
      // grouped per currency instead of summed together into one figure.
      const totalsByCurrency = {};
      rows.forEach((row) => {
        const cur = row.currency;
        if (!totalsByCurrency[cur]) totalsByCurrency[cur] = { amount: 0, paid: 0, balance: 0 };
        totalsByCurrency[cur].amount += row.amount;
        totalsByCurrency[cur].paid += row.paid;
        totalsByCurrency[cur].balance += row.balance;
      });

      const totalRows = Object.entries(totalsByCurrency).map(([currency, totals]) => ({
        invoicenumber: `TOTAL (${currency})`,
        deal: "",
        status: "",
        amount: totals.amount,
        currency,
        paid: totals.paid,
        balance: totals.balance,
        assignedTo: "",
        dueDate: "",
      }));

      await exportRowsToExcel(
        [...rows, ...totalRows],
        INVOICE_EXPORT_COLUMNS,
        `invoices_${new Date().toISOString().slice(0, 10)}.xlsx`,
        "Invoices"
      );
      toast.success(`Exported ${rows.length} invoice(s)`);
    } catch (err) {
      console.error("Export invoices error:", err);
      toast.error("Failed to export invoices");
    } finally {
      setExporting(false);
    }
  };

  // Per-row preferred currency cell
  const PreferredCurrencyCell = ({ invoice }) => {
    const [displayValue, setDisplayValue] = useState(null);

    useEffect(() => {
      // Frozen at save time (creation or last edit) — never recalculate
      // against a live rate, which fluctuates on every page load
      if (invoice.totalPreferredCurrencyValue != null && invoice.preferredCurrency === userCurrency) {
        setDisplayValue(invoice.totalPreferredCurrencyValue);
        return;
      }

      // Legacy invoice saved before totals were frozen — fall back to live rate
      const fetchLiveRate = async () => {
        const amount = Number(invoice.total) || 0;
        if (invoice.currency === userCurrency) {
          setDisplayValue(amount);
          return;
        }
        try {
          const res = await axios.get(`https://open.er-api.com/v6/latest/${invoice.currency}`);
          const rate = res.data?.rates?.[userCurrency] || 1;
          setDisplayValue(amount * rate);
        } catch (err) {
          console.error("Error fetching rate:", err);
          setDisplayValue(Number(invoice.total) || 0);
        }
      };
      fetchLiveRate();
    }, [invoice.currency, invoice.total, invoice.totalPreferredCurrencyValue, invoice.preferredCurrency]);

    if (displayValue !== null) {
      const colorClass =
        invoice.status === "paid"
          ? "text-green-600 font-semibold"
          : invoice.status === "partially_paid"
            ? "text-purple-600 font-semibold"
            : "text-orange-500";
      return (
        <span className={colorClass}>
          {currencySymbol} {displayValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </span>
      );
    }

    return <span className="text-gray-400 text-xs">Loading...</span>;
  };

  // Per-row balance due converted to preferred currency
  const BalancePreferredCurrencyCell = ({ invoice }) => {
    const [displayValue, setDisplayValue] = useState(null);
    const { balance } = getPaymentBreakdown(invoice);

    useEffect(() => {
      if (invoice.currency === userCurrency) {
        setDisplayValue(balance);
        return;
      }

      // Frozen total minus frozen paid — both fixed at save time, so this
      // never drifts on repeat views the way a fresh live-rate lookup would.
      if (invoice.totalPreferredCurrencyValue != null && invoice.preferredCurrency === userCurrency) {
        const paidPreferred = ["paid", "partially_paid"].includes(invoice.status)
          ? Number(invoice.preferredCurrencyValue) || 0
          : 0;
        setDisplayValue(Math.max(invoice.totalPreferredCurrencyValue - paidPreferred, 0));
        return;
      }

      // Legacy invoice saved before totals were frozen — preferredCurrencyValue
      // still freezes the conversion of amountPaid (not the total), so derive
      // the rate from amountPaid and apply it to the balance.
      const amountPaid = Number(invoice.amountPaid) || 0;
      if (
        ["paid", "partially_paid"].includes(invoice.status) &&
        invoice.preferredCurrencyValue &&
        invoice.preferredCurrency === userCurrency &&
        amountPaid > 0
      ) {
        const frozenRate = invoice.preferredCurrencyValue / amountPaid;
        setDisplayValue(balance * frozenRate);
        return;
      }

      let cancelled = false;
      const fetchLiveRate = async () => {
        try {
          const res = await axios.get(`https://open.er-api.com/v6/latest/${invoice.currency}`);
          const rate = res.data?.rates?.[userCurrency] || 1;
          if (!cancelled) setDisplayValue(balance * rate);
        } catch (err) {
          console.error("Error fetching rate:", err);
          if (!cancelled) setDisplayValue(balance);
        }
      };
      fetchLiveRate();
      return () => {
        cancelled = true;
      };
    }, [invoice.currency, invoice.status, invoice.preferredCurrencyValue, invoice.preferredCurrency, invoice.totalPreferredCurrencyValue, invoice.total, invoice.amountPaid, balance]);

    if (displayValue === null) {
      return <span className="text-gray-400 text-xs">Loading...</span>;
    }

    return (
      <span className="text-red-600 font-medium">
        {currencySymbol}{" "}
        {displayValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
      </span>
    );
  };

  // Per-row amount paid converted to preferred currency
  const PaidPreferredCurrencyCell = ({ invoice }) => {
    const [displayValue, setDisplayValue] = useState(null);
    const { paid } = getPaymentBreakdown(invoice);

    useEffect(() => {
      if (paid === 0) {
        setDisplayValue(0);
        return;
      }

      if (invoice.currency === userCurrency) {
        setDisplayValue(paid);
        return;
      }

      // Frozen at save time — never recalculate against a live rate
      if (invoice.preferredCurrencyValue != null && invoice.preferredCurrency === userCurrency) {
        setDisplayValue(invoice.preferredCurrencyValue);
        return;
      }

      let cancelled = false;
      const fetchLiveRate = async () => {
        try {
          const res = await axios.get(`https://open.er-api.com/v6/latest/${invoice.currency}`);
          const rate = res.data?.rates?.[userCurrency] || 1;
          if (!cancelled) setDisplayValue(paid * rate);
        } catch (err) {
          console.error("Error fetching rate:", err);
          if (!cancelled) setDisplayValue(paid);
        }
      };
      fetchLiveRate();
      return () => {
        cancelled = true;
      };
    }, [invoice.currency, invoice.preferredCurrencyValue, invoice.preferredCurrency, paid]);

    if (displayValue === null) {
      return <span className="text-gray-400 text-xs">Loading...</span>;
    }

    return (
      <span className="text-green-600 font-medium">
        {currencySymbol}{" "}
        {displayValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
      </span>
    );
  };

  // One <td> per configurable column (DEFAULT_INVOICE_TABLE_COLUMNS). The
  // locked columns (checkbox, Invoice #, Action) are rendered inline in the row.
  const renderInvoiceCell = (key, invoice) => {
    const td = (content, cls = "") => <td key={key} className={`px-6 py-4 ${cls}`}>{content}</td>;
    if (INVOICE_DATE_COLUMNS.has(key)) return td(fmtInvoiceDate(invoice[key]), "whitespace-nowrap");
    if (INVOICE_TEXT_COLUMNS.has(key)) return td(invoice[key] || "-");
    switch (key) {
      case "deal": return td(invoice.items?.[0]?.deal?.dealName || "N/A");
      case "status":
        return td(
          <span
            className={`px-3 py-1 text-xs font-semibold rounded-full ${invoice.status === "paid"
              ? "bg-green-100 text-green-700"
              : invoice.status === "partially_paid"
                ? "bg-purple-100 text-purple-700"
                : "bg-red-100 text-red-700"
              }`}
          >
            {invoice.status === "partially_paid" ? "Partially Paid" : invoice.status}
          </span>
        );
      case "total":
        return td(
          <>
            {invoice.total
              ? Number(invoice.total).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
              : "-"}{" "}
            {invoice.currency}
          </>,
          "font-semibold whitespace-nowrap"
        );
      case "paid": return td(`${formatCurrency(getPaymentBreakdown(invoice).paid)} ${invoice.currency}`, "text-green-600 font-medium whitespace-nowrap");
      case "balance": return td(`${formatCurrency(getPaymentBreakdown(invoice).balance)} ${invoice.currency}`, "text-red-600 font-medium whitespace-nowrap");
      case "preferredValue": return td(<PreferredCurrencyCell invoice={invoice} />, "whitespace-nowrap");
      case "preferredPaid": return td(<PaidPreferredCurrencyCell invoice={invoice} />, "whitespace-nowrap");
      case "preferredBalance": return td(<BalancePreferredCurrencyCell invoice={invoice} />, "whitespace-nowrap");
      case "assignTo": return td(invoice.assignTo ? `${invoice.assignTo.firstName} ${invoice.assignTo.lastName}` : "N/A");
      // Old records may still say "Performa Invoice"
      case "invoiceType": return td(invoice.invoiceType === "Performa Invoice" ? "Proforma Invoice" : invoice.invoiceType || "-", "whitespace-nowrap");
      case "clientName": return td(invoice.clientName || "-");
      case "companyName": return td(invoice.items?.[0]?.deal?.companyName || "-");
      case "createdBy": return td(invoice.createdByName || "-");
      default: return td("-");
    }
  };

  // ─── Preferred currency totals computed from statsInvoices ──────────────────
  const [preferredTotals, setPreferredTotals] = useState({
    total: 0, paid: 0, unpaid: 0, partiallyPaid: 0, partiallyPaidDue: 0,
  });

  useEffect(() => {
    const calculatePreferredTotals = async () => {
      let total = 0, paid = 0, unpaid = 0, partiallyPaid = 0, partiallyPaidDue = 0;

      for (const inv of statsInvoices) {
        const amount = Number(inv.total) || 0;
        const isPaidFamily = ["paid", "partially_paid"].includes(inv.status);
        // Partially paid invoices only count the amount actually collected so far
        const collectedAmount = isPaidFamily ? (Number(inv.amountPaid) || amount) : amount;
        const hasFrozenValue = inv.preferredCurrencyValue != null && inv.preferredCurrency === userCurrency;

        let convertedTotal = amount;
        let convertedCollected = collectedAmount;

        if (inv.currency !== userCurrency) {
          try {
            const res = await axios.get(`https://open.er-api.com/v6/latest/${inv.currency}`);
            const rate = res.data?.rates?.[userCurrency] || 1;
            convertedTotal = amount * rate;
            convertedCollected = collectedAmount * rate;
          } catch {
            convertedTotal = amount;
            convertedCollected = collectedAmount;
          }
        }

        // Frozen conversion (captured at payment time) takes precedence for the collected amount only
        if (isPaidFamily && hasFrozenValue) {
          convertedCollected = inv.preferredCurrencyValue;
        }

        // Frozen total preferred value if exists
        if (inv.totalPreferredCurrencyValue != null && inv.preferredCurrency === userCurrency) {
          convertedTotal = inv.totalPreferredCurrencyValue;
        }

        total += convertedTotal;

        if (inv.status === "paid") {
          paid += convertedCollected;
        } else if (inv.status === "unpaid") {
          unpaid += convertedTotal;
        } else if (inv.status === "partially_paid") {
          partiallyPaid += convertedCollected;
          partiallyPaidDue += Math.max(convertedTotal - convertedCollected, 0);
        }
      }

      setPreferredTotals({ total, paid, unpaid, partiallyPaid, partiallyPaidDue });
    };

    calculatePreferredTotals();
  }, [statsInvoices, userCurrency]);

  const formatPreferred = (amount) =>
    amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <div className="p-6">
      {/* Compact Toolbar Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between bg-white border-b border-gray-200 px-6 py-3 mb-4 shadow-sm rounded-t-lg">
        <div className="flex items-center gap-3">
          <div>
            <h1 className="text-gray-900  flex items-center gap-3"><Receipt />Invoices</h1>
            <p className="text-base text-slate-600 mt-1">Manage and track your invoices and payments</p>
          </div>
          <button
            onClick={() => updateFilter("showFilters", showFilters ? "" : "true", setShowFilters)}
            className="flex items-center gap-2 px-3 py-1.5 text-gray-700 hover:bg-gray-100 rounded-md font-medium text-sm transition-colors border border-gray-200 bg-white"
          >
            <Filter className="w-4 h-4" />
            <span>Invoice Filter</span>
            <ChevronDown className={`w-4 h-4 transition-transform ${showFilters ? "rotate-180" : ""}`} />
          </button>
        </div>
        <div className="flex items-center justify-between md:justify-end gap-2 mt-3 md:mt-0 w-full md:w-auto">
          <div className="flex items-center bg-gray-100 rounded-md p-0.5 border border-gray-200">
            <button
              onClick={() => setViewMode("list")}
              className={`p-1 rounded transition-colors ${viewMode === "list"
                ? "bg-white text-blue-600 shadow-sm"
                : "text-gray-500 hover:text-gray-700"
                }`}
              title="List View"
            >
              <List className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode("kanban")}
              className={`p-1 rounded transition-colors ${viewMode === "kanban"
                ? "bg-white text-blue-600 shadow-sm"
                : "text-gray-500 hover:text-gray-700"
                }`}
              title="Kanban View"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>
          {(user?.role?.name?.toLowerCase() === "admin" || !!user?.role?.permissions?.create_invoice) && (
            <button
              onClick={() => { setEditingInvoice(null); openModal(); }}
              className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-md text-sm font-medium shadow-sm flex items-center gap-2"
            >
              <Plus className="w-4 h-4" /> Create Invoice
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Filters */}
      {showFilters && (
        <div className="mb-6 bg-white border border-gray-200 rounded-lg p-4 shadow-sm animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
            <div className="flex items-center gap-2 w-full h-[48px]">
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => updateFilter("startDate", e.target.value, setDateFilter)}
                title="Filter by Date"
                className="border border-gray-200 rounded-lg px-3 py-2 bg-white text-sm w-full flex-1 h-[48px] focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-600"
              />
              {dateFilter && (
                <button
                  type="button"
                  onClick={() => {
                    updateFilter("startDate", "", setDateFilter);
                  }}
                  className="px-3 py-2 text-sm bg-gray-200 hover:bg-gray-300 rounded-lg h-[48px] flex-shrink-0 text-gray-700 font-medium"
                  title="Clear date filter"
                >
                  <X size={16} />
                </button>
              )}
            </div>
            <select
              className="w-full p-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white block text-sm h-[48px]"
              value={filterAssignTo}
              onChange={(e) => updateFilter("assignedTo", e.target.value, setFilterAssignTo)}
            >
              <option value="">All Users</option>
              {[...new Set(invoices.map((inv) => inv.assignTo?._id))].map((userId) => {
                const u = invoices.find((inv) => inv.assignTo?._id === userId)?.assignTo;
                return (
                  <option key={userId} value={userId}>
                    {u ? `${u.firstName} ${u.lastName}` : "Unknown"}
                  </option>
                );
              })}
            </select>
            <select
              className="w-full p-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white block text-sm h-[48px]"
              value={filterStatus}
              onChange={(e) => updateFilter("status", e.target.value, setFilterStatus)}
            >
              <option value="">All Status</option>
              <option value="paid">Paid</option>
              <option value="unpaid">Unpaid</option>
              <option value="partially_paid">Partially Paid</option>
            </select>
            <div className="flex items-center gap-2">
              {canUseDataTools() && (
                <button
                  onClick={handleExportInvoices}
                  disabled={exporting}
                  className="text-gray-500 hover:text-gray-700 p-1.5 rounded-md hover:bg-gray-100 transition-colors disabled:opacity-60 h-[48px] flex items-center justify-center flex-1 border border-gray-200 bg-white"
                  title={exporting ? "Exporting..." : "Export"}
                >
                  <Download className="h-5 w-5" />
                </button>
              )}
              <div className="flex items-center border border-gray-200 rounded-lg bg-white px-3 w-full h-[48px] focus-within:ring-2 focus-within:ring-blue-500 flex-[3]">
                <MagnifyingGlassIcon className="h-5 w-5 text-gray-400 flex-shrink-0" />
                <input
                  type="text"
                  placeholder="Search Invoice #"
                  className="ml-2 w-full py-2 outline-none text-gray-700 text-sm"
                  value={searchTerm}
                  onChange={(e) => updateFilter("search", e.target.value, setSearchTerm)}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Summary Cards — show totals across ALL filtered invoices, not just current page */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div
          className="bg-gradient-to-br from-blue-50 to-blue-100 border border-blue-200 rounded-xl p-5 shadow-sm cursor-pointer hover:shadow-md transition-all"
          onClick={() => setFilterStatus("")}
        >
          <div className="flex justify-between items-start mb-3">
            <div>
              <p className="text-sm font-medium text-gray-600 mb-1">Total Invoices</p>
              <p className="text-2xl font-bold text-gray-900">{summaryStats.total}</p>
            </div>
            <div className="p-2 bg-blue-100 rounded-xl">
              <FileText className="h-5 w-5 text-blue-600" />
            </div>
          </div>
          <div className="flex flex-col">
            <span className="text-xs text-gray-500 mb-1">Total Value ({userCurrency})</span>
            <span className="text-xl font-bold text-gray-800">{currencySymbol} {formatPreferred(preferredTotals.total)}</span>
          </div>
        </div>

        <div
          className="bg-gradient-to-br from-green-50 to-green-100 border border-green-200 rounded-xl p-5 shadow-sm cursor-pointer hover:shadow-md transition-all"
          onClick={() => setFilterStatus("paid")}
        >
          <div className="flex justify-between items-start mb-3">
            <div>
              <p className="text-sm font-medium text-gray-600 mb-1">Paid Invoices</p>
              <p className="text-2xl font-bold text-green-600">{summaryStats.paid}</p>
            </div>
            <div className="p-2 bg-green-100 rounded-xl">
              <CheckCircle className="h-5 w-5 text-green-600" />
            </div>
          </div>
          <div className="flex flex-col">
            <span className="text-xs text-gray-500 mb-1">Paid Value ({userCurrency})</span>
            <span className="text-xl font-bold text-green-600">{currencySymbol} {formatPreferred(preferredTotals.paid)}</span>
          </div>
        </div>

        <div
          className="bg-gradient-to-br from-red-50 to-red-100 border border-red-200 rounded-xl p-5 shadow-sm cursor-pointer hover:shadow-md transition-all"
          onClick={() => setFilterStatus("unpaid")}
        >
          <div className="flex justify-between items-start mb-3">
            <div>
              <p className="text-sm font-medium text-gray-600 mb-1">Unpaid Invoices</p>
              <p className="text-2xl font-bold text-red-600">{summaryStats.unpaid}</p>
            </div>
            <div className="p-2 bg-red-100 rounded-xl">
              <Clock className="h-5 w-5 text-red-600" />
            </div>
          </div>
          <div className="flex flex-col">
            <span className="text-xs text-gray-500 mb-1">Unpaid Value ({userCurrency})</span>
            <span className="text-xl font-bold text-red-600">{currencySymbol} {formatPreferred(preferredTotals.unpaid)}</span>
          </div>
        </div>

        <div
          className="bg-gradient-to-br from-purple-50 to-purple-100 border border-purple-200 rounded-xl p-5 shadow-sm cursor-pointer hover:shadow-md transition-all"
          onClick={() => setFilterStatus("partially_paid")}
        >
          <div className="flex justify-between items-start mb-3">
            <div>
              <p className="text-sm font-medium text-gray-600 mb-1">Partially Paid</p>
              <p className="text-2xl font-bold text-purple-600">{summaryStats.partiallyPaid}</p>
            </div>
            <div className="p-2 bg-purple-100 rounded-xl">
              <Receipt className="h-5 w-5 text-purple-600" />
            </div>
          </div>
          <div className="flex flex-col">
            <span className="text-xs text-gray-500 mb-1">Collected Value ({userCurrency})</span>
            <span className="text-xl font-bold text-purple-600">
              {currencySymbol} {formatPreferred(preferredTotals.partiallyPaid)}
            </span>
            <div className="mt-2 pt-2 border-t border-purple-200/60 flex items-center justify-between text-xs">
              <span className="text-purple-700 font-medium">Due:</span>
              <span className="font-semibold text-red-600">
                {currencySymbol} {formatPreferred(preferredTotals.partiallyPaidDue || 0)}
              </span>
            </div>
          </div>
        </div>

      </div>

      {waitingOnly && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4 flex flex-wrap justify-between items-center gap-2">
          <span className="text-sm text-blue-800">
            Showing only invoices <strong>waiting on client payment</strong> that will earn you an incentive
            {waitingHidden > 0 && `. ${waitingHidden} more ${waitingHidden === 1 ? "is" : "are"} assigned to someone else, so not listed here.`}
          </span>
          <button
            onClick={() => navigate(`/${tenantSlug}/invoices`)}
            className="text-sm text-blue-700 hover:text-blue-900 font-medium px-3 py-1 rounded-md hover:bg-blue-100 transition-colors"
          >
            Show all invoices
          </button>
        </div>
      )}

      {statusFilter === "pending" && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-4 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <Receipt className="h-5 w-5 text-yellow-600" />
            <span className="text-yellow-800">
              Showing only <strong>Pending Invoices</strong>
            </span>
          </div>
          <button
            onClick={() => navigate("/invoices")}
            className="text-sm text-yellow-600 hover:text-yellow-800 font-medium px-3 py-1 rounded-md hover:bg-yellow-100 transition-colors"
          >
            Clear Filter
          </button>
        </div>
      )}

      <InvoiceModal onInvoiceSaved={handleInvoiceSaved} editingInvoice={editingInvoice} />



      {/* Bulk Delete Bar */}
      {selectedInvoices.length > 0 && (
        <div className="mb-4 mt-4 flex items-center justify-between bg-red-50 border border-red-200 rounded-lg p-3">
          <div className="flex items-center gap-3">
            <span className="text-sm text-red-700 font-medium">
              {selectedInvoices.length} invoice{selectedInvoices.length > 1 ? "s" : ""} selected
            </span>
            <button
              onClick={handleBulkDelete}
              disabled={isBulkDeleting}
              className="px-3 py-1.5 bg-red-600 text-white rounded-md hover:bg-red-700 disabled:bg-red-400 disabled:cursor-not-allowed text-sm font-medium flex items-center gap-2"
            >
              <Trash2 size={14} />
              {isBulkDeleting ? "Deleting..." : `Delete Selected (${selectedInvoices.length})`}
            </button>
            <button
              onClick={handleClearSelection}
              className="px-3 py-1.5 text-sm text-red-600 hover:text-red-800 hover:bg-red-100 rounded-md transition-colors"
            >
              Clear selection
            </button>
          </div>
        </div>
      )}

      {/* Table top-right: month filter (Issue / Due date) + Columns (Admin) */}
      <div className="mt-6 flex flex-wrap items-center justify-end gap-2">
        <div className="flex items-center rounded-lg border border-gray-200 bg-white p-0.5 text-xs" title="Which date the month filter uses">
          {[["issue", "Issue date"], ["due", "Due date"]].map(([by, label]) => (
            <button
              key={by}
              type="button"
              onClick={() => setMonthDate(by)}
              className={`rounded-md px-2.5 py-1.5 font-medium transition-colors ${monthBy === by ? "bg-blue-50 text-blue-700" : "text-gray-500 hover:text-gray-700"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex items-center rounded-lg border border-gray-200 bg-white">
          <button
            type="button"
            onClick={() => setMonth(shiftMonthKey(monthFilter || thisMonthKey(), monthFilter ? -1 : 0))}
            className="rounded-l-lg p-2 text-gray-500 hover:bg-gray-50 hover:text-gray-700"
            title="Previous month"
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => !monthFilter && setMonth(thisMonthKey())}
            className={`min-w-[96px] px-2 py-1.5 text-center text-sm font-medium ${monthFilter ? "text-gray-800" : "text-gray-500 hover:text-gray-700"}`}
            title={monthFilter ? "" : "Show this month"}
          >
            {monthFilter ? monthKeyLabel(monthFilter) : "All months"}
          </button>
          <button
            type="button"
            onClick={() => setMonth(shiftMonthKey(monthFilter || thisMonthKey(), monthFilter ? 1 : 0))}
            className="rounded-r-lg p-2 text-gray-500 hover:bg-gray-50 hover:text-gray-700"
            title="Next month"
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        {monthFilter && (
          <button
            type="button"
            onClick={() => setMonth("")}
            className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-50"
            title="Show all months"
          >
            All
          </button>
        )}
        {isAdmin && viewMode === "list" && (
          <button
            type="button"
            onClick={() => setShowColumnsModal(true)}
            className="flex items-center gap-2 rounded-lg bg-gray-200 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-300"
            title="Choose which columns every user sees in the invoices table"
          >
            <Columns3 className="h-4 w-4" /> Columns
          </button>
        )}
      </div>

      {/* Table Columns picker (Admin only) — applies to every user */}
      {isAdmin && (
        <LeadColumnsModal
          open={showColumnsModal}
          onOpenChange={setShowColumnsModal}
          columns={tableColumns.filter((c) => INVOICE_TABLE_COLUMN_LABELS[c.key])}
          getLabel={getColumnLabel}
          lockedLabels={["Select (checkbox)", "Invoice #", "Action"]}
          onSave={(columns) => saveTableColumns({ columns })}
          onReset={() => saveTableColumns({ reset: true })}
          saving={savingColumns}
          description="Choose which columns show on the Invoices table. Drag the handle (or use the arrows) to change the order. This applies to every user."
        />
      )}

      {/* Table or Kanban View */}
      {viewMode === "list" ? (
        <>
          <div className="bg-white mt-3 rounded-xl shadow-md overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-100 text-gray-600 uppercase text-xs">
                <tr>
                  <th className="px-4 py-3">
                    <input
                      type="checkbox"
                      className={selectableInvoices.length === 0 && filteredInvoices.length > 0 ? "hidden" : ""}
                      onChange={handleSelectAll}
                      checked={isAllSelected}
                      ref={(input) => {
                        if (input) {
                          input.indeterminate = !isAllSelected && selectedInvoices.length > 0;
                        }
                      }}
                    />
                  </th>
                  <th className="px-6 py-3">Invoice #</th>
                  {visibleTableColumns.map((col) => (
                    <th key={col.key} className="px-6 py-3 whitespace-nowrap">{getColumnLabel(col.key)}</th>
                  ))}
                  <th className="px-6 py-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {paginatedInvoices.map((invoice, index) => (
                  <tr key={invoice._id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3">
                      {!invoice.readOnly && <input
                        type="checkbox"
                        onChange={() => handleCheckboxChange(invoice._id)}
                        checked={selectedInvoices.includes(invoice._id)}
                      />}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        {/* fixed-width slot keeps invoice numbers lined up */}
                        <span className="w-5 flex-shrink-0">
                          <IncentiveIndicator incentive={incentiveByInvoice[invoice._id]} />
                        </span>
                        <button
                          onClick={() => handleInvoiceClick(invoice._id)}
                          className="text-blue-600 hover:text-blue-800 hover:underline font-medium"
                        >
                          {invoice.invoicenumber}
                        </button>
                      </div>
                    </td>
                    {visibleTableColumns.map((col) => renderInvoiceCell(col.key, invoice))}
                    <td className="px-6 py-4 text-center relative">
                      <button
                        onClick={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          const spaceBelow = window.innerHeight - rect.bottom;
                          const position = spaceBelow > 200 ? "below" : "above";
                          setOpenIndex(openIndex === index ? null : index);
                          setDropdownButton({ rect, position });
                        }}
                        className="p-2 rounded-full hover:bg-gray-100 text-gray-500"
                      >
                        <FaEllipsisV />
                      </button>

                      {openIndex === index &&
                        ReactDOM.createPortal(
                          <div
                            ref={dropdownRef}
                            className="absolute z-50 bg-white border rounded-md shadow-lg"
                            style={{
                              top:
                                dropdownButton?.position === "below"
                                  ? dropdownButton.rect.bottom + window.scrollY
                                  : dropdownButton.rect.top +
                                  window.scrollY -
                                  (dropdownRef.current?.offsetHeight || 150),
                              left: dropdownButton
                                ? dropdownButton.rect.right +
                                  window.scrollX -
                                  (dropdownRef.current?.offsetWidth || 128)
                                : 0,
                              minWidth: "8rem",
                            }}
                          >
                            {!invoice.readOnly && <button
                              className="block w-full text-left px-4 py-2 text-sm hover:bg-gray-100"
                              onClick={() => handleSendEmail(invoice._id)}
                            >
                              Send to Email
                            </button>}
                            <button
                              className="block w-full text-left px-4 py-2 text-sm hover:bg-gray-100"
                              onClick={() => { setOpenIndex(null); setPreviewInvoice(invoice); }}
                            >
                              Preview
                            </button>
                            {canUseDataTools() && (
                              <button
                                className="block w-full text-left px-4 py-2 text-sm hover:bg-gray-100"
                                onClick={() => downloadInvoice(invoice._id, invoice.invoicenumber)}
                              >
                                Download
                              </button>
                            )}
                            {invoice.status !== "paid" && !invoice.readOnly && (
                              <button
                                className="block w-full text-left px-4 py-2 text-sm hover:bg-gray-100"
                                onClick={() => handleEdit(invoice)}
                              >
                                Edit
                              </button>
                            )}
                            {/* Sales incentive — paid invoices only */}
                            {incentiveByInvoice[invoice._id] && (
                              <IncentiveMenuItem
                                incentive={incentiveByInvoice[invoice._id]}
                                onOpen={() => { setOpenIndex(null); navigate(`/${tenantSlug}/incentives/${incentiveByInvoice[invoice._id]._id}`); }}
                              />
                            )}
                            {!invoice.readOnly && <button
                              className="block w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                              onClick={() => confirmDelete(invoice)}
                            >
                              Delete
                            </button>}
                          </div>,
                          document.body
                        )}
                    </td>
                  </tr>
                ))}

                {filteredInvoices.length === 0 && (
                  <tr>
                    <td colSpan={visibleTableColumns.length + 3} className="text-center py-6 text-gray-400">
                      No invoices found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between mt-4">
              <div className="flex items-center">
                <span className="text-sm text-gray-700 mr-4">
                  Showing {(currentPage - 1) * itemsPerPage + 1} to{" "}
                  {Math.min(currentPage * itemsPerPage, filteredInvoices.length)} of{" "}
                  {filteredInvoices.length} entries
                </span>

                <div className="flex space-x-1">
                  <button
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                    className="px-3 py-1 rounded-md border text-sm disabled:opacity-50"
                  >
                    Previous
                  </button>

                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let pageNum;
                    if (totalPages <= 5) {
                      pageNum = i + 1;
                    } else if (currentPage <= 3) {
                      pageNum = i + 1;
                    } else if (currentPage >= totalPages - 2) {
                      pageNum = totalPages - 4 + i;
                    } else {
                      pageNum = currentPage - 2 + i;
                    }

                    return (
                      <button
                        key={pageNum}
                        onClick={() => handlePageChange(pageNum)}
                        className={`px-3 py-1 rounded-md border text-sm ${currentPage === pageNum ? "bg-blue-500 text-white" : ""
                          }`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}

                  <button
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    className="px-3 py-1 rounded-md border text-sm disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      ) : (
        <InvoicePipelineView
          invoices={filteredInvoices}
          handleStatusChange={handleStatusChange}
          CURRENCY_SYMBOLS={CURRENCY_SYMBOLS}
          userCurrency={userCurrency}
          tenantSlug={tenantSlug}
          handleSendEmail={handleSendEmail}
          downloadInvoice={downloadInvoice}
          handlePreview={setPreviewInvoice}
          handleEdit={handleEdit}
          confirmDelete={confirmDelete}
        />
      )}

      {/* Send to Email: confirm To + CC first */}
      <SendInvoiceEmailModal
        invoiceId={emailConfirmId}
        onClose={() => setEmailConfirmId(null)}
        onSend={(recipients) => {
          const id = emailConfirmId;
          setEmailConfirmId(null);
          sendInvoiceEmail(id, recipients); // shows the "Email Status" box below
        }}
      />

      {/* Email Sending Modal */}
      <Dialog open={emailModalOpen} onOpenChange={setEmailModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Email Status</DialogTitle>
          </DialogHeader>
          <div className="py-6 text-center">
            {emailStatus === "loading" && (
              <p className="text-blue-600 font-medium animate-pulse">{emailMessage}</p>
            )}
            {emailStatus === "success" && (
              <p className="text-green-600 font-semibold">{emailMessage}</p>
            )}
            {emailStatus === "error" && (
              <p className="text-red-600 font-semibold">{emailMessage}</p>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Confirm Delete</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p>Are you sure you want to delete invoice #{invoiceToDelete?.invoicenumber}?</p>
            <p className="text-sm text-gray-500 mt-2">This action cannot be undone.</p>
          </div>
          <div className="flex justify-end space-x-3">
            <button
              onClick={() => setDeleteConfirmOpen(false)}
              className="px-4 py-2 border rounded-md text-sm"
            >
              Cancel
            </button>
            <button
              onClick={() => handleDelete(invoiceToDelete?._id)}
              className="px-4 py-2 bg-red-600 text-white rounded-md text-sm"
            >
              Delete
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Bulk Delete Confirmation Modal */}
      <Dialog open={isBulkDeleteModalOpen} onOpenChange={setIsBulkDeleteModalOpen}>
        <DialogContent className="max-w-sm p-6">
          <DialogHeader>
            <DialogTitle>Confirm Bulk Delete</DialogTitle>
          </DialogHeader>
          <p>
            Are you sure you want to delete <strong>{selectedInvoices.length}</strong> invoice(s)?
          </p>
          <p className="text-sm text-red-600 mt-2">This action cannot be undone.</p>
          <div className="mt-6 flex justify-end space-x-3">
            <button
              onClick={() => setIsBulkDeleteModalOpen(false)}
              className="px-4 py-2 rounded bg-gray-200 hover:bg-gray-300"
            >
              Cancel
            </button>
            <button
              onClick={handleBulkDeleteConfirm}
              disabled={isBulkDeleting}
              className="px-4 py-2 rounded bg-red-600 text-white hover:bg-red-700 disabled:bg-red-400 disabled:cursor-not-allowed"
            >
              {isBulkDeleting ? "Deleting..." : "Delete All"}
            </button>
          </div>
        </DialogContent>
      </Dialog>

      <InvoicePreviewModal invoice={previewInvoice} onClose={() => setPreviewInvoice(null)} />

      {/* Download PDF Modal */}
      <Dialog open={downloadModalOpen} onOpenChange={setDownloadModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Download Status</DialogTitle>
          </DialogHeader>
          <div className="py-6 text-center">
            {downloadStatus === "loading" && (
              <p className="text-blue-600 font-medium animate-pulse">{downloadMessage}</p>
            )}
            {downloadStatus === "success" && (
              <p className="text-green-600 font-semibold">{downloadMessage}</p>
            )}
            {downloadStatus === "error" && (
              <p className="text-red-600 font-semibold">{downloadMessage}</p>
            )}
          </div>
        </DialogContent>
      </Dialog>

    </div>
  );
};

export default InvoiceHead;