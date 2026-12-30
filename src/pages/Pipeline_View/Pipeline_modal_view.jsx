import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
} from "react";
import { useParams, useNavigate, useLocation, Link } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import { validateForm, requiredFields, requiredString } from "../../utils/formValidation";
import { isTeamManager, personLabel } from "../../utils/roles";
import useTeamManagers, { managerOptionLabel } from "../../hooks/useTeamManagers";
import ManagerReplaceWarning from "../../components/ManagerReplaceWarning";

const dealEditRequiredSchema = requiredFields({
  dealName: requiredString("Deal name"),
  companyName: requiredString("Company name"),
});
import "react-toastify/dist/ReactToastify.css";
import {
  ArrowLeft,
  Calendar,
  FileText,
  Mail,
  Paperclip,
  Tag,
  Trash2,
  Clock,
  User,
  Building,
  Building2,
  DollarSign,
  CheckCircle,
  XCircle,
  AlertCircle,
  Download,
  Eye,
  ChevronRight,
  ChevronLeft,
  Phone,
  MapPin,
  Globe,
  Briefcase,
  BookOpen,
  X,
  FileImage,
  File as FileIcon,
  Plus,
  Edit,
  RefreshCw,
  Archive,
  Save,
  Sparkles,
  Activity,
  Send,
  AlertTriangle,
  UserCheck,
  LocateFixed,
  Package,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie,
  Legend,
} from "recharts";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import PhoneInput from "react-phone-input-2";
import "react-phone-input-2/lib/style.css";
import { getNames } from "country-list";
import useLostDealModal from "../LostDealModal/LossDeal";
import LostDealModal from "../LostDealModal/ModalLoss";
import { useModal } from "../../context/ModalContext";
import InvoiceModal from "../invoice/InvoiceModal.jsx";
import SendInvoiceEmailModal from "../invoice/SendInvoiceEmailModal.jsx";
import MeetingModal from "../meetings/MeetingModal.jsx";
import useMeetings from "../meetings/useMeetings.js";
import LinkedTasksTargetsTab from "../../components/LinkedTasksTargetsTab";
import CurrencyLogo, {
  resolveDealCurrency,
  formatDealValueWithCurrency,
} from "../../components/CurrencyLogo";

// Email validation function
const validateEmail = (email) => {
  if (!email) return true; // Empty is allowed (not required)
  const emailRegex = /^[^\s@]+@([^\s@]+\.)+[^\s@]+$/;
  return emailRegex.test(email);
};

// Phone number validation function - stricter validation
const validatePhoneNumber = (phone) => {
  if (!phone) return true; // Empty is allowed (not required)
  const cleaned = phone.replace(/[\s\-().]/g, "");
  if (!/^[+]?[0-9]/.test(cleaned)) return false;
  const withoutPlus = cleaned.startsWith("+") ? cleaned.slice(1) : cleaned;
  if (withoutPlus.length < 7 || withoutPlus.length > 15) return false;
  if (!/^\d+$/.test(withoutPlus)) return false;
  if (/^(\d)\1+$/.test(withoutPlus)) return false;
  if (withoutPlus.length < 10 && withoutPlus.startsWith("0")) return false;
  return true;
};

// True when the phone value is just a dial code with no subscriber digits typed yet
const isEffectivelyEmptyPhone = (phone) => {
  if (!phone) return true;
  return phone.replace(/\D/g, "").length <= 3;
};

const currencyOptions = [
  { code: "USD", label: "🇺🇸 USD" },
  { code: "EUR", label: "🇪🇺 EUR" },
  { code: "INR", label: "🇮🇳 INR" },
  { code: "GBP", label: "🇬🇧 GBP" },
  { code: "JPY", label: "🇯🇵 JPY" },
  { code: "AUD", label: "🇦🇺 AUD" },
  { code: "CAD", label: "🇨🇦 CAD" },
  { code: "CHF", label: "🇨🇭 CHF" },
  { code: "MYR", label: "🇲🇾 MYR" },
  { code: "AED", label: "🇦🇪 AED" },
  { code: "SGD", label: "🇸🇬 SGD" },
  { code: "ZAR", label: "🇿🇦 ZAR" },
  { code: "SAR", label: "🇸🇦 SAR" },
];

const phoneInputStyle = {
  width: "100%",
  height: "42px",
  fontSize: "0.875rem",
  paddingLeft: "55px",
  borderRadius: "0.5rem",
  border: "none",
};

const phoneButtonStyle = {
  borderRadius: "0.5rem 0 0 0.5rem",
  height: "42px",
  background: "var(--theme-surface)",
  border: "none",
  borderRight: "1px solid var(--theme-border)",
};

// ─────────────────────────────────────────────
// File helper utilities
// ─────────────────────────────────────────────
const getFileExtension = (filename = "") =>
  filename.split(".").pop()?.toLowerCase() || "";

const getFileCategory = (name = "", mimeType = "") => {
  const ext = getFileExtension(name);
  const mime = mimeType.toLowerCase();
  if (
    mime.startsWith("image/") ||
    ["jpg", "jpeg", "png", "gif", "webp"].includes(ext)
  )
    return "image";
  if (mime === "application/pdf" || ext === "pdf") return "pdf";
  if (
    mime === "text/plain" ||
    mime === "text/csv" ||
    ["txt", "csv"].includes(ext)
  )
    return "text";
  return "other";
};

const canPreview = (name, mimeType) =>
  ["image", "pdf", "text"].includes(getFileCategory(name, mimeType));

const formatFileSize = (bytes) => {
  if (!bytes || bytes === 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const FILE_STYLES = {
  image: { bg: "bg-green-100", icon: "text-green-600" },
  pdf: { bg: "bg-red-100", icon: "text-red-600" },
  text: { bg: "bg-yellow-100", icon: "text-yellow-600" },
  other: { bg: "bg-blue-100", icon: "text-blue-600" },
};

// Proposal status colors — matches ProposalHead.jsx's STATUS_STYLES exactly,
// so a proposal's status pill looks the same everywhere it's shown.
// ─────────────────────────────────────────────
// Deal Analysis Scoring Engine & Stage Actions (Reused from Deal Analysis & Intelligence module)
// ─────────────────────────────────────────────
const STAGE_ACTIONS = {
  Qualification: {
    actions: ["Manage Follow-ups & History", "Send Proposal"],
    nextStep: "Move to Proposal Sent",
    label: "Need Attention",
  },
  "Proposal Sent-Negotiation": {
    actions: ["Manage Follow-ups & History", "Send Invoice"],
    nextStep: "Move to Invoice Sent",
    label: "Follow-up Needed",
  },
  "Invoice Sent": {
    actions: ["Manage Follow-ups & History", "Convert to Won"],
    nextStep: "Mark as Won",
    label: "Payment Pending",
  },
  "Closed Won": {
    actions: ["View in CLV Dashboard"],
    nextStep: "Track in CLV",
    label: "Deal Closed",
  },
  "Closed Lost": {
    actions: ["Review Loss Reasons"],
    nextStep: "Analyze Loss",
    label: "Deal Lost",
  },
};

const STAGE_BASE_SCORES = {
  Qualification: 0,
  "Proposal Sent-Negotiation": 15,
  "Invoice Sent": 40,
  "Closed Won": 100,
  "Closed Lost": 0,
};

const extractNumericValue = (value) => {
  if (!value) return 0;
  if (typeof value === "number") return value;
  const cleaned = String(value).replace(/[₹$,]/g, "").trim();
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : num;
};

const getDaysSinceUpdate = (updatedAt) => {
  if (!updatedAt) return null;
  const lastUpdate = new Date(updatedAt);
  const today = new Date();
  return Math.floor((today - lastUpdate) / (1000 * 60 * 60 * 24));
};

const calculateFollowUpScore = (deal) => {
  if (!deal || !deal.followUpDate) return 0;
  const daysUntilFollowUp = Math.ceil(
    (new Date(deal.followUpDate) - new Date()) / (1000 * 60 * 60 * 24),
  );
  if (daysUntilFollowUp < -365) return -50;
  if (daysUntilFollowUp < -90) return -40;
  if (daysUntilFollowUp < -30) return -35;
  if (daysUntilFollowUp < -14) return -30;
  if (daysUntilFollowUp < -7) return -20;
  if (daysUntilFollowUp < 0) return -10;
  if (daysUntilFollowUp <= 3) return 20;
  if (daysUntilFollowUp <= 7) return 15;
  if (daysUntilFollowUp <= 14) return 10;
  return 0;
};

const calculateActivityScore = (deal) => {
  if (!deal) return 0;
  const daysSinceUpdate = getDaysSinceUpdate(deal.updatedAt) || 0;
  if (daysSinceUpdate > 14) return -30;
  if (daysSinceUpdate > 7) return -15;
  return 0;
};

const calculateValueScore = (deal) => {
  if (!deal) return 0;
  const numericValue = extractNumericValue(deal.value);
  if (numericValue >= 500000) return 10;
  if (numericValue >= 100000) return 5;
  return 0;
};

const calculateStageScore = (deal) => {
  if (!deal) return 0;
  return STAGE_BASE_SCORES[deal.stage] || 0;
};

const calculateDealAnalysisScore = (
  deal,
  weights = {
    followUpWeight: 25,
    activityWeight: 25,
    valueWeight: 20,
    stageWeight: 30,
  },
) => {
  if (!deal) return 0;
  if (deal.stage === "Closed Won") return 100;
  if (deal.stage === "Closed Lost") return 0;

  const baseScore = 50;
  const followUpScore = calculateFollowUpScore(deal);
  const activityScore = calculateActivityScore(deal);
  const valueScore = calculateValueScore(deal);
  const stageScore = calculateStageScore(deal);

  const weightedScore =
    followUpScore * (weights.followUpWeight / 100) +
    valueScore * (weights.valueWeight / 100) +
    stageScore * (weights.stageWeight / 100) +
    activityScore * (weights.activityWeight / 100);

  const finalScore = baseScore + weightedScore;
  return Math.max(0, Math.min(100, Math.round(finalScore)));
};

const getDealAnalysisFactors = (deal) => {
  if (!deal) return [];
  const factors = [];
  const followUpScore = calculateFollowUpScore(deal);
  if (followUpScore !== 0)
    factors.push({ factor: "Follow-up Recency", impact: followUpScore });
  const activityScore = calculateActivityScore(deal);
  if (activityScore !== 0)
    factors.push({ factor: "Activity Gap", impact: activityScore });
  const valueScore = calculateValueScore(deal);
  if (valueScore !== 0)
    factors.push({ factor: "Deal Value Tier", impact: valueScore });
  const stageScore = calculateStageScore(deal);
  if (stageScore !== 0)
    factors.push({ factor: "Stage Bonus", impact: stageScore });
  return factors;
};

const getWeightedScoreBreakdown = (
  deal,
  weights = {
    followUpWeight: 25,
    activityWeight: 25,
    valueWeight: 20,
    stageWeight: 30,
  },
) => {
  if (!deal) return { base: 50, components: [], total: 50 };

  if (deal.stage === "Closed Won") {
    return {
      base: 100,
      components: [
        {
          name: "Closed Won Status",
          detail: "Deal successfully won and closed",
          pts: 100,
        },
      ],
      total: 100,
    };
  }

  if (deal.stage === "Closed Lost") {
    return {
      base: 0,
      components: [
        {
          name: "Closed Lost Status",
          detail: deal.lossReason
            ? `Loss Reason: ${deal.lossReason}`
            : "Deal closed lost",
          pts: 0,
        },
      ],
      total: 0,
    };
  }

  const base = 50;
  const followUpRaw = calculateFollowUpScore(deal);
  const activityRaw = calculateActivityScore(deal);
  const valueRaw = calculateValueScore(deal);
  const stageRaw = calculateStageScore(deal);

  const followUpPts = Math.round(followUpRaw * (weights.followUpWeight / 100));
  const activityPts = Math.round(activityRaw * (weights.activityWeight / 100));
  const valuePts = Math.round(valueRaw * (weights.valueWeight / 100));
  const stagePts = Math.round(stageRaw * (weights.stageWeight / 100));

  const components = [];

  if (deal.stage) {
    components.push({
      name: `Stage Bonus ("${deal.stage}")`,
      detail: `30% weight of ${stageRaw} stage pts`,
      pts: stagePts,
    });
  }

  if (deal.followUpDate) {
    const daysUntil = Math.ceil(
      (new Date(deal.followUpDate) - new Date()) / 86400000,
    );
    const detailText =
      daysUntil < 0
        ? `${Math.abs(daysUntil)} day(s) overdue`
        : `Scheduled in ${daysUntil} day(s)`;
    components.push({
      name: "Follow-up Recency",
      detail: `${detailText} (25% weight of ${followUpRaw >= 0 ? "+" : ""}${followUpRaw} pts)`,
      pts: followUpPts,
    });
  }

  const daysInactive = getDaysSinceUpdate(deal.updatedAt) || 0;
  if (activityPts !== 0) {
    components.push({
      name: "Activity Gap",
      detail: `Last updated ${daysInactive} day(s) ago (25% weight)`,
      pts: activityPts,
    });
  }

  if (valuePts > 0) {
    const numericVal = extractNumericValue(deal.value);
    components.push({
      name: "Deal Value Tier",
      detail: `Value ${deal.currency || "USD"} ${numericVal.toLocaleString()} (20% weight)`,
      pts: valuePts,
    });
  }

  const total = Math.max(
    0,
    Math.min(100, base + stagePts + followUpPts + activityPts + valuePts),
  );

  return { base, components, total };
};

const PROPOSAL_STATUS_STYLES = {
  draft: "bg-orange-50 text-orange-700 border-orange-200",
  sent: "bg-blue-50 text-blue-700 border-blue-200",
  "no reply": "bg-gray-50 text-gray-500 border-gray-200",
  rejection: "bg-red-50 text-red-600 border-red-200",
  success: "bg-green-50 text-green-700 border-green-200",
};

// Activity Log — icon/color per backend event type (Pipeline_modal_view.jsx's
// `activeTab === "activity"` panel). Keys must match dealDetail.controller.js's
// `getActivityLog` event `type` field exactly.
const ACTIVITY_TYPE_META = {
  stage_change: {
    icon: Tag,
    bg: "bg-indigo-100",
    iconColor: "text-indigo-600",
  },
  assignee_changed: {
    icon: User,
    bg: "bg-violet-100",
    iconColor: "text-violet-600",
  },
  followup: {
    icon: Calendar,
    bg: "bg-purple-100",
    iconColor: "text-purple-600",
  },
  attachment_uploaded: {
    icon: Paperclip,
    bg: "bg-blue-100",
    iconColor: "text-blue-600",
  },
  image_uploaded: { icon: FileImage, bg: "bg-blue-100", iconColor: "text-blue-600" },
  file_deleted: { icon: Trash2, bg: "bg-red-100", iconColor: "text-red-600" },
  file_restored: { icon: Paperclip, bg: "bg-green-100", iconColor: "text-green-600" },
  note_added: { icon: Edit, bg: "bg-yellow-100", iconColor: "text-yellow-600" },
  proposal_sent: {
    icon: FileText,
    bg: "bg-teal-100",
    iconColor: "text-teal-600",
  },
  proposal_status_changed: {
    icon: FileText,
    bg: "bg-teal-100",
    iconColor: "text-teal-600",
  },
  invoice_created: {
    icon: DollarSign,
    bg: "bg-green-100",
    iconColor: "text-green-600",
  },
  invoice_status_changed: {
    icon: DollarSign,
    bg: "bg-green-100",
    iconColor: "text-green-600",
  },
  // Sales incentive given / changed / cancelled on a paid invoice
  invoice_incentive: {
    icon: DollarSign,
    bg: "bg-emerald-100",
    iconColor: "text-emerald-700",
  },
  meeting_scheduled: {
    icon: Calendar,
    bg: "bg-pink-100",
    iconColor: "text-pink-600",
  },
  meeting_cancelled: {
    icon: XCircle,
    bg: "bg-red-100",
    iconColor: "text-red-600",
  },
  email_sent: { icon: Mail, bg: "bg-cyan-100", iconColor: "text-cyan-600" },
  email_scheduled: {
    icon: Mail,
    bg: "bg-cyan-100",
    iconColor: "text-cyan-600",
  },
  email_cancelled: {
    icon: XCircle,
    bg: "bg-red-100",
    iconColor: "text-red-600",
  },
  deal_created: { icon: Briefcase, bg: "bg-green-100", iconColor: "text-green-600" },
  deal_edited: { icon: Edit, bg: "bg-indigo-100", iconColor: "text-indigo-600" },
  // Invoice log: edits, every email send, deletes (kept after the invoice is gone)
  invoice_edited: { icon: Edit, bg: "bg-green-100", iconColor: "text-green-600" },
  invoice_emailed: { icon: Mail, bg: "bg-purple-100", iconColor: "text-purple-600" },
  invoice_deleted: { icon: Trash2, bg: "bg-slate-200", iconColor: "text-slate-600" },
  default: { icon: Clock, bg: "bg-slate-100", iconColor: "text-slate-600" },
};

// A paid (or partly paid) invoice that was deleted stands out in red
const activityMetaOf = (event) =>
  event.type === "invoice_deleted" && event.wasPaid
    ? { icon: AlertTriangle, bg: "bg-red-100", iconColor: "text-red-600" }
    : ACTIVITY_TYPE_META[event.type] || ACTIVITY_TYPE_META.default;

// Steps of an invoice that was deleted later get a small grey tag
const DeletedInvoiceTag = ({ event }) =>
  event.deleted && event.type !== "invoice_deleted" ? (
    <span className="ml-1.5 inline-block align-middle rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
      deleted
    </span>
  ) : null;

const activityText = (event) =>
  event.type === "invoice_deleted" && event.wasPaid ? `⚠ ${event.description}` : event.description;
const activityTextClass = (event) => (event.type === "invoice_deleted" && event.wasPaid ? " text-red-700" : "");

// ─────────────────────────────────────────────
// TextPreview — loads and shows text file content
// ─────────────────────────────────────────────
const TextPreview = ({ url }) => {
  const [content, setContent] = useState("Loading…");
  useEffect(() => {
    fetch(url)
      .then((r) => r.text())
      .then(setContent)
      .catch(() => setContent("Could not load file contents."));
  }, [url]);
  return (
    <pre className="whitespace-pre-wrap text-sm text-slate-700 bg-white p-4 rounded-lg border border-slate-200 max-h-[60vh] overflow-auto font-mono leading-relaxed">
      {content}
    </pre>
  );
};

// ─────────────────────────────────────────────
// PreviewModal — shows image / PDF / text inline
// ─────────────────────────────────────────────
const PreviewModal = ({ file, onClose }) => {
  // Close on Escape key
  useEffect(() => {
    const handler = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={onClose}
    >
      <div
        className="relative bg-white rounded-2xl shadow-2xl w-full max-w-4xl flex flex-col overflow-hidden"
        style={{ maxHeight: "92vh" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <FileText size={20} className="text-slate-500 flex-shrink-0" />
            <span className="font-medium text-slate-900 truncate text-sm">
              {file.name}
            </span>
            {file.size > 0 && (
              <span className="text-xs text-slate-400 flex-shrink-0">
                {formatFileSize(file.size)}
              </span>
            )}
          </div>
          <button
            onClick={onClose}
            className="ml-4 p-2 rounded-lg hover:bg-slate-100 transition-colors flex-shrink-0"
            title="Close (Esc)"
          >
            <X size={20} className="text-slate-600" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-auto bg-slate-50 p-3">
          {file.category === "image" && (
            <div className="flex items-center justify-center min-h-64 p-4">
              <img
                src={file.url}
                alt={file.name}
                className="max-w-full max-h-[75vh] object-contain rounded-lg shadow-md"
              />
            </div>
          )}
          {file.category === "pdf" && (
            <iframe
              src={file.url}
              title={file.name}
              className="w-full rounded-lg border-0"
              style={{ height: "75vh" }}
            />
          )}
          {file.category === "text" && (
            <div className="p-2">
              <TextPreview url={file.url} />
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex justify-end px-5 py-3 border-t border-slate-100 flex-shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────
// Notes meta helper + popup
// ─────────────────────────────────────────────
const formatNotesMeta = (deal) => {
  const authorName = deal?.notesUpdatedBy
    ? `${deal.notesUpdatedBy.firstName || ""} ${deal.notesUpdatedBy.lastName || ""}`.trim()
    : "";
  const dateLabel = deal?.notesUpdatedAt
    ? new Date(deal.notesUpdatedAt).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "";
  if (authorName && dateLabel) return `by ${authorName} · ${dateLabel}`;
  if (authorName) return `by ${authorName}`;
  if (dateLabel) return dateLabel;
  return "Tap to view full note";
};

const NotesPopup = ({ deal, onClose }) => {
  useEffect(() => {
    const handler = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg flex flex-col overflow-hidden"
        style={{ maxHeight: "80vh" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <BookOpen size={20} className="text-slate-500 flex-shrink-0" />
            <div className="min-w-0">
              <span className="font-medium text-slate-900 text-sm block">
                Notes
              </span>
              <span className="text-xs text-slate-500">
                {formatNotesMeta(deal)}
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="ml-4 p-2 rounded-lg hover:bg-slate-100 transition-colors flex-shrink-0"
            title="Close (Esc)"
          >
            <X size={20} className="text-slate-600" />
          </button>
        </div>
        <div className="flex-1 overflow-auto p-5">
          <p className="text-slate-800 whitespace-pre-wrap break-words">
            {deal.notes}
          </p>
        </div>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────
function Pipeline_modal_view() {
  const API_URL = import.meta.env.VITE_API_URL;
  const { dealId, tenantSlug } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const pipelineListPath = `/${tenantSlug}/deals${location.search}`;

  const [deal, setDeal] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // Swipe navigation between deals — the ordered list of {_id, dealName}
  // this deal was opened from (All Deals table, Rejected Deals, or a
  // Pipeline kanban column), passed via navigation state by the caller.
  const dealSequence = useMemo(
    () => location.state?.dealSequence || [],
    [location.state],
  );
  const dealSequenceIndex = dealSequence.findIndex((d) => d._id === dealId);
  const prevDealInfo =
    dealSequenceIndex > 0 ? dealSequence[dealSequenceIndex - 1] : null;
  const nextDealInfo =
    dealSequenceIndex >= 0 && dealSequenceIndex < dealSequence.length - 1
      ? dealSequence[dealSequenceIndex + 1]
      : null;

  const swipeContainerRef = useRef(null);
  const [swipeX, setSwipeX] = useState(0);
  const [isSwipeAnimating, setIsSwipeAnimating] = useState(false);

  // Tracks which dealId `deal`/`isLoading`/the swipe transform currently
  // correspond to. When the route moves to a NEW dealId, this is caught and
  // reacted to RIGHT HERE, synchronously, during this same render — not via
  // a useLayoutEffect that runs one render pass later. This is React's own
  // documented pattern for "adjusting state when a prop changes" (call a
  // setter directly in the render body, guarded by a condition comparing
  // against the previous value): React sees the update, throws away this
  // render's output before it's ever committed, and immediately re-runs the
  // component with the corrected state. A useLayoutEffect gets to the same
  // "no visible flash" result, but only by first committing the stale render
  // to the DOM and then correcting it with a second commit before paint —
  // two renders/commits for one visual frame. This collapses it to one.
  const [syncedDealId, setSyncedDealId] = useState(dealId);
  if (dealId !== syncedDealId) {
    setSyncedDealId(dealId);
    setSwipeX(0);
    setIsSwipeAnimating(false);

    const prefetched = location.state?.prefetchedDeal;
    if (prefetched && prefetched._id === dealId) {
      setDeal(prefetched);
      setIsLoading(false);
    } else {
      setDeal(null);
      setIsLoading(true);
    }
  }

  if (typeof window !== "undefined") {
    window.__renderLog = window.__renderLog || [];
    window.__renderLog.push({
      t: performance.now(),
      dealId,
      dealName: deal?.dealName,
      isLoading,
    });
  }
  const isDraggingRef = useRef(false);
  const dragStartXRef = useRef(0);
  // Live offset shared by both the mouse-drag and trackpad-wheel paths, read
  // synchronously on release/threshold so we never need swipeX itself as an
  // effect dependency (which would churn the window listeners every pixel).
  const swipeOffsetRef = useRef(0);
  // Which way the last swipe went — drives which CSS entry-animation class
  // the freshly-mounted (key={dealId}) card plays. A ref, not state: it's
  // only ever read during the render already triggered by the dealId change.
  const lastSwipeDirectionRef = useRef(null);
  const wheelResetTimerRef = useRef(null);
  // Hard gate on committing a second swipe. A single physical trackpad
  // gesture keeps firing "momentum" wheel events for a few hundred ms after
  // the fingers lift, and those events can re-cross the threshold a second
  // time — this ref is checked (and set) synchronously the instant a swipe
  // commits, so every trailing wheel/drag event is a flat no-op until the
  // next deal has landed and settled. Refs (not state) because wheel events
  // fire faster than React re-renders can be relied on to reflect in time.
  const isSwipeLockedRef = useRef(false);
  // nextDealInfo/prevDealInfo/completeSwipe are mirrored into refs so the
  // native wheel listener (attached once per deal, see below) always reads
  // their latest values without needing to be torn down and re-attached on
  // every render — that churn is itself a way to drop or double-fire events.
  const nextDealInfoRef = useRef(nextDealInfo);
  const prevDealInfoRef = useRef(prevDealInfo);
  const completeSwipeRef = useRef(null);
  // True from the moment a swipe is committed until the incoming deal lands
  // — drives a slim, fixed-position progress indicator so a slow background
  // refresh after landing never looks like nothing is happening.
  const [isSwipeTransitioning, setIsSwipeTransitioning] = useState(false);

  const SWIPE_THRESHOLD = 90;
  const SWIPE_WHEEL_THRESHOLD = 120;
  // Exit-animation duration — navigation never happens before this elapses,
  // so the exit always gets to finish playing.
  const SWIPE_DURATION_MS = 220;
  // Absolute ceiling on how much *extra* time (beyond the exit animation) we
  // give the prefetch to resolve before navigating anyway. Previously
  // navigation fired on a blind SWIPE_DURATION_MS timer regardless of the
  // fetch, so any prefetch slower than that landed the user on a page still
  // showing the OLD deal's data (just routed to the new dealId), which then
  // popped to the correct data with zero animation whenever the fetch
  // eventually resolved — the actual cause of "old deal lingers, then jumps"
  // reports, independent of any gesture/animation bug. Waiting up to this
  // ceiling means the common case (a same-datacenter API call) lands with
  // correct data already in hand, while genuinely slow responses are capped
  // rather than silently deferred forever.
  const MAX_PREFETCH_WAIT_MS = 400;
  // How long to keep new input locked out after a deal lands, to drain any
  // trailing trackpad momentum events left over from the gesture that
  // triggered the swipe in the first place.
  const SWIPE_COOLDOWN_MS = 350;

  useEffect(() => {
    nextDealInfoRef.current = nextDealInfo;
    prevDealInfoRef.current = prevDealInfo;
  });

  // Complete a swipe: slide the current card fully off-screen in the swipe
  // direction, then navigate the instant that animation finishes — never
  // later than SWIPE_DURATION_MS, no matter how slow the network is. The
  // target deal is prefetched in parallel purely as an optimization: if it
  // resolves in time, the destination renders with correct data immediately;
  // if not, we navigate anyway and the normal fetch fills it in a moment
  // later in place (no spinner, no blocking — see the isLoading guard below).
  const completeSwipe = useCallback(
    (direction) => {
      if (isSwipeLockedRef.current) return;
      const target = direction === "next" ? nextDealInfo : prevDealInfo;
      swipeOffsetRef.current = 0;
      if (!target) {
        setIsSwipeAnimating(true);
        setSwipeX(0);
        return;
      }
      // Lock immediately — every wheel/drag event from here until the next
      // deal settles is ignored, so one gesture can only ever fire once.
      isSwipeLockedRef.current = true;
      if (wheelResetTimerRef.current) {
        clearTimeout(wheelResetTimerRef.current);
        wheelResetTimerRef.current = null;
      }
      // Exit continues in the same direction the card was swiped.
      const width = swipeContainerRef.current?.offsetWidth || window.innerWidth;
      setIsSwipeAnimating(true);
      setSwipeX(direction === "next" ? width : -width);
      setIsSwipeTransitioning(true);
      lastSwipeDirectionRef.current = direction;
      setDeal(null);

      const token = getAuthToken();
      const prefetchPromise = axios
        .get(`${API_URL}/deals/${target._id}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        .then((res) => res.data)
        .catch(() => undefined);
      // Race the prefetch against a ceiling so a slow response can't push
      // navigation out indefinitely, then always wait out the exit animation
      // too (Promise.all — never navigate before either finishes).
      const boundedPrefetch = Promise.race([
        prefetchPromise,
        new Promise((resolve) => setTimeout(resolve, MAX_PREFETCH_WAIT_MS)),
      ]);
      const minExitWait = new Promise((resolve) =>
        setTimeout(resolve, SWIPE_DURATION_MS),
      );

      Promise.all([boundedPrefetch, minExitWait]).then(([prefetchedDeal]) => {
        navigate(`/${tenantSlug}/Pipelineview/${target._id}`, {
          state: { dealSequence, prefetchedDeal },
        });
      });
    },
    [nextDealInfo, prevDealInfo, navigate, tenantSlug, dealSequence, API_URL],
  );

  useEffect(() => {
    completeSwipeRef.current = completeSwipe;
  });

  // The incoming card's entry is a plain CSS @keyframes animation (see the
  // `key={dealId}` + className on the swipe container below) instead of a
  // JS-driven "jump off-screen, then animate back" trick — that trick relied
  // on two chained requestAnimationFrame calls landing in separate paints,
  // which isn't guaranteed and was the source of the visible jerk/pop.
  // A keyframe animation plays reliably on mount with no such race.

  // Cancel a drag without committing a navigation — used both for a normal
  // "released below threshold" snap-back and for self-healing a drag that
  // got stuck true (see handleMouseMove below).
  const cancelDrag = useCallback(() => {
    isDraggingRef.current = false;
    swipeOffsetRef.current = 0;
    setIsSwipeAnimating(true);
    setSwipeX(0);
  }, []);

  const finishDrag = useCallback(() => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    if (isSwipeLockedRef.current) {
      setSwipeX(0);
      return;
    }
    const currentX = swipeOffsetRef.current;
    if (currentX > SWIPE_THRESHOLD && nextDealInfo) {
      completeSwipe("next");
    } else if (currentX < -SWIPE_THRESHOLD && prevDealInfo) {
      completeSwipe("prev");
    } else {
      swipeOffsetRef.current = 0;
      setIsSwipeAnimating(true);
      setSwipeX(0);
    }
  }, [nextDealInfo, prevDealInfo, completeSwipe]);

  // Track the drag with window-level listeners so the swipe still tracks
  // correctly even if the cursor moves outside the card while held down.
  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!isDraggingRef.current || isSwipeLockedRef.current) return;
      // Self-heal a stuck drag: the ONLY thing that normally clears
      // isDraggingRef is a window "mouseup", which is well known to not
      // reliably fire if the button is released outside the browser window
      // (alt-tabbing mid-drag, releasing over an OS element, or over the
      // PDF-preview iframe this page renders). If that happens, every later
      // mouse movement — with no button even held — would otherwise keep
      // computing a fake offset from the old drag-start point and could
      // fire a bogus navigation in a direction unrelated to anything the
      // user actually did. e.buttons is a live bitmask of what's currently
      // held; if the primary button isn't in it, this isn't a real drag
      // anymore regardless of what isDraggingRef says.
      if ((e.buttons & 1) === 0) {
        cancelDrag();
        return;
      }
      const offset = e.clientX - dragStartXRef.current;
      swipeOffsetRef.current = offset;
      setSwipeX(offset);
    };
    const handleMouseUp = () => finishDrag();
    // Covers alt-tab / window-focus-loss mid-drag, which also doesn't
    // reliably deliver a "mouseup" — same stuck-drag failure mode as above.
    const handleBlur = () => cancelDrag();

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    window.addEventListener("blur", handleBlur);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      window.removeEventListener("blur", handleBlur);
    };
  }, [finishDrag, cancelDrag]);

  // Click-and-drag with any mouse (wired, wireless, or trackpad-as-mouse):
  // works regardless of whether the device has any horizontal scroll
  // capability at all, so it's the universal fallback.
  const handleSwipeMouseDown = (e) => {
    if (isSwipeLockedRef.current) return;
    // Only the primary (left) button starts a drag — a middle-click
    // (autoscroll) or right-click (context menu) shouldn't be hijacked into
    // a swipe gesture.
    if (e.button !== 0) return;
    if (
      e.target.closest("input, textarea, select, button, a, [contenteditable]")
    )
      return;
    isDraggingRef.current = true;
    setIsSwipeAnimating(false);
    dragStartXRef.current = e.clientX;
  };

  // Native (non-passive) wheel handler so we can call preventDefault() —
  // React's onWheel is passive by default and silently ignores
  // preventDefault, which let the browser's own horizontal-scroll/
  // back-forward gesture fight with ours on trackpads. Two input styles are
  // supported:
  //  - A trackpad's native horizontal two-finger swipe (deltaX-dominant).
  //  - Shift+wheel on a plain external mouse with only a vertical wheel —
  //    the standard OS/browser convention for "scroll sideways" when there's
  //    no horizontal wheel or tilt hardware at all.
  // Stable ([] deps): everything it reads is a ref or a plain numeric
  // constant, never a value that goes stale, so it never needs to be
  // recreated — which matters for the callback-ref attachment below.
  //
  // recentHorizontalIntentUntilRef bridges a gap that no amount of state-
  // timing fixes elsewhere in this component can reach: a real two-finger
  // trackpad swipe is never perfectly axis-aligned, so individual wheel
  // events mid-gesture can have deltaY momentarily exceed deltaX just from
  // natural finger drift. Judging horizontal-vs-vertical per event alone
  // meant THAT one event skipped preventDefault entirely (see below) —
  // which is enough for Chromium's own compositor-level "swipe to navigate
  // back/forward" gesture recognizer to see an un-intercepted event and
  // render its native cached-page-snapshot transition, completely outside
  // React. That native preview is what actually looked like "the current
  // deal's details briefly reappear" — a browser-level animation this
  // component never ran and can't cancel once started, not a React re-render
  // race. Once a wheel event is clearly horizontal, treat the next 150ms as
  // still mid-gesture and keep suppressing the browser regardless of any one
  // event's own axis, while still leaving a brand-new, genuinely vertical
  // scroll (no recent horizontal event to inherit the window from) alone.
  const recentHorizontalIntentUntilRef = useRef(0);

  const handleWheelEvent = useCallback((e) => {
    // While locked (mid swipe-transition) or actively dragging, swallow
    // EVERY wheel event unconditionally — don't check its own deltaX/deltaY
    // axis. Trailing trackpad momentum can decay into a deltaY-dominant
    // event at any point; if even one such event reaches the browser
    // un-prevented, Chromium's native swipe-navigate gesture takes over and
    // renders its own snapshot preview of the CURRENT (old) deal — which is
    // exactly the "current deal briefly reappears" symptom, and it happens
    // entirely outside our own animation/state code.
    if (isSwipeLockedRef.current || isDraggingRef.current) {
      e.preventDefault();
      return;
    }

    const usingShiftFallback =
      e.shiftKey && Math.abs(e.deltaX) < Math.abs(e.deltaY);
    const isHorizontalIntent =
      usingShiftFallback || Math.abs(e.deltaX) >= Math.abs(e.deltaY);
    const now = performance.now();
    const isMidHorizontalGesture = now < recentHorizontalIntentUntilRef.current;

    if (!isHorizontalIntent && !isMidHorizontalGesture) return;

    if (isHorizontalIntent) {
      recentHorizontalIntentUntilRef.current = now + 300; // widened from 150ms
    }

    e.preventDefault();

    const rawDelta = usingShiftFallback ? e.deltaY : e.deltaX;
    const offset = swipeOffsetRef.current + rawDelta;
    swipeOffsetRef.current = offset;
    setIsSwipeAnimating(false);
    setSwipeX(offset);

    if (wheelResetTimerRef.current) clearTimeout(wheelResetTimerRef.current);

    if (offset > SWIPE_WHEEL_THRESHOLD && nextDealInfoRef.current) {
      swipeOffsetRef.current = 0;
      completeSwipeRef.current?.("next");
      return;
    }
    if (offset < -SWIPE_WHEEL_THRESHOLD && prevDealInfoRef.current) {
      swipeOffsetRef.current = 0;
      completeSwipeRef.current?.("prev");
      return;
    }

    wheelResetTimerRef.current = setTimeout(() => {
      swipeOffsetRef.current = 0;
      setIsSwipeAnimating(true);
      setSwipeX(0);
    }, 200);
  }, []);

  // Attach the wheel listener via a CALLBACK ref, not a useLayoutEffect
  // keyed on dealId. That was the actual cause of "swipe does nothing until
  // I click Next once": on first page load, isLoading/deal start out as
  // true/null, so the component's very first render returns the loading
  // spinner — the real swipe container never mounts that pass, so
  // swipeContainerRef.current is still null when the effect runs, and it
  // bails out immediately. Once the fetch resolves and the real content
  // renders, dealId (the effect's only dependency) hasn't actually changed
  // since that first, wasted run — so React correctly does NOT re-run an
  // effect whose dependencies are unchanged, and the listener is never
  // attached for that first deal at all. Only navigating to a genuinely
  // different dealId (e.g. clicking "Next Deal") changes the dependency and
  // finally attaches it — matching exactly what was reported. A callback
  // ref has no such gap: React invokes it the instant the real DOM node is
  // created or destroyed, regardless of what any other state happens to be
  // doing at the time.
  const attachSwipeContainerRef = useCallback(
    (node) => {
      const previousNode = swipeContainerRef.current;
      if (previousNode && previousNode !== node) {
        previousNode.removeEventListener("wheel", handleWheelEvent);
      }
      swipeContainerRef.current = node;
      if (node) {
        node.addEventListener("wheel", handleWheelEvent, { passive: false });
      }
    },
    [handleWheelEvent],
  );

  // Deal Score — provisional placeholder score shown top-right in the header
  const [dealScore, setDealScore] = useState(null);

  // Activity Log — unified feed from the backend (stage changes, notes,
  // proposal/invoice/meeting events, attachments), replacing the old
  // hardcoded 3-item stub.
  const [activityFeed, setActivityFeed] = useState([]);
  const [isActivityLoading, setIsActivityLoading] = useState(false);

  // Details tab — pending Tasks & Targets highlight banner
  const [highlights, setHighlights] = useState({
    pendingTasks: [],
    pendingTargets: [],
  });

  // Notes tab
  const [notes, setNotes] = useState([]);
  const [isNotesLoading, setIsNotesLoading] = useState(false);
  const [newNoteText, setNewNoteText] = useState("");
  const [isAddingNote, setIsAddingNote] = useState(false);

  // Proposal tab
  const [dealProposals, setDealProposals] = useState([]);
  const [isProposalsLoading, setIsProposalsLoading] = useState(false);

  // Invoice tab
  const [dealInvoices, setDealInvoices] = useState([]);
  const [isInvoicesLoading, setIsInvoicesLoading] = useState(false);
  const [editingInvoiceForModal, setEditingInvoiceForModal] = useState(null);

  // Meeting tab
  const [dealMeetings, setDealMeetings] = useState([]);
  const [isMeetingsLoading, setIsMeetingsLoading] = useState(false);
  const [isMeetingModalOpen, setIsMeetingModalOpen] = useState(false);

  // Email tab
  const [dealEmails, setDealEmails] = useState([]);
  const [isEmailsLoading, setIsEmailsLoading] = useState(false);

  // Invoice tab — reuses the real Invoice page's own modal/context, so
  // create/edit/mark-paid behave identically to the actual Invoice page.
  const { openModal: openInvoiceModal } = useModal();

  // Same source/shape as sidebar.jsx's userPermissions — the sidebar already
  // hides nav items a role isn't granted, but a Sales user could still reach
  // Meetings/Proposal/Invoice/Email by opening a deal directly unless the
  // tabs here respect the same permissions. Declared here (rather than
  // further down near the rest of the component's state) so canSeeTab.meetings
  // is available in time for the useMeetings() call right below.
  const userRole = (() => {
    try { return JSON.parse(localStorage.getItem("user") || "{}").role?.name || ""; }
    catch { return ""; }
  })();
  const userPermissions = (() => {
    try { return JSON.parse(localStorage.getItem("user") || "{}").role?.permissions || {}; }
    catch { return {}; }
  })();

  const isAdmin = userRole === "Admin";
  // Admin only: team managers for the deal's optional "Manager" field.
  const teamManagers = useTeamManagers(isAdmin);
  const canSeeTab = {
    tasks_targets: isAdmin || userPermissions.task_management || userPermissions.target_management
      || userPermissions.assigned_tasks || userPermissions.my_targets,
    meetings: isAdmin || userPermissions.meetings,
    // This tab reads from the MassEmail collection filtered to the deal's
    // contact (getDealEmails in dealDetail.controller.js) — it's part of
    // Email Campaigns, not the separate Email & Chat inbox feature.
    email: isAdmin || userPermissions.email_campaigns,
    proposal: isAdmin || userPermissions.proposal,
    invoice: isAdmin || userPermissions.invoices,
  };

  // Meeting tab — reuses the real Meetings page's own hook, so create,
  // alarms, and toasts behave identically to the actual Meetings page.
  // enabled=canSeeTab.meetings skips the hook's own fetch/status-check
  // effect entirely when the user has no Meetings permission — this call
  // site only needs the create/cancel functions.
  const { createMeeting, cancelMeeting, googleConfigured, zoomConfigured } =
    useMeetings(canSeeTab.meetings);

  // Use Lost Deal Modal hook — same one CreateDeal.jsx uses, so switching a
  // deal to Closed Lost always captures a reason regardless of which screen
  // the edit happens from.
  const {
    modalOpen: lostModalOpen,
    lossReason,
    lossNotes,
    validationError,
    LOSS_REASONS,
    isLoading: lostModalLoading,
    setLossReason,
    setLossNotes,
    openModal: openLostDealModal,
    closeModal: closeLostDealModal,
    validateAndExecute: validateLostDeal,
  } = useLostDealModal();
  const [activeTab, setActiveTab] = useState("details");
  const [isFollowUpModalOpen, setIsFollowUpModalOpen] = useState(false);
  const [isEditTimeModalOpen, setIsEditTimeModalOpen] = useState(false);
  const [editTimeData, setEditTimeData] = useState({ newTime: null, editReason: "" });
  const [followUpData, setFollowUpData] = useState({
    followUpDate: null,
    followUpComment: "",
    previousOutcome: "",
    previousNotes: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [followUpPage, setFollowUpPage] = useState(1);
  const ITEMS_PER_PAGE = 5;

  // Preview state
  const [previewFile, setPreviewFile] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(null); // index of loading file
  const [isNotesPopupOpen, setIsNotesPopupOpen] = useState(false);

  // Deal details edit state
  const [isEditingDetails, setIsEditingDetails] = useState(false);
  const [editFormData, setEditFormData] = useState(null);
  const [editErrors, setEditErrors] = useState({});
  const [isSavingDetails, setIsSavingDetails] = useState(false);
  const [countries] = useState(getNames());
  const [isFetchingLocation, setIsFetchingLocation] = useState(false);
  const [salesUsers, setSalesUsers] = useState([]);

  // Dynamic custom fields (edit mode)
  const [cfDraftOpen, setCfDraftOpen] = useState(false);
  const [cfDraftRows, setCfDraftRows] = useState([]); // [{id, name, type, options}]
  const cfIdRef = useRef(0);
  const nextCfId = () => `cf-${Date.now()}-${cfIdRef.current++}`;

  // Helper function to get auth token
  const getAuthToken = () => {
    return localStorage.getItem("token");
  };

  // Assign To options — only Admins (anyone) and team managers (their own
  // active team) can reassign a deal, matching CreateDeal.jsx.
  useEffect(() => {
    if (userRole !== "Admin" && !isTeamManager()) return;
    const fetchSalesUsers = async () => {
      try {
        const manager = isTeamManager();
        const res = await axios.get(`${API_URL}/users/${manager ? "my-team" : "sales"}`, {
          headers: { Authorization: `Bearer ${getAuthToken()}` },
        });
        const list = res.data.users || [];
        setSalesUsers(manager ? list.filter((u) => u.status !== "Inactive") : list);
      } catch (err) {
        console.error("Failed to fetch sales users:", err);
      }
    };
    fetchSalesUsers();
  }, [userRole, API_URL]);

  // Handle authentication errors
  const handleAuthError = (error) => {
    if (error.response?.status === 401) {
      toast.error("Session expired. Please login again.");
      localStorage.removeItem("token");
      navigate("/login");
      return true;
    }
    return false;
  };

  useEffect(() => {
    if (!dealId) return;
    setIsSwipeTransitioning(false);

    // Keep new swipe input locked out for a short cooldown after landing,
    // to drain any trailing trackpad-momentum wheel events left over from
    // the gesture that triggered this navigation — otherwise one of those
    // leftover events can immediately re-trigger a second hop.
    const unlockTimer = setTimeout(() => {
      isSwipeLockedRef.current = false;
    }, SWIPE_COOLDOWN_MS);

    // The layout effect above already used the prefetched deal, if any, was
    // available in time — only need an actual fetch here when it wasn't.
    const prefetched = location.state?.prefetchedDeal;
    if (!prefetched || prefetched._id !== dealId) {
      fetchDealDetails();
    }

    return () => clearTimeout(unlockTimer);
  }, [dealId]);

  const fetchDealDetails = async () => {
    try {
      setIsLoading(true);
      const token = getAuthToken();
      if (!token) {
        toast.error("Please login to continue");
        navigate("/login");
        return;
      }

      const response = await axios.get(`${API_URL}/deals/${dealId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setDeal(response.data);
    } catch (err) {
      if (!handleAuthError(err)) {
        console.error("Failed to fetch deal details:", err);
        toast.error(
          err.response?.data?.message || "Failed to load deal details",
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  // ── Deal Details page additions: score, activity, notes, highlights,
  // proposals, invoices, meetings, emails — each a live read against its own
  // backend module, never duplicated/cached beyond this component's state.
  const authHeader = () => ({
    headers: { Authorization: `Bearer ${getAuthToken()}` },
  });

  // Upload new attachments directly from this tab — same
  // PATCH /deals/update-deal/:id endpoint the Create/Edit Deal form already
  // uses. Not sending `existingAttachments` at all makes the backend keep
  // the deal's current attachments as-is and just append the new files, so
  // there's no risk of accidentally dropping anything already there.
  const [isUploadingAttachment, setIsUploadingAttachment] = useState(false);
  const handleUploadAttachments = async (files) => {
    if (!files || files.length === 0) return;
    try {
      setIsUploadingAttachment(true);
      const formData = new FormData();
      Array.from(files).forEach((f) => formData.append("attachments", f));
      await axios.patch(`${API_URL}/deals/update-deal/${dealId}`, formData, {
        headers: {
          Authorization: `Bearer ${getAuthToken()}`
        },
      });
      toast.success(
        files.length > 1 ? "Attachments uploaded" : "Attachment uploaded",
      );
      fetchDealDetails();
      fetchActivity();
    } catch (err) {
      console.error("Failed to upload attachment:", err);
      toast.error(err.response?.data?.message || "Failed to upload attachment");
    } finally {
      setIsUploadingAttachment(false);
    }
  };

  // Same pattern as handleUploadAttachments — not sending `existingImages`
  // lets the backend keep the deal's current images as-is and just append.
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const handleUploadImages = async (files) => {
    if (!files || files.length === 0) return;
    const fileList = Array.from(files);
    if (fileList.some((f) => !f.type.startsWith("image/")))
      return toast.error("Only image files are allowed");
    try {
      setIsUploadingImage(true);
      const formData = new FormData();
      fileList.forEach((f) => formData.append("images", f));
      await axios.patch(`${API_URL}/deals/update-deal/${dealId}`, formData, {
        headers: {
          Authorization: `Bearer ${getAuthToken()}`
        },
      });
      toast.success(fileList.length > 1 ? "Images uploaded" : "Image uploaded");
      fetchDealDetails();
      fetchActivity();
    } catch (err) {
      console.error("Failed to upload image:", err);
      toast.error(err.response?.data?.message || "Failed to upload image");
    } finally {
      setIsUploadingImage(false);
    }
  };

  // Deletes work by explicitly resending existingAttachments/existingImages
  // with that one item removed — the same "existing list minus new files"
  // shape update-deal already expects, just with nothing appended.
  const [deletingAttachmentIdx, setDeletingAttachmentIdx] = useState(null);
  const handleDeleteAttachment = async (idx) => {
    if (!window.confirm("Delete this attachment?")) return;
    try {
      setDeletingAttachmentIdx(idx);
      const attachmentToDelete = deal.attachments[idx];
      const documentId = attachmentToDelete?._id;

      const updatedAttachments = [...(deal.attachments || [])];
      updatedAttachments[idx] = { ...updatedAttachments[idx], isDeleted: true };

      const formData = new FormData();
      formData.append("existingAttachments", JSON.stringify(updatedAttachments));
      await axios.patch(`${API_URL}/deals/update-deal/${dealId}`, formData, {
        headers: {
          Authorization: `Bearer ${getAuthToken()}`
        },
      });
      
      if (documentId) {
        try {
          await axios.delete(`${API_URL}/document-hub/documents/source/${documentId}`, {
            headers: { Authorization: `Bearer ${getAuthToken()}` }
          });
        } catch (err) {
          console.error("Document Hub soft delete failed:", err);
        }
      }

      toast.success("Attachment deleted");
      
      // Optimistically hide the attachment by merging the isDeleted flag with the backend response
      setDeal((prev) => {
        if (!prev) return prev;
        const merged = { 
          ...prev,
          attachments: [...(prev.attachments || [])]
        };
        if (merged.attachments && merged.attachments[idx]) {
          merged.attachments[idx] = { ...merged.attachments[idx], isDeleted: true };
        }
        return merged;
      });
      
      fetchDealDetails();
      fetchActivity();
    } catch (err) {
      console.error("Failed to delete attachment:", err);
      toast.error(err.response?.data?.message || "Failed to delete attachment");
    } finally {
      setDeletingAttachmentIdx(null);
    }
  };

  const [deletingImageIdx, setDeletingImageIdx] = useState(null);
  const handleDeleteImage = async (idx) => {
    if (!window.confirm("Delete this image?")) return;
    try {
      setDeletingImageIdx(idx);
      const imageToDelete = deal.images[idx];
      const documentId = imageToDelete?._id;

      const updatedImages = [...(deal.images || [])];
      updatedImages[idx] = { ...updatedImages[idx], isDeleted: true };

      const formData = new FormData();
      formData.append("existingImages", JSON.stringify(updatedImages));
      await axios.patch(`${API_URL}/deals/update-deal/${dealId}`, formData, {
        headers: {
          Authorization: `Bearer ${getAuthToken()}`
        },
      });
      
      if (documentId) {
        try {
          await axios.delete(`${API_URL}/document-hub/documents/source/${documentId}`, {
            headers: { Authorization: `Bearer ${getAuthToken()}` }
          });
        } catch (err) {
          console.error("Document Hub soft delete failed:", err);
        }
      }

      toast.success("Image deleted");
      fetchDealDetails();
      fetchActivity();
    } catch (err) {
      console.error("Failed to delete image:", err);
      toast.error(err.response?.data?.message || "Failed to delete image");
    } finally {
      setDeletingImageIdx(null);
    }
  };

  const fetchDealScore = useCallback(async () => {
    try {
      const res = await axios.get(
        `${API_URL}/deals/${dealId}/score`,
        authHeader(),
      );
      setDealScore(res.data.score);
    } catch (err) {
      console.error("Failed to fetch deal score:", err);
    }
  }, [dealId]);

  const fetchHighlights = useCallback(async () => {
    try {
      const res = await axios.get(
        `${API_URL}/deals/${dealId}/highlights`,
        authHeader(),
      );
      setHighlights({
        pendingTasks: res.data.pendingTasks || [],
        pendingTargets: res.data.pendingTargets || [],
      });
    } catch (err) {
      console.error("Failed to fetch deal highlights:", err);
    }
  }, [dealId]);

  const fetchActivity = useCallback(async () => {
    try {
      setIsActivityLoading(true);
      const res = await axios.get(
        `${API_URL}/deals/${dealId}/activity`,
        authHeader(),
      );
      setActivityFeed(res.data.activity || []);
    } catch (err) {
      console.error("Failed to fetch activity log:", err);
      toast.error("Failed to load activity log");
    } finally {
      setIsActivityLoading(false);
    }
  }, [dealId]);

  const fetchNotes = useCallback(async () => {
    try {
      setIsNotesLoading(true);
      const res = await axios.get(
        `${API_URL}/deals/${dealId}/notes`,
        authHeader(),
      );
      setNotes(res.data.notes || []);
    } catch (err) {
      console.error("Failed to fetch notes:", err);
      toast.error("Failed to load notes");
    } finally {
      setIsNotesLoading(false);
    }
  }, [dealId]);

  const handleAddNote = async () => {
    if (!newNoteText.trim()) return;
    try {
      setIsAddingNote(true);
      const res = await axios.post(
        `${API_URL}/deals/${dealId}/notes`,
        { text: newNoteText.trim() },
        authHeader(),
      );
      setNotes((prev) => [res.data.note, ...prev]);
      setNewNoteText("");
      toast.success("Note added");
      fetchActivity();
    } catch (err) {
      console.error("Failed to add note:", err);
      toast.error(err.response?.data?.message || "Failed to add note");
    } finally {
      setIsAddingNote(false);
    }
  };

  const fetchDealProposals = useCallback(async () => {
    try {
      setIsProposalsLoading(true);
      const res = await axios.get(
        `${API_URL}/deals/${dealId}/proposals`,
        authHeader(),
      );
      setDealProposals(res.data || []);
    } catch (err) {
      console.error("Failed to fetch proposals:", err);
      toast.error("Failed to load proposals");
    } finally {
      setIsProposalsLoading(false);
    }
  }, [dealId]);

  // Change a proposal's status right from this page — same endpoint and
  // options ProposalHead.jsx's own status dropdown uses, so behavior is
  // identical to changing it on the real Proposal page.
  const handleProposalStatusChange = async (proposalId, newStatus) => {
    try {
      await axios.put(
        `${API_URL}/proposal/updatestatus/${proposalId}`,
        { status: newStatus },
        authHeader(),
      );
      setDealProposals((prev) =>
        prev.map((p) =>
          p._id === proposalId ? { ...p, status: newStatus } : p,
        ),
      );
      toast.success("Proposal status updated");
      fetchActivity();
    } catch (err) {
      console.error("Failed to update proposal status:", err);
      toast.error(
        err.response?.data?.error || "Failed to update proposal status",
      );
    }
  };

  const fetchDealInvoices = useCallback(async () => {
    try {
      setIsInvoicesLoading(true);
      const res = await axios.get(
        `${API_URL}/deals/${dealId}/invoices`,
        authHeader(),
      );
      setDealInvoices(res.data || []);
    } catch (err) {
      console.error("Failed to fetch invoices:", err);
      toast.error("Failed to load invoices");
    } finally {
      setIsInvoicesLoading(false);
    }
  }, [dealId]);

  const fetchDealMeetings = useCallback(async () => {
    try {
      setIsMeetingsLoading(true);
      const res = await axios.get(
        `${API_URL}/deals/${dealId}/meetings`,
        authHeader(),
      );
      setDealMeetings(res.data || []);
    } catch (err) {
      console.error("Failed to fetch meetings:", err);
      toast.error("Failed to load meetings");
    } finally {
      setIsMeetingsLoading(false);
    }
  }, [dealId]);

  const fetchDealEmails = useCallback(async () => {
    try {
      setIsEmailsLoading(true);
      const res = await axios.get(
        `${API_URL}/deals/${dealId}/emails`,
        authHeader(),
      );
      setDealEmails(res.data || []);
    } catch (err) {
      console.error("Failed to fetch emails:", err);
      toast.error("Failed to load emails");
    } finally {
      setIsEmailsLoading(false);
    }
  }, [dealId]);

  // Invoice saved (created/updated/marked paid) inside the embedded
  // InvoiceModal — refetch this deal's invoice list, and the deal itself,
  // since a full payment flips the deal to Closed Won inside InvoiceModal's
  // own save logic (its existing PATCH /deals/update-deal call), so the
  // header's stage badge needs to pick that up too.
  const handleInvoiceSaved = () => {
    fetchDealInvoices();
    fetchDealDetails();
    fetchActivity();
  };

  // Same endpoint/flow InvoiceHead.jsx's "Send to Email" action uses — emails
  // the invoice PDF, then best-effort bumps the deal to "Invoice Sent"
  // (failure to bump the stage must not be reported as a failed send).
  const [sendingInvoiceEmailId, setSendingInvoiceEmailId] = useState(null);
  // The button only opens the To + CC confirmation popup; Send there calls this
  const [emailConfirmId, setEmailConfirmId] = useState(null);
  const handleSendInvoiceEmail = async (invoiceId, recipients = {}) => {
    try {
      setSendingInvoiceEmailId(invoiceId);
      await axios.post(
        `${API_URL}/invoices/sendEmail/${invoiceId}`,
        recipients,
        authHeader(),
      );
      toast.success("Invoice email sent");
      // Closed Won deals stay Closed Won when an invoice is (re)sent for them.
      if (deal?.stage !== "Closed Won") try {
        await axios.patch(
          `${API_URL}/deals/update-deal/${dealId}`,
          { stage: "Invoice Sent" },
          authHeader(),
        );
        fetchDealDetails();
      } catch (_) {}
      fetchDealInvoices();
      fetchActivity();
    } catch (err) {
      console.error("Failed to send invoice email:", err);
      toast.error(err.response?.data?.error || "Failed to send invoice email");
    } finally {
      setSendingInvoiceEmailId(null);
    }
  };

  // Meeting saved via the embedded MeetingModal — delegates to the real
  // Meetings page's own createMeeting (same API call, alarms, toasts),
  // just folding in this deal's id and contact email.
  const handleMeetingSave = async (formData) => {
    // Attendees already come prefilled with the deal's email (visible and
    // editable in the modal itself, via initialAttendees below) — no need to
    // force it back in here, which would undo the user deliberately removing it.
    await createMeeting({ ...formData, dealId: deal._id });
    setIsMeetingModalOpen(false);
    fetchDealMeetings();
    fetchActivity();
  };

  // Same cancelMeeting the real Meetings page uses (PUT /meetings/:id,
  // {status: "cancelled"}) — Edit stays on the real Meetings page itself
  // (per request), Cancel is quick enough to keep inline here.
  const handleCancelMeeting = async (meetingId) => {
    if (!window.confirm("Cancel this meeting?")) return;
    await cancelMeeting(meetingId);
    fetchDealMeetings();
    fetchActivity();
  };

  // Score + Task/Target highlights load once alongside the deal itself
  useEffect(() => {
    if (dealId) {
      fetchDealScore();
      fetchHighlights();
    }
  }, [dealId, fetchDealScore, fetchHighlights]);

  // Everything else loads lazily, the first time its tab is opened
  useEffect(() => {
    if (!dealId) return;
    if (activeTab === "deal_score") {
      if (activityFeed.length === 0 && !isActivityLoading) fetchActivity();
      if (notes.length === 0 && !isNotesLoading) fetchNotes();
      if (dealProposals.length === 0 && !isProposalsLoading)
        fetchDealProposals();
      if (dealInvoices.length === 0 && !isInvoicesLoading) fetchDealInvoices();
      if (dealMeetings.length === 0 && !isMeetingsLoading) fetchDealMeetings();
      if (dealEmails.length === 0 && !isEmailsLoading) fetchDealEmails();
    }
    if (
      activeTab === "activity" &&
      activityFeed.length === 0 &&
      !isActivityLoading
    )
      fetchActivity();
    if (activeTab === "notes" && notes.length === 0 && !isNotesLoading)
      fetchNotes();
    if (
      activeTab === "proposal" &&
      dealProposals.length === 0 &&
      !isProposalsLoading
    )
      fetchDealProposals();
    if (
      activeTab === "invoice" &&
      dealInvoices.length === 0 &&
      !isInvoicesLoading
    )
      fetchDealInvoices();
    if (
      activeTab === "meeting" &&
      dealMeetings.length === 0 &&
      !isMeetingsLoading
    )
      fetchDealMeetings();
    if (activeTab === "email" && dealEmails.length === 0 && !isEmailsLoading)
      fetchDealEmails();
  }, [activeTab, dealId]);

  // Handle edit follow-up time
  const handleEditFollowUpTime = async () => {
    if (!editTimeData.newTime || !editTimeData.editReason.trim()) {
      toast.error("Time and reason are mandatory");
      return;
    }

    try {
      setIsSubmitting(true);
      const token = getAuthToken();
      if (!token) {
        toast.error("Please login to continue");
        navigate("/login");
        return;
      }
      
      const payload = {
        newTime: editTimeData.newTime.toISOString(),
        editReason: editTimeData.editReason
      };

      await axios.patch(`${API_URL}/deals/edit-followup-time/${dealId}`, payload, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      toast.success("Follow-up time updated successfully");
      setIsEditTimeModalOpen(false);
      setEditTimeData({ newTime: null, editReason: "" });
      fetchDealDetails(); // Refresh the data
    } catch (error) {
      if (!handleAuthError(error)) {
        console.error("Error editing follow-up time:", error);
        toast.error(error.response?.data?.message || "Failed to edit follow-up time");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle schedule follow-up
  const handleScheduleFollowUp = async () => {
    // If rescheduling, enforce completing previous follow-up
    if (deal.followUpDate) {
      if (!followUpData.previousOutcome) {
        toast.error("Please select an outcome for the previous follow-up");
        return;
      }
      if (
        !followUpData.previousNotes ||
        followUpData.previousNotes.trim() === ""
      ) {
        toast.error("Please provide notes for the previous follow-up");
        return;
      }
    }

    if (!followUpData.followUpDate) {
      toast.error("Please select a follow-up date");
      return;
    }

    try {
      setIsSubmitting(true);
      const token = getAuthToken();
      if (!token) {
        toast.error("Please login to continue");
        navigate("/login");
        return;
      }

      const payload = {
        dealId: deal._id,
        followUpDate:
          followUpData.followUpDate instanceof Date
            ? followUpData.followUpDate.toISOString()
            : followUpData.followUpDate,
        followUpComment: followUpData.followUpComment,
        // Include the previous follow-up data if rescheduling
        previousFollowUpDate: deal.followUpDate || null,
        previousOutcome: followUpData.previousOutcome || "",
        previousNotes: followUpData.previousNotes || "",
      };

      const response = await axios.post(
        `${API_URL}/deals/schedule-followup/${dealId}`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } },
      );

      toast.success(
        response.data.message || "Follow-up scheduled successfully",
      );
      setIsFollowUpModalOpen(false);
      setFollowUpData({
        followUpDate: null,
        followUpComment: "",
        previousOutcome: "",
        previousNotes: "",
      });

      // Refresh deal details to show updated follow-up
      fetchDealDetails();
    } catch (err) {
      if (!handleAuthError(err)) {
        console.error("Failed to schedule follow-up:", err);
        toast.error(
          err.response?.data?.message || "Failed to schedule follow-up",
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle completing a follow-up without scheduling a new one
  const handleCompleteOnly = async () => {
    if (!followUpData.previousOutcome) {
      toast.error("Please select an outcome for the previous follow-up");
      return;
    }
    if (
      !followUpData.previousNotes ||
      followUpData.previousNotes.trim() === ""
    ) {
      toast.error("Please provide notes for the previous follow-up");
      return;
    }

    try {
      setIsSubmitting(true);
      const token = getAuthToken();
      if (!token) {
        toast.error("Please login to continue");
        navigate("/login");
        return;
      }

      const payload = {
        outcome: followUpData.previousOutcome,
        notes: followUpData.previousNotes,
      };

      const response = await axios.post(
        `${API_URL}/deals/${dealId}/complete-followup`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } },
      );

      toast.success(
        response.data.message || "Follow-up completed successfully",
      );
      setIsFollowUpModalOpen(false);
      setFollowUpData({
        followUpDate: null,
        followUpComment: "",
        previousOutcome: "",
        previousNotes: "",
      });

      // Refresh deal details
      fetchDealDetails();
    } catch (err) {
      if (!handleAuthError(err)) {
        console.error("Failed to complete follow-up:", err);
        toast.error(
          err.response?.data?.message || "Failed to complete follow-up",
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Download handler ────────────────────────────────────────
  // /uploads is served as public static files (see backend app.js), so an
  // already-uploaded image thumbnail can be shown directly — no
  // authenticated fetch needed (click-to-enlarge still goes through the
  // existing authenticated openPreview for consistency with Attachments).
  const buildImageUrl = (path) =>
    `${API_URL.replace("/api", "")}/${String(path || "").replace(/^\/+/, "")}`;

  const downloadFile = useCallback(
    async (filePath, fileName) => {
      if (!filePath) return toast.error("File path is missing");
      try {
        const token = getAuthToken();
        if (!token) {
          toast.error("Please login to continue");
          navigate("/login");
          return;
        }

        const params = new URLSearchParams({ filePath });
        const res = await axios.get(`${API_URL}/files/download?${params}`, {
          headers: { Authorization: `Bearer ${token}` },
          responseType: "blob",
        });

        const url = window.URL.createObjectURL(new Blob([res.data]));
        const link = document.createElement("a");
        link.href = url;
        link.setAttribute(
          "download",
          fileName || filePath.split("/").pop() || "file",
        );
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
        toast.success("File downloaded successfully");
      } catch (err) {
        if (!handleAuthError(err)) {
          console.error("Download failed:", err);
          toast.error(err.response?.data?.message || "Failed to download file");
        }
      }
    },
    [API_URL, navigate],
  );

  // ── Preview handler ─────────────────────────────────────────
  const openPreview = useCallback(
    async (file, idx) => {
      if (!file.path) return toast.error("File path is missing");
      setPreviewLoading(idx);
      try {
        const token = getAuthToken();
        if (!token) {
          toast.error("Please login to continue");
          navigate("/login");
          return;
        }

        const params = new URLSearchParams({ filePath: file.path });
        const res = await axios.get(`${API_URL}/files/preview?${params}`, {
          headers: { Authorization: `Bearer ${token}` },
          responseType: "blob",
        });

        const ext = file.path?.split(".").pop()?.toLowerCase() || file.name?.split(".").pop()?.toLowerCase();
        let contentType = res.headers["content-type"] || "application/octet-stream";
        if (ext === "svg") contentType = "image/svg+xml";

        const blobUrl = window.URL.createObjectURL(
          new Blob([res.data], { type: contentType }),
        );

        setPreviewFile({
          url: blobUrl,
          name: file.name || file.path?.split("/").pop() || "file",
          size: file.size || 0,
          category: getFileCategory(file.name, file.type),
        });
      } catch (err) {
        if (!handleAuthError(err)) {
          console.error("Preview failed:", err);
          toast.error(err.response?.data?.message || "Failed to load preview");
        }
      } finally {
        setPreviewLoading(null);
      }
    },
    [API_URL, navigate],
  );

  const closePreview = useCallback(() => {
    if (previewFile?.url) window.URL.revokeObjectURL(previewFile.url);
    setPreviewFile(null);
  }, [previewFile]);

  // ── Deal details edit handlers ────────────────────────────────
  const parseDealValue = (val) => {
    if (!val) return { amount: "", currency: deal?.currency || "INR" };
    const match = String(val).match(/^([\d,]+(?:\.\d+)?)\s*([A-Za-z]+)$/);
    if (!match)
      return { amount: String(val).replace(/,/g, ""), currency: deal?.currency || "INR" };
    return {
      amount: match[1].replace(/,/g, ""),
      currency: match[2].toUpperCase(),
    };
  };

  const DEAL_STAGES = [
    "Qualification",
    "Proposal Sent-Negotiation",
    "Invoice Sent",
    "Closed Won",
    "Closed Lost",
  ];

  const startEditDetails = () => {
    const { amount, currency } = parseDealValue(deal.value);
    setEditFormData({
      dealName: deal.dealName || "",
      dealValue: amount,
      currency: currency || deal.currency || "INR",
      stage: deal.stage || "Qualification",
      notes: deal.notes || "",
      companyName: deal.companyName || "",
      email: deal.email || "",
      phoneNumber: deal.phoneNumber || "",
      alternativeEmail: deal.alternativeEmail || "",
      alternativeNumber: deal.alternativeNumber || "",
      clientType: deal.clientType || "",
      industry: deal.industry || "",
      source: deal.source || "",
      address: deal.address || "",
      city: deal.city || "",
      state: deal.state || "",
      pincode: deal.pincode || "",
      country: deal.country || "",
      latitude: deal.latitude || "",
      longitude: deal.longitude || "",
      assignTo: deal.assignedTo?._id || "",
      manager: deal.manager?._id || deal.manager || "",
      customFields: (deal.customFields || []).map((f) => ({
        id: nextCfId(),
        cardTitle: f.cardTitle || "",
        name: f.name || "",
        type: f.type || "text",
        options: f.options || [],
        value: f.value || "",
      })),
    });
    setEditErrors({});
    setIsEditingDetails(true);
  };

  const cancelEditDetails = () => {
    setIsEditingDetails(false);
    setEditFormData(null);
    setEditErrors({});
    setCfDraftOpen(false);
    setCfDraftRows([]);
  };

  /* ── Dynamic custom fields (edit mode) ─────────────────────── */
  const toggleCfDraft = () => {
    const willOpen = !cfDraftOpen;
    setCfDraftOpen(willOpen);
    if (willOpen && cfDraftRows.length === 0) {
      setCfDraftRows([{ id: nextCfId(), name: "", type: "text", options: "" }]);
    }
  };

  const addCfDraftRow = () => {
    setCfDraftRows((prev) => [...prev, { id: nextCfId(), name: "", type: "text", options: "" }]);
  };

  const updateCfDraftRow = (rowId, key, value) => {
    setCfDraftRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, [key]: value } : r)));
  };

  const removeCfDraftRow = (rowId) => {
    setCfDraftRows((prev) => prev.filter((r) => r.id !== rowId));
  };

  const cancelCfDraft = () => {
    setCfDraftRows([]);
    setCfDraftOpen(false);
  };

  const saveCfDraft = () => {
    const validRows = cfDraftRows.filter((r) => r.name.trim());
    if (validRows.length === 0) {
      cancelCfDraft();
      return;
    }

    const newFields = validRows.map((r) => ({
      id: r.id,
      cardTitle: "",
      name: r.name.trim(),
      type: r.type,
      options:
        r.type === "dropdown"
          ? r.options.split(",").map((o) => o.trim()).filter(Boolean)
          : [],
      value: "",
    }));

    setEditFormData((prev) => ({
      ...prev,
      customFields: [...(prev.customFields || []), ...newFields],
    }));
    cancelCfDraft();
  };

  const updateEditCustomFieldValue = (fid, value) => {
    setEditFormData((prev) => ({
      ...prev,
      customFields: (prev.customFields || []).map((f) =>
        f.id === fid ? { ...f, value } : f
      ),
    }));
  };

  const removeEditCustomField = (fid) => {
    setEditFormData((prev) => ({
      ...prev,
      customFields: (prev.customFields || []).filter((f) => f.id !== fid),
    }));
  };

  const handleEditChange = (e) => {
    const { name, value } = e.target;
    setEditFormData((prev) => ({ ...prev, [name]: value }));

    if (name === "email" || name === "alternativeEmail") {
      setEditErrors((prev) => ({
        ...prev,
        [name]: !!value && !validateEmail(value),
      }));
    }
    if (name === "phoneNumber" || name === "alternativeNumber") {
      setEditErrors((prev) => ({
        ...prev,
        [name]:
          !!value &&
          !isEffectivelyEmptyPhone(value) &&
          !validatePhoneNumber(value),
      }));
    }
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation is not supported by your browser");
      return;
    }

    setIsFetchingLocation(true);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;

        try {
          const response = await axios.get(
            "https://nominatim.openstreetmap.org/reverse",
            {
              params: {
                lat: latitude,
                lon: longitude,
                format: "json",
              },
            }
          );

          const addr = response.data.address || {};
          const matchedCountry =
            countries.find(
              (c) => c.toLowerCase() === (addr.country || "").toLowerCase()
            ) || addr.country || "";

          setEditFormData((prev) => ({
            ...prev,
            address: response.data.display_name || prev.address,
            city: addr.city || addr.town || addr.village || addr.county || "",
            state: addr.state || "",
            pincode: addr.postcode || "",
            country: matchedCountry,
            latitude,
            longitude,
          }));
          toast.success("Location fetched successfully");
        } catch (error) {
          console.error("Error fetching address:", error);
          toast.error("Failed to fetch address details. Please enter manually.");
        } finally {
          setIsFetchingLocation(false);
        }
      },
      (error) => {
        console.error("Geolocation error:", error);
        toast.error(
          error.code === error.PERMISSION_DENIED
            ? "Location permission denied. Please enter manually."
            : "Unable to fetch your location. Please enter manually."
        );
        setIsFetchingLocation(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const performSaveDetails = async (extraFields = {}) => {
    try {
      setIsSavingDetails(true);
      const token = getAuthToken();
      if (!token) {
        toast.error("Please login to continue");
        navigate("/login");
        return;
      }

      const payload = {
        dealName: editFormData.dealName.trim(),
        dealValue: editFormData.dealValue,
        currency: editFormData.currency,
        stage: editFormData.stage,
        notes: editFormData.notes,
        companyName: editFormData.companyName.trim(),
        email: editFormData.email,
        phoneNumber:
          editFormData.phoneNumber && !editFormData.phoneNumber.startsWith("+")
            ? `+${editFormData.phoneNumber}`
            : editFormData.phoneNumber,
        alternativeEmail: editFormData.alternativeEmail,
        alternativeNumber:
          editFormData.alternativeNumber &&
          !editFormData.alternativeNumber.startsWith("+")
            ? `+${editFormData.alternativeNumber}`
            : editFormData.alternativeNumber,
        clientType: editFormData.clientType,
        industry: editFormData.industry,
        source: editFormData.source,
        address: editFormData.address.trim(),
        city: editFormData.city,
        state: editFormData.state,
        pincode: editFormData.pincode,
        country: editFormData.country.trim(),
        latitude: editFormData.latitude,
        longitude: editFormData.longitude,
        ...(userRole === "Admin" || isTeamManager() ? { assignTo: editFormData.assignTo } : {}),
        // Only the Admin attaches/changes the deal's manager.
        ...(userRole === "Admin" ? { manager: editFormData.manager || "" } : {}),
        customFields: JSON.stringify(
          (editFormData.customFields || []).map((f) => ({
            cardTitle: f.cardTitle,
            name: f.name,
            type: f.type,
            options: f.options,
            value: f.value,
          }))
        ),
        ...extraFields,
      };

      const response = await axios.patch(
        `${API_URL}/deals/update-deal/${dealId}`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } },
      );

      setDeal(response.data.deal);
      setIsEditingDetails(false);
      setEditFormData(null);
      toast.success(response.data.message || "Deal updated successfully");
      // Show this edit in the Activity Timeline straight away.
      fetchActivity();
    } catch (err) {
      if (!handleAuthError(err)) {
        console.error("Failed to update deal:", err);
        toast.error(err.response?.data?.message || "Failed to update deal");
      }
    } finally {
      setIsSavingDetails(false);
    }
  };

  const handleConvertToWon = async () => {
    try {
      const token = getAuthToken();
      if (!token) return navigate("/login");
      await axios.patch(
        `${API_URL}/deals/update-deal/${dealId}`,
        { stage: "Closed Won" },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      toast.success("Deal status updated to Closed Won!");
      fetchDealDetails();
      fetchActivity();
    } catch (err) {
      console.error("Failed to convert deal to Won:", err);
      toast.error(err.response?.data?.message || "Failed to update deal stage");
    }
  };

  const handleLostDealConfirm = useCallback(
    async (lossData) => {
      if (lossData?.reason) {
        await performSaveDetails({
          lossReason: lossData.reason,
          lossNotes: lossData.notes || "",
        });
      }
    },
    [editFormData],
  );

  const saveDetails = async () => {
    // Mandatory fields — the toast names every missing one.
    if (!validateForm(dealEditRequiredSchema, editFormData).success) return;
    if (editFormData.email && !validateEmail(editFormData.email))
      return toast.error("Please enter a valid email address");
    if (
      editFormData.alternativeEmail &&
      !validateEmail(editFormData.alternativeEmail)
    )
      return toast.error("Please enter a valid alternative email address");
    if (
      editFormData.phoneNumber &&
      !isEffectivelyEmptyPhone(editFormData.phoneNumber) &&
      !validatePhoneNumber(editFormData.phoneNumber)
    )
      return toast.error("Please enter a valid phone number");
    if (
      editFormData.alternativeNumber &&
      !isEffectivelyEmptyPhone(editFormData.alternativeNumber) &&
      !validatePhoneNumber(editFormData.alternativeNumber)
    )
      return toast.error("Please enter a valid alternative phone number");

    // Moving into Closed Lost always needs a reason, same as the Create/Edit
    // Deal form — intercept the save and collect it before writing anything.
    if (editFormData.stage === "Closed Lost" && deal.stage !== "Closed Lost") {
      openLostDealModal(deal._id, handleLostDealConfirm);
      return;
    }

    await performSaveDetails();
  };

  // ── Format helpers ──────────────────────────────────────────
  const formatCurrencyValue = (val) => {
    return formatDealValueWithCurrency(val, deal?.currency);
  };

  const getStageBadgeClass = (stage) => {
    switch (stage) {
      case "Closed Won":
        return {
          icon: CheckCircle,
          color: "text-emerald-700",
          bgColor: "bg-emerald-50",
          borderColor: "border-emerald-200",
          label: "Deal Closed",
        };
      case "Closed Lost":
        return {
          icon: XCircle,
          color: "text-rose-700",
          bgColor: "bg-rose-50",
          borderColor: "border-rose-200",
          label: "Deal Lost",
        };
      case "Qualification":
        return {
          icon: AlertCircle,
          color: "text-blue-700",
          bgColor: "bg-blue-50",
          borderColor: "border-blue-200",
          label: "Qualification",
        };
      case "Proposal Sent-Negotiation":
        return {
          icon: Clock,
          color: "text-amber-700",
          bgColor: "bg-amber-50",
          borderColor: "border-amber-200",
          label: "Proposal Sent-Negotiation",
        };
      case "Invoice Sent":
        return {
          icon: Mail,
          color: "text-purple-700",
          bgColor: "bg-purple-50",
          borderColor: "border-purple-200",
          label: "Invoice Sent",
        };
      default:
        return {
          icon: AlertCircle,
          color: "text-slate-700",
          bgColor: "bg-slate-100",
          borderColor: "border-slate-200",
          label: stage || "Unknown",
        };
    }
  };

  // Backstop against a separate, narrower race: fetchDealDetails() closes
  // over the dealId of the render that started it, with no staleness check.
  // If the user swipes to dealId B while dealId A's fetch is still in
  // flight, A's response can land after B is already current and call
  // setDeal with A's data. Checking `deal._id` against the route's current
  // `dealId` here means that response's data can never be shown under the
  // wrong id, regardless of arrival order. The far more common "previous
  // deal flashes back on swipe" case no longer reaches this at all — it's
  // resolved synchronously during render, above, before `deal` can ever hold
  // a mismatched value in the first place.
  const dealMismatched = deal && deal._id !== dealId;

  // Only show the full-page loader on a genuinely empty first load (or a
  // dealId mismatch, above). Once a deal has rendered once, subsequent
  // fetches (swipe navigation, edits, background revalidation) keep the
  // existing layout mounted and update in place instead of tearing the
  // whole page down — this is what removed the flash/glitch between deals.
  if (dealMismatched || (isLoading && !deal)) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center">
        <div className="flex flex-col items-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500 mb-4" />
          <p className="text-slate-600">Loading deal details...</p>
        </div>
      </div>
    );
  }

  if (!deal) {
    return (
      <div className="min-h-screen w-full bg-gray-50 p-4 md:p-6 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading deal details...</p>
        </div>
      </div>
    );
  }

  const stageConfig = getStageBadgeClass(deal.stage);
  const StageIcon = stageConfig.icon;

  return (
    <div
      className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 py-8 px-4"
      style={{
        overflowX: "hidden",
        overscrollBehaviorX: "none", // was "contain"
        touchAction: "pan-y", // extra belt-and-braces: tells the browser
        // this element only wants vertical panning,
        // so it won't hand horizontal gestures to
        // its own navigation heuristics at all
      }}
    >

      {/* Swipe animation keyframes. The entry animations play once whenever
          the swipe container below remounts (its key is the dealId), and
          both end at translateX(0) — matching the container's resting
          inline transform — so there's no snap when the animation hands
          off to the static style. */}
      <style>{`
        @keyframes swipeProgressBar {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(400%); }
        }
        @keyframes dealSlideInFromRight {
          from { transform: translateX(100%); }
          to { transform: translateX(0); }
        }
        @keyframes dealSlideInFromLeft {
          from { transform: translateX(-100%); }
          to { transform: translateX(0); }
        }
        .deal-slide-in-right { animation: dealSlideInFromRight ${SWIPE_DURATION_MS}ms cubic-bezier(0.22, 1, 0.36, 1); }
        .deal-slide-in-left { animation: dealSlideInFromLeft ${SWIPE_DURATION_MS}ms cubic-bezier(0.22, 1, 0.36, 1); }
      `}</style>

      {/* Swipe transition progress bar — fixed in place (independent of the
          sliding card below) so a slower fetch never leaves the screen
          blank between the exit and entry animations. */}
      {isSwipeTransitioning && (
        <div className="fixed top-0 left-0 right-0 h-[3px] z-[60] bg-blue-100 overflow-hidden">
          <div
            className="h-full w-1/4 bg-blue-500 rounded-r-full"
            style={{ animation: "swipeProgressBar 0.9s ease-in-out infinite" }}
          />
        </div>
      )}

      {/* Preview Modal */}
      {previewFile && (
        <PreviewModal file={previewFile} onClose={closePreview} />
      )}

      {/* Notes Popup */}
      {isNotesPopupOpen && (
        <NotesPopup deal={deal} onClose={() => setIsNotesPopupOpen(false)} />
      )}

      {/* Invoice creation/edit — the exact same modal the real Invoice page
          uses, prefilled with this deal so its own send/paid/partially-paid
          logic doesn't need to be duplicated here. */}
      <InvoiceModal
        onInvoiceSaved={handleInvoiceSaved}
        editingInvoice={editingInvoiceForModal}
        presetDeal={deal}
      />

      {/* Send to Email: confirm To + CC first (same popup as the Invoices page) */}
      <SendInvoiceEmailModal
        invoiceId={emailConfirmId}
        onClose={() => setEmailConfirmId(null)}
        onSend={(recipients) => handleSendInvoiceEmail(emailConfirmId, recipients)}
      />

      {/* Meeting scheduling — the exact same modal the real Meetings page
          uses. */}
      <MeetingModal
        isOpen={isMeetingModalOpen}
        onClose={() => setIsMeetingModalOpen(false)}
        onSave={handleMeetingSave}
        editMeeting={null}
        zoomConfigured={zoomConfigured}
        googleMeetSyncEnabled={googleConfigured}
        initialAttendees={deal.email ? [deal.email] : []}
      />

      <LostDealModal
        isOpen={lostModalOpen}
        onClose={closeLostDealModal}
        lossReason={lossReason}
        lossNotes={lossNotes}
        validationError={validationError}
        LOSS_REASONS={LOSS_REASONS}
        onReasonChange={setLossReason}
        onNotesChange={setLossNotes}
        onConfirm={validateLostDeal}
        title="Update Loss Reason"
        dealName={deal.dealName}
        isLoading={lostModalLoading}
      />

      {/* Follow-up Modal */}
      {isFollowUpModalOpen && (
        <div className="fixed inset-0 z-[50] overflow-y-auto">
          <div
            className="fixed inset-0 bg-black/30 backdrop-blur-sm transition-opacity"
            onClick={() => {
              setIsFollowUpModalOpen(false);
              setFollowUpData({
                followUpDate: null,
                followUpComment: "",
                previousOutcome: "",
                previousNotes: "",
              });
            }}
          />

          <div className="fixed inset-0 overflow-y-auto">
            <div className="flex min-h-full items-center justify-center p-4">
              <div className="relative transform overflow-hidden rounded-xl bg-white text-left shadow-xl transition-all w-full max-w-lg">
                <div className="bg-white px-6 py-4 border-b border-gray-200">
                  <div className="flex items-center justify-between">
                    <h3 className="text-slate-700 flex items-center gap-2">
                      <Clock className="text-purple-600" size={20} />
                      {deal.followUpDate
                        ? "Reschedule Follow-up"
                        : "Schedule First Follow-up"}
                    </h3>
                    <button
                      onClick={() => {
                        setIsFollowUpModalOpen(false);
                        setFollowUpData({
                          followUpDate: null,
                          followUpComment: "",
                          previousOutcome: "",
                          previousNotes: "",
                        });
                      }}
                      className="rounded-lg p-1 hover:bg-gray-100 transition-colors"
                    >
                      <X size={20} className="text-gray-500" />
                    </button>
                  </div>
                </div>

                <div className="bg-white px-6 py-6">
                  <div className="space-y-6">
                    {deal.followUpDate && (
                      <div className="bg-gray-50 -mx-6 px-6 py-4 border-b border-gray-200 mb-6">
                        <h3 className="text-slate-700 mb-4 flex items-center gap-2">
                          <CheckCircle size={16} className="text-gray-500" />
                          Complete Previous Follow-up
                        </h3>

                        <div className="space-y-4">
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                              Outcome <span className="text-red-500">*</span>
                            </label>
                            <select
                              value={followUpData.previousOutcome}
                              onChange={(e) =>
                                setFollowUpData((prev) => ({
                                  ...prev,
                                  previousOutcome: e.target.value,
                                }))
                              }
                              className="w-full border border-gray-300 rounded-lg px-4 py-3 text-sm bg-white focus:ring-2 focus:ring-purple-500 focus:border-purple-400 outline-none transition"
                            >
                              <option value="">Select outcome...</option>
                              <option value="Completed">Completed</option>
                              <option value="Missed">
                                Missed / No Response
                              </option>
                              <option value="Rescheduled">Rescheduled</option>
                              <option value="Client No-Show">
                                Client No-Show
                              </option>
                              <option value="Cancelled">Cancelled</option>
                            </select>
                          </div>

                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                              Outcome Notes{" "}
                              <span className="text-red-500">*</span>
                            </label>
                            <textarea
                              rows={3}
                              value={followUpData.previousNotes}
                              onChange={(e) =>
                                setFollowUpData((prev) => ({
                                  ...prev,
                                  previousNotes: e.target.value,
                                }))
                              }
                              placeholder="Reason for missing, or summary of the conversation..."
                              className="w-full px-4 py-3 rounded-lg border border-gray-300 bg-white shadow-sm text-sm text-gray-700 placeholder-gray-400 transition resize-none focus:ring-2 focus:ring-purple-500 focus:border-purple-400"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    <div>
                      <h3 className="text-slate-700 mb-4">
                        {deal.followUpDate
                          ? "Schedule Next Follow-up"
                          : "Schedule Follow-up"}
                      </h3>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Follow-up Date & Time{" "}
                        <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <DatePicker
                          selected={followUpData.followUpDate}
                          onChange={(date) => {
                            setFollowUpData((prev) => ({
                              ...prev,
                              followUpDate: date,
                            }));
                          }}
                          showTimeSelect
                          timeFormat="HH:mm"
                          timeIntervals={15}
                          timeCaption="Time"
                          dateFormat="MMMM d, yyyy h:mm aa"
                          placeholderText="Select date and time"
                          className="w-full border border-gray-300 rounded-lg px-4 py-3 text-sm bg-white focus:ring-2 focus:ring-purple-500 focus:border-purple-400 outline-none transition pl-10"
                          minDate={new Date()}
                          isClearable
                          calendarClassName="font-sans"
                          popperClassName="z-[10000]"
                        />
                        <Calendar className="absolute left-3 top-3.5 h-5 w-5 text-gray-400" />
                      </div>
                      <p className="text-xs text-gray-500 mt-2">
                        Select a date and time for the follow-up reminder
                      </p>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Follow-up Notes
                      </label>
                      <textarea
                        rows={4}
                        value={followUpData.followUpComment}
                        onChange={(e) => {
                          setFollowUpData((prev) => ({
                            ...prev,
                            followUpComment: e.target.value,
                          }));
                        }}
                        placeholder="Enter meeting agenda, discussion points, or specific items to cover..."
                        className="w-full px-4 py-3 rounded-lg border border-gray-300 bg-white shadow-sm text-sm text-gray-700 placeholder-gray-400 transition resize-none focus:ring-2 focus:ring-purple-500 focus:border-purple-400"
                      />
                    </div>
                  </div>
                </div>

                <div className="bg-gray-50 px-4 py-4 sm:px-6 flex flex-col sm:flex-row justify-end gap-3 border-t border-gray-200">
                  <button
                    type="button"
                    onClick={() => {
                      setIsFollowUpModalOpen(false);
                      setFollowUpData({
                        followUpDate: null,
                        followUpComment: "",
                        previousOutcome: "",
                        previousNotes: "",
                      });
                    }}
                    className="w-full sm:w-auto px-5 py-2.5 bg-white border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors order-3 sm:order-1"
                  >
                    Cancel
                  </button>
                  {deal.followUpDate && (
                    <button
                      type="button"
                      onClick={handleCompleteOnly}
                      disabled={isSubmitting}
                      className="w-full sm:w-auto px-5 py-2.5 bg-white border border-purple-600 text-purple-600 rounded-lg text-sm font-medium hover:bg-purple-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 order-2 sm:order-2"
                    >
                      {isSubmitting ? (
                        <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-purple-600"></div>
                      ) : (
                        <CheckCircle size={16} />
                      )}
                      Complete & No Next Follow-up
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleScheduleFollowUp}
                    disabled={isSubmitting || !followUpData.followUpDate}
                    className="w-full sm:w-auto px-5 py-2.5 bg-purple-600 border border-transparent rounded-lg text-sm font-medium text-white hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 order-1 sm:order-3"
                  >
                    {isSubmitting ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-white"></div>
                        Scheduling...
                      </>
                    ) : (
                      <>
                        <Calendar size={16} />
                        {deal.followUpDate
                          ? "Reschedule Follow-up"
                          : "Schedule Follow-up"}
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <div
        key={dealId}
        ref={attachSwipeContainerRef}
        onMouseDown={handleSwipeMouseDown}
        className={`max-w-6xl mx-auto select-none ${
          lastSwipeDirectionRef.current === "next"
            ? "deal-slide-in-right"
            : lastSwipeDirectionRef.current === "prev"
              ? "deal-slide-in-left"
              : ""
        }`}
        style={{
          transform: `translateX(${swipeX}px)`,
          transition: isSwipeAnimating
            ? `transform ${SWIPE_DURATION_MS}ms ease`
            : "none",
          cursor: prevDealInfo || nextDealInfo ? "grab" : "default",
          willChange: "transform",
          overscrollBehaviorX: "contain",
        }}
      >
        {/* Header Section */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-8">
          <div>
            <div className="flex items-center text-slate-600 mb-3">
              <Link
                to={pipelineListPath}
                className="inline-flex items-center text-sm font-medium text-blue-600 hover:text-blue-800 transition-colors"
              >
                <ArrowLeft size={16} className="mr-1" />
                Back to Pipeline
              </Link>
              <ChevronRight size={16} className="mx-2" />
              <span className="text-slate-500">View Deal</span>
            </div>
            <div className="flex items-center gap-3">
              {prevDealInfo && (
                <button
                  onClick={() => completeSwipe("prev")}
                  title={`Previous deal: ${prevDealInfo.dealName}`}
                  className="hidden sm:flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-slate-600 transition-colors max-w-[110px]"
                >
                  <ChevronLeft size={14} className="shrink-0" />
                  <span className="truncate">{prevDealInfo.dealName}</span>
                </button>
              )}
              <h1 className="text-gray-900 text-[1rem]">
                {deal.dealName}
              </h1>
              <div
                className={`inline-flex items-center px-4 py-2 rounded-full ${stageConfig.bgColor} ${stageConfig.color} border ${stageConfig.borderColor}`}
              >
                <StageIcon size={16} className="mr-2" />
                <span className="capitalize font-medium text-sm">
                  {stageConfig.label}
                </span>
              </div>
              {nextDealInfo && (
                <button
                  onClick={() => completeSwipe("next")}
                  title={`Next deal: ${nextDealInfo.dealName}`}
                  className="hidden sm:flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-slate-600 transition-colors max-w-[110px]"
                >
                  <span className="truncate">{nextDealInfo.dealName}</span>
                  <ChevronRight size={14} className="shrink-0" />
                </button>
              )}
            </div>
          </div>

          {/* Deal Score Top Right Header Badge (100% Deal Analysis Engine Score) */}
          {(() => {
            const currentScore = calculateDealAnalysisScore(deal);
            return (
              <div
                className={`inline-flex flex-col items-center px-5 py-2 rounded-xl border ${
                  currentScore >= 70
                    ? "bg-green-50 text-green-700 border-green-200"
                    : currentScore >= 40
                      ? "bg-amber-50 text-amber-700 border-amber-200"
                      : "bg-red-50 text-red-700 border-red-200"
                }`}
                title="Deal Analysis Score"
              >
                <span className="text-2xl font-bold leading-none">
                  {currentScore}
                </span>
                <span className="text-xs font-medium uppercase tracking-wide mt-1">
                  Deal Score
                </span>
              </div>
            );
          })()}
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-200 mb-6 overflow-x-auto">
          <button
            className={`px-4 py-3 font-medium text-sm border-b-2 transition-colors whitespace-nowrap ${
              activeTab === "details"
                ? "border-blue-500 text-blue-600"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
            onClick={() => setActiveTab("details")}
          >
            Details
          </button>
          <button
            className={`px-4 py-3 font-medium text-sm border-b-2 transition-colors whitespace-nowrap ${
              activeTab === "deal_score"
                ? "border-blue-500 text-blue-600"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
            onClick={() => setActiveTab("deal_score")}
          >
            Deal Score
          </button>
          {canSeeTab.tasks_targets && (
            <button
              className={`px-4 py-3 font-medium text-sm border-b-2 transition-colors whitespace-nowrap ${
                activeTab === "tasks_targets"
                  ? "border-blue-500 text-blue-600"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              }`}
              onClick={() => setActiveTab("tasks_targets")}
            >
              Tasks & Targets
            </button>
          )}
          <button
            className={`px-4 py-3 font-medium text-sm border-b-2 transition-colors whitespace-nowrap ${
              activeTab === "attachments"
                ? "border-blue-500 text-blue-600"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
            onClick={() => setActiveTab("attachments")}
          >
            Attachments{" "}
            {deal.attachments &&
              deal.attachments.filter(a => !a.isDeleted && !a.deletedAt).length > 0 &&
              `(${deal.attachments.filter(a => !a.isDeleted && !a.deletedAt).length})`}
          </button>
          <button
            className={`px-4 py-3 font-medium text-sm border-b-2 transition-colors whitespace-nowrap ${
              activeTab === "images"
                ? "border-blue-500 text-blue-600"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
            onClick={() => setActiveTab("images")}
          >
            Images{" "}
            {deal.images &&
              deal.images.filter(i => !i.isDeleted && !i.deletedAt).length > 0 &&
              `(${deal.images.filter(i => !i.isDeleted && !i.deletedAt).length})`}
          </button>
          <button
            className={`px-4 py-3 font-medium text-sm border-b-2 transition-colors whitespace-nowrap ${
              activeTab === "activity"
                ? "border-blue-500 text-blue-600"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
            onClick={() => setActiveTab("activity")}
          >
            Activity
          </button>
          <button
            className={`px-4 py-3 font-medium text-sm border-b-2 transition-colors whitespace-nowrap ${
              activeTab === "followup"
                ? "border-blue-500 text-blue-600"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
            onClick={() => setActiveTab("followup")}
          >
            Follow-up History
          </button>
          <button
            className={`px-4 py-3 font-medium text-sm border-b-2 transition-colors whitespace-nowrap ${
              activeTab === "notes"
                ? "border-blue-500 text-blue-600"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
            onClick={() => setActiveTab("notes")}
          >
            Notes
          </button>
          {canSeeTab.proposal && (
            <button
              className={`px-4 py-3 font-medium text-sm border-b-2 transition-colors whitespace-nowrap ${
                activeTab === "proposal"
                  ? "border-blue-500 text-blue-600"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              }`}
              onClick={() => setActiveTab("proposal")}
            >
              Proposal
            </button>
          )}
          {canSeeTab.invoice && (
            <button
              className={`px-4 py-3 font-medium text-sm border-b-2 transition-colors whitespace-nowrap ${
                activeTab === "invoice"
                  ? "border-blue-500 text-blue-600"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              }`}
              onClick={() => setActiveTab("invoice")}
            >
              Invoice
            </button>
          )}
          {canSeeTab.meetings && (
            <button
              className={`px-4 py-3 font-medium text-sm border-b-2 transition-colors whitespace-nowrap ${
                activeTab === "meeting"
                  ? "border-blue-500 text-blue-600"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              }`}
              onClick={() => setActiveTab("meeting")}
            >
              Meeting
            </button>
          )}
          {canSeeTab.email && (
            <button
              className={`px-4 py-3 font-medium text-sm border-b-2 transition-colors whitespace-nowrap ${
                activeTab === "email"
                  ? "border-blue-500 text-blue-600"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              }`}
              onClick={() => setActiveTab("email")}
            >
              Email
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Content Column */}
          <div
            className={
              activeTab === "deal_score" ? "lg:col-span-3" : "lg:col-span-2"
            }
          >
            {/* Deal Score Tab */}
            {activeTab === "deal_score" && (
              <div className="space-y-6 animate-fade-in">
                {/* Section 1: Score & Health Overview (Strict Deal Analysis Match) */}
                <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 overflow-hidden">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-slate-100">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                        <Sparkles size={14} className="text-amber-500" />
                        <span>Deal Score & Health Analysis</span>
                      </div>
                      <h2 className="text-slate-900">
                        {deal.dealName}
                      </h2>
                      <p className="text-base text-slate-600">
                        {deal.companyName || "No Company Specified"}
                      </p>
                    </div>

                    {/* Score & Health Status Badge (Derived 100% from Deal Analysis STAGE_ACTIONS) */}
                    {(() => {
                      const analysisScore = calculateDealAnalysisScore(deal);
                      const stageConfig =
                        STAGE_ACTIONS[deal.stage] ||
                        STAGE_ACTIONS["Qualification"];
                      const statusLabel = stageConfig.label;

                      let badgeStyle =
                        "bg-blue-50 text-blue-700 border-blue-200";
                      if (statusLabel === "Need Attention") {
                        badgeStyle =
                          "bg-amber-50 text-amber-700 border-amber-200";
                      } else if (statusLabel === "Follow-up Needed") {
                        badgeStyle = "bg-blue-50 text-blue-700 border-blue-200";
                      } else if (statusLabel === "Payment Pending") {
                        badgeStyle =
                          "bg-purple-50 text-purple-700 border-purple-200";
                      } else if (
                        statusLabel === "Deal Closed" ||
                        statusLabel === "Converted"
                      ) {
                        badgeStyle =
                          "bg-emerald-100 text-emerald-800 border-emerald-300";
                      } else if (statusLabel === "Deal Lost") {
                        badgeStyle = "bg-rose-50 text-rose-700 border-rose-200";
                      }

                      return (
                        <div className="flex items-center gap-4 bg-slate-50 border border-slate-200 rounded-2xl p-3 px-5">
                          <div className="text-center pr-4 border-r border-slate-200">
                            <span className="block text-3xl font-extrabold text-slate-900">
                              {analysisScore}
                            </span>
                            <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">
                              Out of 100
                            </span>
                          </div>
                          <div>
                            <span
                              className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-full border ${badgeStyle}`}
                            >
                              <span className="w-1.5 h-1.5 rounded-full bg-current"></span>
                              {statusLabel}
                            </span>
                            <p className="text-xs text-slate-500 mt-1 max-w-[180px] truncate">
                              Deal Analysis Status
                            </p>
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Key Deal Metadata Row */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 text-sm">
                    <div className="bg-slate-50/70 p-3 rounded-lg border border-slate-100">
                      <span className="text-xs text-slate-400 block font-medium">
                        Stage
                      </span>
                      <span className="font-semibold text-slate-800">
                        {deal.stage || "Qualification"}
                      </span>
                    </div>
                    <div className="bg-slate-50/70 p-3 rounded-lg border border-slate-100">
                      <span className="text-xs text-slate-400 block font-medium">
                        Deal Value
                      </span>
                      <span className="font-semibold text-slate-800 inline-flex items-center gap-1.5">
                        <CurrencyLogo
                          currency={resolveDealCurrency(deal)}
                          size={15}
                          className="text-slate-600 flex-shrink-0"
                        />
                        {formatCurrencyValue(deal.value)}
                      </span>
                    </div>
                    <div className="bg-slate-50/70 p-3 rounded-lg border border-slate-100">
                      <span className="text-xs text-slate-400 block font-medium">
                        Follow-Up Date
                      </span>
                      <span className="font-semibold text-slate-800">
                        {deal.followUpDate
                          ? new Date(deal.followUpDate).toLocaleDateString()
                          : "Not Scheduled"}
                      </span>
                    </div>
                    <div className="bg-slate-50/70 p-3 rounded-lg border border-slate-100">
                      <span className="text-xs text-slate-400 block font-medium">
                        Assigned To
                      </span>
                      <span className="font-semibold text-slate-800 truncate block">
                        {deal.assignedTo
                          ? `${deal.assignedTo.firstName || ""} ${deal.assignedTo.lastName || ""}`.trim()
                          : "Unassigned"}
                      </span>
                      {deal.manager?.firstName && (
                        <span className="text-xs text-slate-500 block truncate">
                          Manager: {`${deal.manager.firstName} ${deal.manager.lastName || ""}`.trim()}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Section 2: Why This Deal Scored {analysisScore}/100 */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Supporting Factors & Score Calculation Breakdown */}
                  <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
                    {(() => {
                      const breakdown = getWeightedScoreBreakdown(deal);
                      const positiveComponents = breakdown.components.filter(
                        (c) => c.pts >= 0,
                      );

                      return (
                        <>
                          <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100">
                            <div className="flex items-center gap-2">
                              <div className="p-1.5 bg-emerald-100 rounded-lg text-emerald-600">
                                <CheckCircle size={16} />
                              </div>
                              <h3 className="text-slate-700">
                                Why This Deal Scored {breakdown.total}/100
                              </h3>
                            </div>
                            <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">
                              Score Breakdown
                            </span>
                          </div>

                          <div className="space-y-2 text-xs">
                            {/* Base Score Row */}
                            <div className="flex items-center justify-between p-2 bg-slate-50 rounded-lg border border-slate-100">
                              <div className="flex items-center gap-2">
                                <span className="text-slate-400 font-bold">
                                  ●
                                </span>
                                <span className="font-medium text-slate-700">
                                  Base Deal Score
                                </span>
                              </div>
                              <span className="font-bold text-slate-700 bg-white px-2 py-0.5 rounded border border-slate-200 text-xs">
                                +{breakdown.base} pts
                              </span>
                            </div>

                            {/* Component Score Rows */}
                            {positiveComponents.map((item, idx) => (
                              <div
                                key={`pos-c-${idx}`}
                                className="flex items-center justify-between p-2 bg-emerald-50/50 rounded-lg border border-emerald-100/70"
                              >
                                <div className="flex items-center gap-2">
                                  <span className="text-emerald-500 font-bold">
                                    ✓
                                  </span>
                                  <div>
                                    <span className="font-semibold text-slate-800 block">
                                      {item.name}
                                    </span>
                                    <span className="text-xs text-slate-500 block">
                                      {item.detail}
                                    </span>
                                  </div>
                                </div>
                                <span className="font-bold text-emerald-700 bg-emerald-100/70 px-2 py-0.5 rounded text-xs">
                                  +{item.pts} pts
                                </span>
                              </div>
                            ))}

                            {/* Total Score Footer */}
                            <div className="flex items-center justify-between pt-2 mt-3 border-t border-slate-200 font-bold text-slate-900 text-xs">
                              <span>Total Score:</span>
                              <span className="text-sm text-indigo-600 bg-indigo-50 border border-indigo-100 px-2.5 py-0.5 rounded-lg">
                                {breakdown.total} / 100
                              </span>
                            </div>
                          </div>
                        </>
                      );
                    })()}
                  </div>

                  {/* Areas Requiring Attention */}
                  <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
                    <div className="flex items-center gap-2 mb-4 pb-2 border-b border-slate-100">
                      <div className="p-1.5 bg-amber-100 rounded-lg text-amber-600">
                        <AlertCircle size={16} />
                      </div>
                      <h3 className="text-slate-700">
                        Areas Requiring Attention
                      </h3>
                    </div>
                    <ul className="space-y-2 text-xs text-slate-700">
                      {(() => {
                        const breakdown = getWeightedScoreBreakdown(deal);
                        const negativeComponents = breakdown.components.filter(
                          (c) => c.pts < 0,
                        );

                        const extraConcerns = [];
                        if (!deal.followUpDate) {
                          extraConcerns.push(
                            "No upcoming follow-up date currently scheduled",
                          );
                        }
                        if (highlights?.pendingTasks?.length > 0) {
                          extraConcerns.push(
                            `${highlights.pendingTasks.length} pending task(s) require action`,
                          );
                        }
                        if (
                          dealInvoices.some(
                            (i) => i.status !== "paid" && i.status !== "Paid",
                          )
                        ) {
                          extraConcerns.push(
                            "Unpaid invoice(s) pending payment confirmation",
                          );
                        }
                        if (deal.stage === "Closed Lost" && deal.lossReason) {
                          extraConcerns.push(`Loss Reason: ${deal.lossReason}`);
                        }

                        if (
                          negativeComponents.length === 0 &&
                          extraConcerns.length === 0
                        ) {
                          return (
                            <li className="text-slate-400 italic py-4 text-center bg-slate-50/50 rounded-lg border border-dashed border-slate-200">
                              No immediate risk areas or penalties flagged.
                            </li>
                          );
                        }

                        return (
                          <>
                            {negativeComponents.map((item, idx) => (
                              <li
                                key={`neg-c-${idx}`}
                                className="flex items-start justify-between gap-2 p-2 bg-rose-50/50 rounded-lg border border-rose-100/70"
                              >
                                <div className="flex items-start gap-2">
                                  <span className="text-rose-500 font-bold mt-0.5">
                                    ⚠
                                  </span>
                                  <div>
                                    <span className="font-semibold text-slate-800 block">
                                      {item.name}
                                    </span>
                                    <span className="text-xs text-slate-500 block">
                                      {item.detail}
                                    </span>
                                  </div>
                                </div>
                                <span className="font-bold text-rose-700 bg-rose-100/70 px-2 py-0.5 rounded text-xs">
                                  {item.pts} pts
                                </span>
                              </li>
                            ))}
                            {extraConcerns.map((item, idx) => (
                              <li
                                key={`neg-e-${idx}`}
                                className="flex items-start gap-2 p-2 bg-amber-50/50 rounded-lg border border-amber-100/70"
                              >
                                <span className="text-amber-500 font-bold mt-0.5">
                                  ⚠
                                </span>
                                <span className="text-slate-700">{item}</span>
                              </li>
                            ))}
                          </>
                        );
                      })()}
                    </ul>
                  </div>
                </div>

                {/* Section 3: Next Best Action & Suggested Next Step (Exact Deal Analysis Match) */}
                <div className="bg-gradient-to-r from-blue-50/80 via-indigo-50/50 to-white rounded-xl shadow-sm border border-blue-100 p-5">
                  {(() => {
                    const stageConfig =
                      STAGE_ACTIONS[deal.stage] ||
                      STAGE_ACTIONS["Qualification"];
                    const suggestedNextStep = stageConfig.nextStep;
                    const availableActions = stageConfig.actions || [];

                    return (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between border-b border-blue-100 pb-3">
                          <div>
                            <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
                              Next Best Action
                            </span>
                            <h3 className="text-slate-700 mt-0.5">
                              Current Stage:{" "}
                              <span className="text-indigo-600">
                                {deal.stage || "Qualification"}
                              </span>
                            </h3>
                          </div>
                          <div className="text-right">
                            <span className="text-xs text-slate-400 block uppercase font-medium">
                              Suggested Next Step
                            </span>
                            <span className="text-xs font-bold text-blue-700 bg-blue-100/70 px-2.5 py-1 rounded-full inline-block mt-0.5">
                              {suggestedNextStep}
                            </span>
                          </div>
                        </div>

                        {/* Working Action Buttons derived directly from Deal Analysis STAGE_ACTIONS */}
                        <div className="flex flex-wrap items-center gap-3 pt-1">
                          {availableActions.map((actionName, idx) => {
                            if (actionName === "Manage Follow-ups & History") {
                              return (
                                <button
                                  key={idx}
                                  onClick={() => setIsFollowUpModalOpen(true)}
                                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs rounded-lg transition-colors inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
                                >
                                  <Clock size={14} />
                                  Manage Follow-ups & History
                                </button>
                              );
                            }
                            if (actionName === "Send Proposal") {
                              if (!canSeeTab.proposal) return null;
                              return (
                                <button
                                  key={idx}
                                  onClick={() => setActiveTab("proposal")}
                                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs rounded-lg transition-colors inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
                                >
                                  <Send size={14} />
                                  Send Proposal
                                </button>
                              );
                            }
                            if (actionName === "Send Invoice") {
                              if (!canSeeTab.invoice) return null;
                              return (
                                <button
                                  key={idx}
                                  onClick={() => setActiveTab("invoice")}
                                  className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white font-medium text-xs rounded-lg transition-colors inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
                                >
                                  <FileText size={14} />
                                  Send Invoice
                                </button>
                              );
                            }
                            if (actionName === "Convert to Won") {
                              return (
                                <button
                                  key={idx}
                                  onClick={handleConvertToWon}
                                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs rounded-lg transition-colors inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
                                >
                                  <CheckCircle size={14} />
                                  Convert to Won
                                </button>
                              );
                            }
                            if (actionName === "View in CLV Dashboard") {
                              return (
                                <button
                                  key={idx}
                                  onClick={() => navigate(`/cltv/dashboard`)}
                                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs rounded-lg transition-colors inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
                                >
                                  <BarChart size={14} />
                                  View in CLV Dashboard
                                </button>
                              );
                            }
                            if (actionName === "Review Loss Reasons") {
                              return (
                                <button
                                  key={idx}
                                  onClick={openLostDealModal}
                                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-medium text-xs rounded-lg transition-colors inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
                                >
                                  <AlertTriangle size={14} />
                                  Review Loss Reasons
                                </button>
                              );
                            }
                            return null;
                          })}
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* Section 4: Statistical Visualization (Deal Analysis Engine Data) */}
                <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-6">
                  <h3 className="text-slate-700 border-b border-slate-100 pb-3 flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <Activity size={16} className="text-blue-600" />
                      <span>Deal Analysis & Statistical Visualizations</span>
                    </span>
                    <span className="text-xs font-normal text-slate-400">
                      3 Interactive Charts
                    </span>
                  </h3>

                  {/* 3 Presentation Charts Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {/* Chart 1: Deal Analysis Score Factors BarChart */}
                    <div className="bg-slate-50/80 p-4 rounded-xl border border-slate-100 flex flex-col justify-between">
                      <div>
                        <h3 className="text-slate-700 mb-1">
                          Deal Analysis Score Breakdown
                        </h3>
                        <p className="text-base text-slate-600 mb-3">
                          Impacts from Deal Analysis Engine
                        </p>
                      </div>
                      {(() => {
                        const stageBase = calculateStageScore(deal);
                        const followUpImpact = calculateFollowUpScore(deal);
                        const activityImpact = calculateActivityScore(deal);
                        const valueTierImpact = calculateValueScore(deal);

                        const scoreFactorsData = [
                          { name: "Base", pts: 50, color: "#94a3b8" },
                          { name: "Stage", pts: stageBase, color: "#3b82f6" },
                          {
                            name: "Follow-up",
                            pts: Math.abs(followUpImpact),
                            color: followUpImpact < 0 ? "#ef4444" : "#10b981",
                          },
                          {
                            name: "Activity",
                            pts: Math.abs(activityImpact),
                            color: activityImpact < 0 ? "#f59e0b" : "#10b981",
                          },
                          {
                            name: "Value Tier",
                            pts: valueTierImpact,
                            color: "#8b5cf6",
                          },
                        ];

                        return (
                          <div className="h-44 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                              <BarChart
                                data={scoreFactorsData}
                                margin={{
                                  top: 10,
                                  right: 10,
                                  left: -25,
                                  bottom: 0,
                                }}
                              >
                                <XAxis
                                  dataKey="name"
                                  tick={{ fontSize: "0.625rem", fill: "#64748b" }}
                                  axisLine={false}
                                  tickLine={false}
                                />
                                <YAxis
                                  allowDecimals={false}
                                  tick={{ fontSize: "0.625rem", fill: "#64748b" }}
                                  axisLine={false}
                                  tickLine={false}
                                />
                                <Tooltip
                                  contentStyle={{
                                    backgroundColor: "#0f172a",
                                    borderRadius: "0.5rem",
                                    border: "none",
                                    color: "#fff",
                                    fontSize: "0.6875rem",
                                  }}
                                  formatter={(value, name) => [
                                    `${value} pts`,
                                    name,
                                  ]}
                                />
                                <Bar dataKey="pts" radius={[4, 4, 0, 0]}>
                                  {scoreFactorsData.map((entry, index) => (
                                    <Cell
                                      key={`score-cell-${index}`}
                                      fill={entry.color}
                                    />
                                  ))}
                                </Bar>
                              </BarChart>
                            </ResponsiveContainer>
                          </div>
                        );
                      })()}
                    </div>

                    {/* Chart 2: Positive vs Attention Factors PieChart */}
                    <div className="bg-slate-50/80 p-4 rounded-xl border border-slate-100 flex flex-col justify-between">
                      <div>
                        <h3 className="text-slate-700 mb-1">
                          Health Factors Ratio
                        </h3>
                        <p className="text-base text-slate-600 mb-3">
                          Positive points vs penalties
                        </p>
                      </div>
                      {(() => {
                        const stageBase = calculateStageScore(deal);
                        const followUpImpact = calculateFollowUpScore(deal);
                        const activityImpact = calculateActivityScore(deal);
                        const valueTierImpact = calculateValueScore(deal);

                        const positivePts =
                          50 +
                          stageBase +
                          (followUpImpact > 0 ? followUpImpact : 0) +
                          (activityImpact > 0 ? activityImpact : 0) +
                          valueTierImpact;
                        const penaltyPts =
                          (followUpImpact < 0 ? Math.abs(followUpImpact) : 0) +
                          (activityImpact < 0 ? Math.abs(activityImpact) : 0);

                        const healthPieData = [
                          {
                            name: "Positive Points",
                            value: positivePts,
                            color: "#10b981",
                          },
                          {
                            name: "Penalties",
                            value: penaltyPts > 0 ? penaltyPts : 1,
                            color: penaltyPts > 0 ? "#ef4444" : "#e2e8f0",
                          },
                        ];

                        return (
                          <div className="h-44 w-full flex items-center justify-center">
                            <ResponsiveContainer width="100%" height="100%">
                              <PieChart>
                                <Pie
                                  data={healthPieData}
                                  cx="50%"
                                  cy="45%"
                                  innerRadius={30}
                                  outerRadius={55}
                                  paddingAngle={4}
                                  dataKey="value"
                                >
                                  {healthPieData.map((entry, index) => (
                                    <Cell
                                      key={`pie-cell-${index}`}
                                      fill={entry.color}
                                    />
                                  ))}
                                </Pie>
                                <Tooltip
                                  contentStyle={{
                                    backgroundColor: "#0f172a",
                                    borderRadius: "0.5rem",
                                    border: "none",
                                    color: "#fff",
                                    fontSize: "0.6875rem",
                                  }}
                                />
                                <Legend
                                  iconSize={8}
                                  wrapperStyle={{ fontSize: "0.625rem" }}
                                />
                              </PieChart>
                            </ResponsiveContainer>
                          </div>
                        );
                      })()}
                    </div>

                    {/* Chart 3: Activity Breakdown BarChart */}
                    <div className="bg-slate-50/80 p-4 rounded-xl border border-slate-100 flex flex-col justify-between">
                      <div>
                        <h3 className="text-slate-700 mb-1">
                          Activity Volume
                        </h3>
                        <p className="text-base text-slate-600 mb-3">
                          Logged CRM activities
                        </p>
                      </div>
                      {(() => {
                        const chartData = [
                          {
                            name: "Meetings",
                            count: dealMeetings.length,
                            color: "#ec4899",
                          },
                          {
                            name: "Proposals",
                            count: dealProposals.length,
                            color: "#14b8a6",
                          },
                          {
                            name: "Invoices",
                            count: dealInvoices.length,
                            color: "#22c55e",
                          },
                          {
                            name: "Emails",
                            count: dealEmails.length,
                            color: "#06b6d4",
                          },
                          {
                            name: "Notes",
                            count: notes.length,
                            color: "#eab308",
                          },
                          {
                            name: "Tasks",
                            count: highlights?.pendingTasks?.length || 0,
                            color: "#6366f1",
                          },
                        ];

                        return (
                          <div className="h-44 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                              <BarChart
                                data={chartData}
                                margin={{
                                  top: 10,
                                  right: 10,
                                  left: -25,
                                  bottom: 0,
                                }}
                              >
                                <XAxis
                                  dataKey="name"
                                  tick={{ fontSize: "0.625rem", fill: "#64748b" }}
                                  axisLine={false}
                                  tickLine={false}
                                />
                                <YAxis
                                  allowDecimals={false}
                                  tick={{ fontSize: "0.625rem", fill: "#64748b" }}
                                  axisLine={false}
                                  tickLine={false}
                                />
                                <Tooltip
                                  contentStyle={{
                                    backgroundColor: "#0f172a",
                                    borderRadius: "0.5rem",
                                    border: "none",
                                    color: "#fff",
                                    fontSize: "0.6875rem",
                                  }}
                                />
                                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                                  {chartData.map((entry, index) => (
                                    <Cell
                                      key={`cell-${index}`}
                                      fill={entry.color}
                                    />
                                  ))}
                                </Bar>
                              </BarChart>
                            </ResponsiveContainer>
                          </div>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Pipeline Stage Progress Visual */}
                  <div>
                    <h3 className="text-slate-700 mb-3">
                      Pipeline Stage Progress
                    </h3>
                    <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-100">
                      {DEAL_STAGES.map((stg, index) => {
                        const currentStageIdx = DEAL_STAGES.indexOf(
                          deal.stage || "Qualification",
                        );
                        const isCurrent = deal.stage === stg;
                        const isPassed = index < currentStageIdx;

                        let dotStyle = "bg-slate-200 text-slate-400";
                        if (isCurrent)
                          dotStyle =
                            "bg-blue-600 text-white ring-4 ring-blue-100";
                        else if (isPassed)
                          dotStyle = "bg-emerald-500 text-white";

                        return (
                          <div key={stg} className="flex items-center gap-3">
                            <div
                              className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold transition-all ${dotStyle}`}
                            >
                              {isPassed ? "✓" : index + 1}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between">
                                <span
                                  className={`text-xs font-medium ${isCurrent ? "text-blue-600 font-bold" : isPassed ? "text-slate-800" : "text-slate-400"}`}
                                >
                                  {stg}
                                </span>
                                {isCurrent && (
                                  <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-semibold">
                                    Current Stage
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Section 5: Recent Activity Summary Feed */}
                <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
                  <h3 className="text-slate-700 border-b border-slate-100 pb-3 flex items-center justify-between mb-4">
                    <span className="flex items-center gap-2">
                      <Clock size={16} className="text-slate-500" />
                      <span>Recent Activity Log</span>
                    </span>
                    <button
                      onClick={() => setActiveTab("activity")}
                      className="text-xs text-blue-600 hover:underline font-medium"
                    >
                      View All Activity →
                    </button>
                  </h3>

                  {activityFeed.length === 0 ? (
                    <p className="text-xs text-slate-400 italic py-4 text-center">
                      No recent activity recorded.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {activityFeed.slice(0, 4).map((event, idx) => {
                        const meta = activityMetaOf(event);
                        const IconComp = meta.icon;
                        return (
                          <div
                            key={idx}
                            className="flex items-start gap-3 text-xs p-2.5 rounded-lg bg-slate-50 border border-slate-100"
                          >
                            <div
                              className={`p-2 rounded-lg flex-shrink-0 ${meta.bg}`}
                            >
                              <IconComp size={14} className={meta.iconColor} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className={`font-medium text-slate-800${activityTextClass(event)}`}>
                                {activityText(event)}
                                <DeletedInvoiceTag event={event} />
                              </p>
                              <p className="text-xs text-slate-400 mt-0.5">
                                {event.timestamp
                                  ? new Date(event.timestamp).toLocaleString()
                                  : "Recently"}
                                {event.performedBy?.name
                                  ? ` • by ${personLabel(event.performedBy)}`
                                  : ""}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Details Card */}
            {activeTab === "details" && (
              <>
                <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-slate-200">
                  <div className="p-6 border-b border-slate-100 flex items-start justify-between gap-4">
                    <div>
                      <h2 className="text-slate-900">
                        Deal Details
                      </h2>
                      <p className="text-base text-slate-600 mt-1">
                        Comprehensive information about this deal
                      </p>
                    </div>
                    {!isEditingDetails && (
                      <button
                        onClick={startEditDetails}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-blue-600 hover:bg-blue-50 rounded-lg transition-colors flex-shrink-0"
                      >
                        <Edit size={15} />
                        Edit
                      </button>
                    )}
                  </div>
                  <div className="p-6">
                    {!isEditingDetails ? (
                      <>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* Deal Information */}
                        <div className="space-y-5">
                          <div>
                            <h3 className="text-slate-700 mb-3">
                              Deal Information
                            </h3>
                            <div className="space-y-4">
                              <div className="flex items-center text-slate-700">
                                <Tag
                                  size={18}
                                  className="mr-3 text-slate-500"
                                />
                                <div>
                                  <p className="text-sm font-medium">
                                    Deal Name
                                  </p>
                                  <p className="text-slate-900">
                                    {deal.dealName}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center text-slate-700">
                                <CurrencyLogo
                                  currency={resolveDealCurrency(deal)}
                                  size={18}
                                  className="mr-3 text-slate-500 flex-shrink-0"
                                />
                                <div>
                                  <p className="text-sm font-medium">Value</p>
                                  <p className="text-slate-900">
                                    {formatCurrencyValue(deal.value)}
                                  </p>
                                </div>
                              </div>
                              {deal.notes && (
                                <button
                                  type="button"
                                  onClick={() => setIsNotesPopupOpen(true)}
                                  className="w-full flex items-start text-left text-slate-700 hover:bg-slate-50 rounded-lg -mx-2 px-2 py-1 transition-colors group"
                                >
                                  <BookOpen
                                    size={18}
                                    className="mr-3 mt-0.5 text-slate-500 flex-shrink-0 group-hover:text-blue-600 transition-colors"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <p className="text-sm font-medium group-hover:text-blue-600 transition-colors">
                                      Notes
                                    </p>
                                    <p className="text-slate-900 truncate">
                                      {deal.notes}
                                    </p>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                      {formatNotesMeta(deal)}
                                    </p>
                                  </div>
                                </button>
                              )}
                              {deal.followUpDate && (
                                <div className="flex items-center text-slate-700">
                                  <Clock
                                    size={18}
                                    className="mr-3 text-slate-500"
                                  />
                                  <div>
                                    <p className="text-sm font-medium">
                                      Follow-up Date
                                    </p>
                                    <p className="text-slate-900">
                                      {deal.followUpDate ? (
                                        <>
                                          {new Date(
                                            deal.followUpDate,
                                          ).toLocaleDateString("en-US", {
                                            weekday: "short",
                                            year: "numeric",
                                            month: "short",
                                            day: "numeric",
                                          })}
                                          <span className="text-slate-500 ml-2">
                                            •{" "}
                                            {new Date(
                                              deal.followUpDate,
                                            ).toLocaleTimeString("en-US", {
                                              hour: "2-digit",
                                              minute: "2-digit",
                                              hour12: true,
                                            })}
                                          </span>
                                        </>
                                      ) : (
                                        <span className="text-slate-400">
                                          Not set
                                        </span>
                                      )}
                                    </p>
                                    {deal.followUpComment && (
                                      <p className="text-sm text-slate-600 mt-2">
                                        <span className="font-medium">
                                          Notes:
                                        </span>{" "}
                                        {deal.followUpComment}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              )}
                              {(userRole === "Admin" || isTeamManager()) && (
                                <div className="flex items-center text-slate-700">
                                  <UserCheck
                                    size={18}
                                    className="mr-3 text-slate-500"
                                  />
                                  <div>
                                    <p className="text-sm font-medium">
                                      Assign To
                                    </p>
                                    <p className="text-slate-900">
                                      {deal.assignedTo
                                        ? `${deal.assignedTo.firstName || ""} ${deal.assignedTo.lastName || ""}`.trim()
                                        : "Unassigned"}
                                    </p>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Company Information */}
                        <div className="space-y-5">
                          <div>
                            <h3 className="text-slate-700 mb-3">
                              Company Information
                            </h3>
                            <div className="space-y-4">
                              <div className="flex items-center text-slate-700">
                                <Building
                                  size={18}
                                  className="mr-3 text-slate-500"
                                />
                                <div>
                                  <p className="text-sm font-medium">
                                    Company Name
                                  </p>
                                  <p className="text-slate-900">
                                    {deal.companyName || "Not specified"}
                                  </p>
                                </div>
                              </div>
                              {deal.email && (
                                <div className="flex items-center text-slate-700">
                                  <Mail
                                    size={18}
                                    className="mr-3 text-slate-500"
                                  />
                                  <div>
                                    <p className="text-sm font-medium">Email</p>
                                    <a
                                      href={`mailto:${deal.email}`}
                                      className="text-blue-600 hover:underline text-slate-900"
                                    >
                                      {deal.email}
                                    </a>
                                  </div>
                                </div>
                              )}
                              {deal.phoneNumber && (
                                <div className="flex items-center text-slate-700">
                                  <Phone
                                    size={18}
                                    className="mr-3 text-slate-500"
                                  />
                                  <div>
                                    <p className="text-sm font-medium">
                                      Phone Number
                                    </p>
                                    <a
                                      href={`tel:${deal.phoneNumber.startsWith("+") ? deal.phoneNumber : `+${deal.phoneNumber}`}`}
                                      className="text-blue-600 hover:underline text-slate-900"
                                    >
                                      {deal.phoneNumber.startsWith("+")
                                        ? deal.phoneNumber
                                        : `+${deal.phoneNumber}`}
                                    </a>
                                  </div>
                                </div>
                              )}
                              {deal.alternativeEmail && (
                                <div className="flex items-center text-slate-700">
                                  <Mail
                                    size={18}
                                    className="mr-3 text-slate-500"
                                  />
                                  <div>
                                    <p className="text-sm font-medium">
                                      Alternative Email
                                    </p>
                                    <a
                                      href={`mailto:${deal.alternativeEmail}`}
                                      className="text-blue-600 hover:underline text-slate-900"
                                    >
                                      {deal.alternativeEmail}
                                    </a>
                                  </div>
                                </div>
                              )}
                              {deal.alternativeNumber && (
                                <div className="flex items-center text-slate-700">
                                  <Phone
                                    size={18}
                                    className="mr-3 text-slate-500"
                                  />
                                  <div>
                                    <p className="text-sm font-medium">
                                      Alternative Number
                                    </p>
                                    <a
                                      href={`tel:${deal.alternativeNumber.startsWith("+") ? deal.alternativeNumber : `+${deal.alternativeNumber}`}`}
                                      className="text-blue-600 hover:underline text-slate-900"
                                    >
                                      {deal.alternativeNumber.startsWith("+")
                                        ? deal.alternativeNumber
                                        : `+${deal.alternativeNumber}`}
                                    </a>
                                  </div>
                                </div>
                              )}
                              <div className="flex items-center text-slate-700">
                                <Briefcase
                                  size={18}
                                  className="mr-3 text-slate-500"
                                />
                                <div>
                                  <p className="text-sm font-medium">
                                    Industry
                                  </p>
                                  <p className="text-slate-900">
                                    {deal.industry || "Not specified"}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center text-slate-700">
                                <Building2
                                  size={18}
                                  className="mr-3 text-slate-500"
                                />
                                <div>
                                  <p className="text-sm font-medium">
                                    Client Type
                                  </p>
                                  <p className="text-slate-900">
                                    {deal.clientType || "Not specified"}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center text-slate-700">
                                <Globe
                                  size={18}
                                  className="mr-3 text-slate-500"
                                />
                                <div>
                                  <p className="text-sm font-medium">
                                    Source
                                  </p>
                                  <p className="text-slate-900">
                                    {deal.source || "Not specified"}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center text-slate-700">
                                <MapPin
                                  size={18}
                                  className="mr-3 text-slate-500"
                                />
                                <div>
                                  <p className="text-sm font-medium">Address</p>
                                  <p className="text-slate-900">
                                    {deal.address || "Not specified"}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center text-slate-700">
                                <MapPin
                                  size={18}
                                  className="mr-3 text-slate-500"
                                />
                                <div>
                                  <p className="text-sm font-medium">City</p>
                                  <p className="text-slate-900">
                                    {deal.city || "Not specified"}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center text-slate-700">
                                <MapPin
                                  size={18}
                                  className="mr-3 text-slate-500"
                                />
                                <div>
                                  <p className="text-sm font-medium">State</p>
                                  <p className="text-slate-900">
                                    {deal.state || "Not specified"}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center text-slate-700">
                                <MapPin
                                  size={18}
                                  className="mr-3 text-slate-500"
                                />
                                <div>
                                  <p className="text-sm font-medium">Pincode</p>
                                  <p className="text-slate-900">
                                    {deal.pincode || "Not specified"}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center text-slate-700">
                                <Globe
                                  size={18}
                                  className="mr-3 text-slate-500"
                                />
                                <div>
                                  <p className="text-sm font-medium">Country</p>
                                  <p className="text-slate-900">
                                    {deal.country || "Not specified"}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center text-slate-700">
                                <LocateFixed
                                  size={18}
                                  className="mr-3 text-slate-500"
                                />
                                <div>
                                  <p className="text-sm font-medium">Latitude</p>
                                  <p className="text-slate-900">
                                    {deal.latitude || "Not specified"}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center text-slate-700">
                                <LocateFixed
                                  size={18}
                                  className="mr-3 text-slate-500"
                                />
                                <div>
                                  <p className="text-sm font-medium">Longitude</p>
                                  <p className="text-slate-900">
                                    {deal.longitude || "Not specified"}
                                  </p>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {deal.customFields?.length > 0 && (
                        <div className="mt-6 pt-6 border-t border-slate-200">
                          <h3 className="text-sm font-medium text-slate-700 uppercase tracking-wide mb-4">
                            Custom Fields
                          </h3>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {deal.customFields.map((f, idx) => (
                              <div
                                key={f._id || `${f.name}-${idx}`}
                                className="flex items-center text-slate-700"
                              >
                                <Tag size={18} className="mr-3 text-slate-500" />
                                <div>
                                  <p className="text-sm font-medium">{f.name}</p>
                                  <p className="text-slate-900">
                                    {f.value || "Not specified"}
                                  </p>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {deal.items?.length > 0 && (
                        <div className="mt-6 pt-6 border-t border-slate-200">
                          <div className="flex items-center justify-between mb-3">
                            <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wide flex items-center gap-2">
                              <Package size={16} className="text-blue-600" />
                              Products & Services ({deal.items.length})
                            </h3>
                            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-100">
                              Agreed Catalog Items
                            </span>
                          </div>

                          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                            <table className="w-full text-left text-xs">
                              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase">
                                <tr>
                                  <th className="py-2.5 px-3">Item / SKU</th>
                                  <th className="py-2.5 px-3">Type</th>
                                  <th className="py-2.5 px-3 text-center">Qty</th>
                                  <th className="py-2.5 px-3 text-right">Unit Price</th>
                                  <th className="py-2.5 px-3 text-center">Tax</th>
                                  <th className="py-2.5 px-3 text-right">Line Total</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {deal.items.map((it, idx) => (
                                  <tr key={idx} className="hover:bg-slate-50/50">
                                    <td className="py-2.5 px-3">
                                      <span className="font-semibold text-slate-800 block">
                                        {it.name || it.catalogItem?.name || "Item"}
                                      </span>
                                      <span className="text-[0.65rem] font-mono text-slate-400">
                                        {it.sku || it.catalogItem?.sku || "—"}
                                      </span>
                                    </td>
                                    <td className="py-2.5 px-3">
                                      <span className={`px-2 py-0.5 rounded-full text-[0.65rem] font-semibold ${
                                        it.type === "Service" ? "bg-purple-50 text-purple-700" : "bg-blue-50 text-blue-700"
                                      }`}>
                                        {it.type || "Product"}
                                      </span>
                                    </td>
                                    <td className="py-2.5 px-3 text-center font-bold text-slate-800">
                                      {it.quantity || 1}
                                    </td>
                                    <td className="py-2.5 px-3 text-right text-slate-600">
                                      {Number(it.unitPrice || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                    </td>
                                    <td className="py-2.5 px-3 text-center text-slate-600">
                                      {it.taxRate ? `${it.taxRate}%` : "0%"}
                                    </td>
                                    <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                                      {Number(it.lineTotal || (it.unitPrice * (it.quantity || 1))).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                      </>
                    ) : (
                      <div className="space-y-6">
                        {/* Section 1: Deal Information */}
                        <div className="space-y-4 p-5 border border-slate-200 rounded-xl bg-white shadow-sm">
                          <h3 className="text-base font-semibold text-blue-600 border-b border-slate-100 pb-2">
                            Deal Information
                          </h3>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                              <label className="block text-sm font-medium text-slate-700 mb-1">
                                Deal Name <span className="text-red-500">*</span>
                              </label>
                              <input
                                name="dealName"
                                value={editFormData.dealName}
                                onChange={handleEditChange}
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-400 outline-none transition"
                              />
                            </div>

                            <div>
                              <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-1">
                                <CurrencyLogo
                                  currency={editFormData.currency || resolveDealCurrency(deal)}
                                  size={15}
                                  className="text-slate-600 flex-shrink-0"
                                />
                                Value
                              </label>
                              <div className="flex gap-2">
                                <select
                                  name="currency"
                                  value={editFormData.currency}
                                  onChange={handleEditChange}
                                  className="border border-slate-300 rounded-lg px-2 py-2 text-sm bg-white w-28 focus:ring-2 focus:ring-blue-500 focus:border-blue-400 outline-none transition"
                                >
                                  {currencyOptions.map((c) => (
                                    <option key={c.code} value={c.code}>
                                      {c.label}
                                    </option>
                                  ))}
                                </select>
                                <input
                                  value={editFormData.dealValue}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    if (val === "" || /^[0-9]+$/.test(val)) {
                                      handleEditChange({
                                        target: {
                                          name: "dealValue",
                                          value: val,
                                        },
                                      });
                                    }
                                  }}
                                  placeholder="Enter deal value"
                                  className="flex-1 border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-400 outline-none transition min-w-0"
                                />
                              </div>
                            </div>

                            <div>
                              <label className="block text-sm font-medium text-slate-700 mb-1">
                                Stage
                              </label>
                              <select
                                name="stage"
                                value={editFormData.stage}
                                onChange={handleEditChange}
                                disabled={deal.stage === "Closed Won"}
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-400 outline-none transition disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                              >
                                {DEAL_STAGES.map((s) => (
                                  <option key={s} value={s}>
                                    {s}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="md:col-span-2">
                              <label className="block text-sm font-medium text-slate-700 mb-1">
                                Notes
                              </label>
                              <textarea
                                name="notes"
                                rows={3}
                                value={editFormData.notes}
                                onChange={handleEditChange}
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-400 outline-none transition resize-none"
                              />
                            </div>
                          </div>
                        </div>

                        {/* Section 2: Company & Contact Information */}
                        <div className="space-y-4 p-5 border border-slate-200 rounded-xl bg-white shadow-sm">
                          <h3 className="text-base font-semibold text-green-600 border-b border-slate-100 pb-2">
                            Company & Contact Information
                          </h3>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                              <label className="block text-sm font-medium text-slate-700 mb-1">
                                Company Name <span className="text-red-500">*</span>
                              </label>
                              <input
                                name="companyName"
                                value={editFormData.companyName}
                                onChange={handleEditChange}
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-400 outline-none transition"
                              />
                            </div>

                            <div>
                              <label className="block text-sm font-medium text-slate-700 mb-1">
                                Email
                              </label>
                              <input
                                type="email"
                                name="email"
                                value={editFormData.email}
                                onChange={handleEditChange}
                                placeholder="name@example.com"
                                className={`w-full border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-400 outline-none transition ${
                                  editErrors.email
                                    ? "border-red-500"
                                    : "border-slate-300"
                                }`}
                              />
                              {editErrors.email && (
                                <p className="text-red-500 text-xs mt-1">
                                  Invalid email format
                                </p>
                              )}
                            </div>

                            <div>
                              <label className="block text-sm font-medium text-slate-700 mb-1">
                                Alternate Email
                              </label>
                              <input
                                type="email"
                                name="alternativeEmail"
                                value={editFormData.alternativeEmail}
                                onChange={handleEditChange}
                                placeholder="alt@example.com"
                                className={`w-full border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-400 outline-none transition ${
                                  editErrors.alternativeEmail
                                    ? "border-red-500"
                                    : "border-slate-300"
                                }`}
                              />
                              {editErrors.alternativeEmail && (
                                <p className="text-red-500 text-xs mt-1">
                                  Invalid email format
                                </p>
                              )}
                            </div>

                            <div>
                              <label className="block text-sm font-medium text-slate-700 mb-1">
                                Phone Number
                              </label>
                              <div
                                className={`border rounded-lg ${
                                  editErrors.phoneNumber
                                    ? "border-red-500"
                                    : "border-slate-300"
                                }`}
                              >
                                <PhoneInput
                                  country={"in"}
                                  preferredCountries={["in"]}
                                  countryCodeEditable={false}
                                  value={editFormData.phoneNumber}
                                  onChange={(phone) =>
                                    handleEditChange({
                                      target: {
                                        name: "phoneNumber",
                                        value: phone,
                                      },
                                    })
                                  }
                                  specialLabel=""
                                  inputStyle={phoneInputStyle}
                                  buttonStyle={phoneButtonStyle}
                                />
                              </div>
                              {editErrors.phoneNumber && (
                                <p className="text-red-500 text-xs mt-1">
                                  Invalid phone number format
                                </p>
                              )}
                            </div>

                            <div>
                              <label className="block text-sm font-medium text-slate-700 mb-1">
                                Alternate Phone Number
                              </label>
                              <div
                                className={`border rounded-lg ${
                                  editErrors.alternativeNumber
                                    ? "border-red-500"
                                    : "border-slate-300"
                                }`}
                              >
                                <PhoneInput
                                  country={"in"}
                                  preferredCountries={["in"]}
                                  countryCodeEditable={false}
                                  value={editFormData.alternativeNumber}
                                  onChange={(phone) =>
                                    handleEditChange({
                                      target: {
                                        name: "alternativeNumber",
                                        value: phone,
                                      },
                                    })
                                  }
                                  specialLabel=""
                                  inputStyle={phoneInputStyle}
                                  buttonStyle={phoneButtonStyle}
                                />
                              </div>
                              {editErrors.alternativeNumber && (
                                <p className="text-red-500 text-xs mt-1">
                                  Invalid phone number format
                                </p>
                              )}
                            </div>

                            <div>
                              <label className="block text-sm font-medium text-slate-700 mb-1">
                                Client Type
                              </label>
                              <select
                                name="clientType"
                                value={editFormData.clientType}
                                onChange={handleEditChange}
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-400 outline-none transition"
                              >
                                <option value="">Select Client Type</option>
                                <option value="B2B">B2B</option>
                                <option value="B2C">B2C</option>
                              </select>
                            </div>

                            <div>
                              <label className="block text-sm font-medium text-slate-700 mb-1">
                                Industry
                              </label>
                              <select
                                name="industry"
                                value={editFormData.industry}
                                onChange={handleEditChange}
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-400 outline-none transition"
                              >
                                <option value="">Select Industry</option>
                                {[
                                  "IT",
                                  "Finance",
                                  "Healthcare",
                                  "Education",
                                  "Manufacturing",
                                  "Retail",
                                  "Other",
                                ].map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label className="block text-sm font-medium text-slate-700 mb-1">
                                Source
                              </label>
                              <select
                                name="source"
                                value={editFormData.source}
                                onChange={handleEditChange}
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-400 outline-none transition"
                              >
                                <option value="">Select Source</option>
                                {[
                                  "Website",
                                  "Referral",
                                  "Social Media",
                                  "Email",
                                  "Phone",
                                  "Other",
                                ].map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        </div>

                        {/* Section 3: Location */}
                        <div className="space-y-4 p-5 border border-slate-200 rounded-xl bg-white shadow-sm">
                          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-slate-100 pb-2">
                            <h3 className="text-base font-semibold text-teal-600 flex items-center gap-1.5">
                              <MapPin size={18} /> Location
                            </h3>
                            <button
                              type="button"
                              onClick={handleUseCurrentLocation}
                              disabled={isFetchingLocation}
                              className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg border border-teal-300 text-teal-700 hover:bg-teal-50 transition disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              <LocateFixed size={14} />
                              {isFetchingLocation ? "Fetching location..." : "Use Current Location"}
                            </button>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="md:col-span-2">
                              <label className="block text-sm font-medium text-slate-700 mb-1">
                                Address
                              </label>
                              <input
                                name="address"
                                value={editFormData.address}
                                onChange={handleEditChange}
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-400 outline-none transition"
                              />
                            </div>

                            <div>
                              <label className="block text-sm font-medium text-slate-700 mb-1">
                                City
                              </label>
                              <input
                                name="city"
                                value={editFormData.city}
                                onChange={handleEditChange}
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-400 outline-none transition"
                              />
                            </div>

                            <div>
                              <label className="block text-sm font-medium text-slate-700 mb-1">
                                State
                              </label>
                              <input
                                name="state"
                                value={editFormData.state}
                                onChange={handleEditChange}
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-400 outline-none transition"
                              />
                            </div>

                            <div>
                              <label className="block text-sm font-medium text-slate-700 mb-1">
                                Pincode
                              </label>
                              <input
                                name="pincode"
                                value={editFormData.pincode}
                                onChange={handleEditChange}
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-400 outline-none transition"
                              />
                            </div>

                            <div>
                              <label className="block text-sm font-medium text-slate-700 mb-1">
                                Country
                              </label>
                              <select
                                name="country"
                                value={editFormData.country}
                                onChange={handleEditChange}
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-400 outline-none transition"
                              >
                                <option value="">Select Country</option>
                                {countries.map((c) => (
                                  <option key={c} value={c}>
                                    {c}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label className="block text-sm font-medium text-slate-700 mb-1">
                                Latitude
                              </label>
                              <input
                                name="latitude"
                                value={editFormData.latitude || ""}
                                onChange={handleEditChange}
                                placeholder="Auto-filled via current location, or enter manually"
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-400 outline-none transition"
                              />
                            </div>

                            <div>
                              <label className="block text-sm font-medium text-slate-700 mb-1">
                                Longitude
                              </label>
                              <input
                                name="longitude"
                                value={editFormData.longitude || ""}
                                onChange={handleEditChange}
                                placeholder="Auto-filled via current location, or enter manually"
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-400 outline-none transition"
                              />
                            </div>
                          </div>
                        </div>

                        {/* Section 4: Management (Admin, or a team manager — their team only) */}
                        {(userRole === "Admin" || isTeamManager()) && (
                          <div className="space-y-4 p-5 border border-slate-200 rounded-xl bg-white shadow-sm">
                            <h3 className="text-base font-semibold text-amber-600 border-b border-slate-100 pb-2">
                              Management
                            </h3>
                            <div>
                              <label className="block text-sm font-medium text-slate-700 mb-1">
                                Assign To
                              </label>
                              {/* A manager the Admin attached to just this deal (the sales
                                  person isn't in their team) can't reassign it. */}
                              {isTeamManager() && editFormData.assignTo &&
                              !salesUsers.some((u) => String(u._id) === String(editFormData.assignTo)) ? (
                                <p className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-slate-50 text-slate-600">
                                  {deal.assignedTo
                                    ? `${deal.assignedTo.firstName || ""} ${deal.assignedTo.lastName || ""}`.trim()
                                    : "—"}
                                  <span className="text-xs text-slate-400"> · only the Admin can reassign this deal</span>
                                </p>
                              ) : (
                                <select
                                  name="assignTo"
                                  value={editFormData.assignTo}
                                  onChange={handleEditChange}
                                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-400 outline-none transition"
                                >
                                  <option value="">Select User</option>
                                  {salesUsers.map((u) => (
                                    <option key={u._id} value={u._id}>
                                      {u.firstName} {u.lastName}
                                    </option>
                                  ))}
                                </select>
                              )}
                            </div>
                            {userRole === "Admin" && (
                              <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">
                                  Manager (optional)
                                </label>
                                <select
                                  name="manager"
                                  value={editFormData.manager || ""}
                                  onChange={handleEditChange}
                                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-400 outline-none transition"
                                >
                                  <option value="">No manager</option>
                                  {teamManagers.map((m) => (
                                    <option key={m._id} value={m._id}>{managerOptionLabel(m)}</option>
                                  ))}
                                </select>
                                <ManagerReplaceWarning current={deal.manager} selectedId={editFormData.manager} kind="deal" />
                                <p className="text-xs text-slate-500 mt-1">
                                  This manager can see and work on this deal only — not the sales person&apos;s other deals.
                                </p>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Section 5: Custom Fields */}
                        <div className="space-y-4 p-5 border border-slate-200 rounded-xl bg-white shadow-sm">
                          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                            <h3 className="text-base font-semibold text-purple-600">
                              Custom Fields
                            </h3>
                            <button
                              type="button"
                              onClick={toggleCfDraft}
                              className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg border border-dashed border-purple-400 text-purple-600 hover:bg-purple-50 transition"
                            >
                              <Plus size={14} /> Add Field
                            </button>
                          </div>

                          {(editFormData.customFields || []).length > 0 && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              {editFormData.customFields.map((f) => (
                                <div key={f.id}>
                                  <label className="flex items-center gap-2 text-sm font-medium text-slate-700 mb-1">
                                    {f.name}
                                    <span className="text-[0.625rem] font-bold uppercase tracking-wide bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded">
                                      Custom
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => removeEditCustomField(f.id)}
                                      className="ml-auto text-slate-400 hover:text-red-500"
                                    >
                                      <X size={14} />
                                    </button>
                                  </label>

                                  {f.type === "textarea" ? (
                                    <textarea
                                      rows={2}
                                      value={f.value || ""}
                                      onChange={(e) =>
                                        updateEditCustomFieldValue(f.id, e.target.value)
                                      }
                                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-400 outline-none transition resize-none"
                                    />
                                  ) : f.type === "dropdown" ? (
                                    <select
                                      value={f.value || ""}
                                      onChange={(e) =>
                                        updateEditCustomFieldValue(f.id, e.target.value)
                                      }
                                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-400 outline-none transition"
                                    >
                                      <option value="">Select an option</option>
                                      {(f.options || []).map((opt) => (
                                        <option key={opt} value={opt}>
                                          {opt}
                                        </option>
                                      ))}
                                    </select>
                                  ) : (
                                    <input
                                      type={
                                        f.type === "number"
                                          ? "number"
                                          : f.type === "date"
                                          ? "date"
                                          : "text"
                                      }
                                      value={f.value || ""}
                                      onChange={(e) =>
                                        updateEditCustomFieldValue(f.id, e.target.value)
                                      }
                                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-400 outline-none transition"
                                    />
                                  )}
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Custom fields inline draft editor */}
                          {cfDraftOpen && (
                            <div className="mt-4 p-4 rounded-xl border border-dashed border-purple-300 bg-purple-50/40 space-y-3">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold text-purple-700 uppercase tracking-wide">
                                  Add Custom Fields
                                </span>
                              </div>

                              {cfDraftRows.map((row) => (
                                <div
                                  key={row.id}
                                  className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end"
                                >
                                  <div>
                                    <label className="block text-xs text-slate-500 mb-1">Field name</label>
                                    <input
                                      type="text"
                                      value={row.name}
                                      placeholder="e.g. PO Number"
                                      onChange={(e) => updateCfDraftRow(row.id, "name", e.target.value)}
                                      className="w-full border border-slate-300 rounded-md px-2.5 py-2 text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-400 outline-none"
                                    />
                                  </div>

                                  <div>
                                    <label className="block text-xs text-slate-500 mb-1">Field type</label>
                                    <select
                                      value={row.type}
                                      onChange={(e) => updateCfDraftRow(row.id, "type", e.target.value)}
                                      className="w-full border border-slate-300 rounded-md px-2.5 py-2 text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-400 outline-none"
                                    >
                                      <option value="text">Text</option>
                                      <option value="number">Number</option>
                                      <option value="date">Date</option>
                                      <option value="textarea">Textarea</option>
                                      <option value="dropdown">Dropdown</option>
                                    </select>
                                  </div>

                                  {row.type === "dropdown" ? (
                                    <div>
                                      <label className="block text-xs text-slate-500 mb-1">
                                        Options (comma sep.)
                                      </label>
                                      <input
                                        type="text"
                                        value={row.options}
                                        placeholder="e.g. Yes, No"
                                        onChange={(e) => updateCfDraftRow(row.id, "options", e.target.value)}
                                        className="w-full border border-slate-300 rounded-md px-2.5 py-2 text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-400 outline-none"
                                      />
                                    </div>
                                  ) : (
                                    <div />
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => removeCfDraftRow(row.id)}
                                    className="h-[38px] w-[38px] flex items-center justify-center rounded-md border border-slate-300 text-slate-400 hover:text-red-500 hover:border-red-300"
                                  >
                                    <X size={14} />
                                  </button>
                                </div>
                              ))}

                              <div className="flex items-center gap-3 pt-1">
                                <button
                                  type="button"
                                  onClick={addCfDraftRow}
                                  className="text-xs font-semibold text-purple-600 hover:underline"
                                >
                                  + Add another field
                                </button>
                                <div className="flex-1" />
                                <button
                                  type="button"
                                  onClick={cancelCfDraft}
                                  className="text-xs font-semibold px-3 py-1.5 rounded-md border border-slate-300 text-slate-600 hover:bg-slate-100"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={saveCfDraft}
                                  className="text-xs font-semibold px-3 py-1.5 rounded-md bg-purple-600 text-white hover:bg-purple-700"
                                >
                                  Save Fields
                                </button>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-slate-100">
                          <button
                            type="button"
                            onClick={cancelEditDetails}
                            disabled={isSavingDetails}
                            className="px-4 py-2 text-sm font-medium text-slate-600 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-50"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={saveDetails}
                            disabled={isSavingDetails}
                            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 flex items-center gap-2"
                          >
                            {isSavingDetails ? (
                              <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-white" />
                            ) : (
                              <Save size={16} />
                            )}
                            Save Changes
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}

            {/* Tasks & Targets Tab */}
            {activeTab === "tasks_targets" && canSeeTab.tasks_targets && (
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden p-6 animate-fade-in">
                <LinkedTasksTargetsTab itemType="deal" itemId={dealId} />
              </div>
            )}

            {/* Attachments Card */}
            {activeTab === "attachments" && (
              <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-slate-200">
                <div className="p-6 border-b border-slate-100 flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-slate-900">
                      Attachments
                    </h2>
                    <p className="text-base text-slate-600 mt-1">
                      Files and documents related to this deal
                    </p>
                  </div>
                  <label
                    className={`inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors flex-shrink-0 cursor-pointer ${isUploadingAttachment ? "opacity-50 pointer-events-none" : ""}`}
                  >
                    <Plus size={15} />
                    {isUploadingAttachment ? "Uploading…" : "Upload"}
                    <input
                      type="file"
                      multiple
                      className="hidden"
                      disabled={isUploadingAttachment}
                      onChange={(e) => {
                        handleUploadAttachments(e.target.files);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>
                <div className="p-6">
                  {deal.attachments && deal.attachments.filter(a => !a.isDeleted && !a.deletedAt).length > 0 ? (
                    <ul className="space-y-3">
                      {deal.attachments.map((file, idx) => {
                        if (file.isDeleted || file.deletedAt) return null;
                        const fileName =
                          file.name ||
                          file.path?.split("/").pop() ||
                          `File ${idx + 1}`;
                        const filePath = file.path || "";
                        const mimeType = file.type || "";
                        const cat = getFileCategory(fileName, mimeType);
                        const style = FILE_STYLES[cat];
                        const showPreviewBtn = canPreview(fileName, mimeType);
                        const isLoadingThis = previewLoading === idx;

                        return (
                          <li
                            key={idx}
                            className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-200 hover:bg-slate-100 transition-colors"
                          >
                            {/* File info */}
                            <div className="flex items-center min-w-0 flex-1">
                              <div
                                className={`p-3 rounded-lg mr-4 flex-shrink-0 ${style.bg}`}
                              >
                                <FileText size={20} className={style.icon} />
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-slate-900 truncate">
                                  {fileName}
                                </p>
                                <p className="text-xs text-slate-500 mt-0.5">
                                  {cat.toUpperCase()}
                                  {file.size > 0 && (
                                    <span> • {formatFileSize(file.size)}</span>
                                  )}
                                  {file.source && (
                                    <span
                                      className={`ml-1 px-1.5 py-0.5 rounded text-xs font-medium ${
                                        file.source === "lead"
                                          ? "bg-purple-100 text-purple-700"
                                          : "bg-blue-100 text-blue-700"
                                      }`}
                                    >
                                      {file.source}
                                    </span>
                                  )}
                                  {file.uploadedAt && (
                                    <span>
                                      {" "}
                                      •{" "}
                                      {new Date(
                                        file.uploadedAt,
                                      ).toLocaleDateString()}
                                    </span>
                                  )}
                                </p>
                              </div>
                            </div>

                            {/* Action buttons */}
                            <div className="flex items-center gap-1 ml-3 flex-shrink-0">
                              {/* Preview button — only for image/pdf/text */}
                              {showPreviewBtn && (
                                <button
                                  onClick={() => openPreview(file, idx)}
                                  disabled={isLoadingThis}
                                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors disabled:opacity-60"
                                  title="Preview file"
                                >
                                  {isLoadingThis ? (
                                    <span className="inline-block w-4 h-4 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
                                  ) : (
                                    <Eye size={15} />
                                  )}
                                  <span className="hidden sm:inline">
                                    {isLoadingThis ? "Loading…" : "Preview"}
                                  </span>
                                </button>
                              )}

                              {/* Download button — always shown */}
                              <button
                                onClick={() => downloadFile(filePath, fileName)}
                                className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                title="Download file"
                              >
                                <Download size={15} />
                                <span className="hidden sm:inline">
                                  Download
                                </span>
                              </button>
                              {/* Team managers never delete files (Admin / owner only). */}
                              {!isTeamManager() && (
                              <button
                                onClick={() => handleDeleteAttachment(idx)}
                                disabled={deletingAttachmentIdx === idx}
                                className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                                title="Delete file"
                              >
                                {deletingAttachmentIdx === idx ? (
                                  <span className="inline-block w-4 h-4 border-2 border-red-400 border-t-transparent rounded-full animate-spin" />
                                ) : (
                                  <Trash2 size={15} />
                                )}
                                <span className="hidden sm:inline">
                                  Delete
                                </span>
                              </button>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <div className="text-center py-12">
                      <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Paperclip size={24} className="text-slate-400" />
                      </div>
                      <p className="text-slate-500 font-medium">
                        No attachments found
                      </p>
                      <p className="text-slate-400 text-sm mt-1">
                        Files uploaded with this deal will appear here
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Images */}
            {activeTab === "images" && (
              <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-slate-200">
                <div className="p-6 border-b border-slate-100 flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-slate-900">Images</h2>
                    <p className="text-base text-slate-600 mt-1">
                      Photos related to this deal
                    </p>
                  </div>
                  <label
                    className={`inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors flex-shrink-0 cursor-pointer ${isUploadingImage ? "opacity-50 pointer-events-none" : ""}`}
                  >
                    <Plus size={15} />
                    {isUploadingImage ? "Uploading…" : "Upload"}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      disabled={isUploadingImage}
                      onChange={(e) => {
                        handleUploadImages(e.target.files);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>
                <div className="p-6">
                  {deal.images && deal.images.filter(img => !img.isDeleted && !img.deletedAt).length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                      {deal.images.map((image, idx) => {
                        if (image.isDeleted || image.deletedAt) return null;
                        const fileName =
                          image.name || image.path?.split("/").pop() || `Image ${idx + 1}`;
                        const isLoadingThis = previewLoading === `image-${idx}`;
                        return (
                          <div
                            key={idx}
                            className="group relative rounded-xl border border-slate-200 overflow-hidden bg-slate-50 cursor-pointer hover:border-blue-300 transition-colors"
                            onClick={() => openPreview(image, `image-${idx}`)}
                          >
                            <img
                              src={buildImageUrl(image.path)}
                              alt={fileName}
                              className="w-full h-32 object-cover"
                            />
                            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center">
                              {isLoadingThis ? (
                                <span className="inline-block w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                              ) : (
                                <Eye size={20} className="text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                              )}
                            </div>
                            <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/60 to-transparent p-2">
                              <p className="text-xs text-white truncate">{fileName}</p>
                            </div>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                downloadFile(image.path, fileName);
                              }}
                              className="absolute top-1.5 right-1.5 p-1.5 rounded-lg bg-white/90 text-slate-600 opacity-0 group-hover:opacity-100 hover:text-blue-600 transition-opacity"
                            >
                              <Download size={14} />
                            </button>
                            {!isTeamManager() && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteImage(idx);
                              }}
                              disabled={deletingImageIdx === idx}
                              className="absolute top-1.5 right-9 p-1.5 rounded-lg bg-white/90 text-slate-600 opacity-0 group-hover:opacity-100 hover:text-red-600 transition-opacity disabled:opacity-50"
                            >
                              {deletingImageIdx === idx ? (
                                <span className="inline-block w-3.5 h-3.5 border-2 border-red-400 border-t-transparent rounded-full animate-spin" />
                              ) : (
                                <Trash2 size={14} />
                              )}
                            </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="text-center py-12">
                      <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <FileImage size={24} className="text-slate-400" />
                      </div>
                      <p className="text-slate-500 font-medium">
                        No images found
                      </p>
                      <p className="text-slate-400 text-sm mt-1">
                        Photos uploaded with this deal will appear here
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Activity Card — unified live feed from the backend */}
            {activeTab === "activity" && (
              <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-slate-200">
                <div className="p-6 border-b border-slate-100">
                  <h2 className="text-slate-900">
                    Activity Timeline
                  </h2>
                  <p className="text-base text-slate-600 mt-1">
                    Everything that happened on this deal, in one place
                  </p>
                </div>
                <div className="p-6 max-h-[405px] overflow-y-auto">
                  {isActivityLoading ? (
                    <p className="text-sm text-slate-500">Loading activity…</p>
                  ) : activityFeed.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      No activity recorded yet.
                    </p>
                  ) : (
                    <div className="relative">
                      {/* Connecting line — runs behind every icon, center to
                          center, so consecutive events read as one continuous
                          timeline instead of disconnected blocks. */}
                      {activityFeed.length > 1 && (
                        <div className="absolute left-5 top-5 bottom-5 w-0.5 bg-slate-200" />
                      )}
                      {activityFeed.map((event, idx) => {
                        const meta = activityMetaOf(event);
                        const Icon = meta.icon;
                        return (
                          <div
                            key={`${event.type}-${event.timestamp}-${idx}`}
                            className={`flex items-start ${idx !== activityFeed.length - 1 ? "mb-8" : ""}`}
                          >
                            <div className="flex-shrink-0">
                              <div
                                className={`relative z-10 w-10 h-10 ${meta.bg} rounded-full flex items-center justify-center`}
                              >
                                <Icon size={16} className={meta.iconColor} />
                              </div>
                            </div>
                            <div className="ml-4">
                              <h3 className={`text-slate-700${activityTextClass(event)}`}>
                                {activityText(event)}
                                <DeletedInvoiceTag event={event} />
                              </h3>
                              <p className="text-base text-slate-600 mt-1">
                                {event.performedBy?.name
                                  ? `${personLabel(event.performedBy)} — `
                                  : ""}
                                {event.timestamp
                                  ? new Date(event.timestamp).toLocaleString(
                                      "en-US",
                                      {
                                        month: "long",
                                        day: "numeric",
                                        year: "numeric",
                                        hour: "2-digit",
                                        minute: "2-digit",
                                      },
                                    )
                                  : ""}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Follow-up History Tab */}
            {activeTab === "followup" && (
              <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-slate-200">
                <div className="p-6 border-b border-slate-100">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-slate-900">
                        Follow-up History
                      </h2>
                      <p className="text-base text-slate-600 mt-1">
                        Track all follow-ups for this deal (Most recent first)
                      </p>
                    </div>
                    {!deal.followUpDate && (
                      <button
                        onClick={() => setIsFollowUpModalOpen(true)}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-purple-600 text-white text-sm font-medium rounded-lg hover:bg-purple-700 transition-colors shadow-sm"
                      >
                        <Plus size={16} />
                        Schedule First Follow-up
                      </button>
                    )}
                  </div>
                </div>

                <div className="p-6">
                  {/* Current Follow-up */}
                  {deal.followUpDate ? (
                    <div className="mb-8">
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="text-slate-700 flex items-center gap-2">
                          <Clock size={16} className="text-purple-600" />
                          Upcoming Follow-up
                        </h3>
                        <div className="flex items-center gap-4">
                          <button
                            onClick={() => {
                              setEditTimeData({
                                newTime: new Date(deal.followUpDate),
                                editReason: ""
                              });
                              setIsEditTimeModalOpen(true);
                            }}
                            className="text-sm text-blue-600 hover:text-blue-800 font-medium flex items-center gap-1"
                          >
                            <Clock size={14} />
                            Edit Time
                          </button>
                          <button
                            onClick={() => {
                              setFollowUpData({
                                followUpDate: new Date(deal.followUpDate),
                                followUpComment: deal.followUpComment || "",
                              });
                              setIsFollowUpModalOpen(true);
                            }}
                            className="text-sm text-purple-600 hover:text-purple-800 font-medium flex items-center gap-1"
                          >
                            <Edit size={14} />
                            Reschedule
                          </button>
                        </div>
                      </div>
                      <div className="bg-purple-50 border border-purple-200 rounded-xl p-5">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <p className="text-sm font-medium text-slate-700">
                              Date & Time
                            </p>
                            <div className="mt-1 flex items-center gap-2">
                              <Calendar size={18} className="text-purple-500" />
                              <span className="text-lg font-semibold text-slate-900">
                                {new Date(deal.followUpDate).toLocaleDateString(
                                  "en-US",
                                  {
                                    weekday: "long",
                                    month: "long",
                                    day: "numeric",
                                    year: "numeric",
                                  },
                                )}
                              </span>
                            </div>
                            <div className="mt-1 flex items-center gap-2">
                              <Clock size={18} className="text-purple-500" />
                              <span className="text-lg font-semibold text-slate-900">
                                {new Date(deal.followUpDate).toLocaleTimeString(
                                  "en-US",
                                  {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                    hour12: true,
                                  },
                                )}
                              </span>
                            </div>
                          </div>
                          <div>
                            <p className="text-sm font-medium text-slate-700">
                              Status
                            </p>
                            <div className="mt-2">
                              <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-purple-100 text-purple-800">
                                <Clock size={14} className="mr-1" />
                                Scheduled
                              </span>
                            </div>
                          </div>
                        </div>

                        {deal.followUpComment && (
                          <div className="mt-4 pt-4 border-t border-purple-200">
                            <p className="text-sm font-medium text-slate-700 mb-2">
                              Notes
                            </p>
                            <div className="bg-white rounded-lg p-4 border border-purple-100">
                              <p className="text-slate-700">
                                {deal.followUpComment}
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="mb-8 p-6 bg-slate-50 border border-slate-200 rounded-xl text-center">
                      <p className="text-slate-600 font-medium mb-4">
                        At present there is no follow-up
                      </p>
                      <button
                        onClick={() => setIsFollowUpModalOpen(true)}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-purple-600 text-white text-sm font-medium rounded-lg hover:bg-purple-700 transition shadow-sm"
                      >
                        <Plus size={16} />
                        Schedule Follow-up
                      </button>
                    </div>
                  )}

                  {/* Past Follow-ups - Sorted Most Recent First */}
                  {deal.followUpHistory &&
                    (() => {
                      const filteredHistory = deal.followUpHistory.filter(
                        (h) => h.action !== "Scheduled",
                      );
                      if (filteredHistory.length === 0) return null;

                      return (
                        <div className="mt-8">
                          <h3 className="text-slate-700 mb-4 flex items-center gap-2">
                            <Archive size={16} className="text-slate-600" />
                            Past Follow-ups ({filteredHistory.length})
                          </h3>

                          <div className="space-y-4">
                            {/* Sort the history array by date in descending order (most recent first) */}
                            {(() => {
                              const sortedHistory = [...filteredHistory].sort(
                                (a, b) => {
                                  const dateA = a.date
                                    ? new Date(a.date).getTime()
                                    : 0;
                                  const dateB = b.date
                                    ? new Date(b.date).getTime()
                                    : 0;
                                  return dateB - dateA;
                                },
                              );

                              const totalPages = Math.ceil(
                                sortedHistory.length / ITEMS_PER_PAGE,
                              );
                              const startIndex =
                                (followUpPage - 1) * ITEMS_PER_PAGE;
                              const currentItems = sortedHistory.slice(
                                startIndex,
                                startIndex + ITEMS_PER_PAGE,
                              );

                              return (
                                <>
                                  {currentItems.map((followUp, index) => {
                                    const actionDate = followUp.date
                                      ? new Date(followUp.date)
                                      : null;
                                    const scheduledDate = followUp.followUpDate
                                      ? new Date(followUp.followUpDate)
                                      : null;

                                    const outcome =
                                      followUp.outcome ||
                                      (followUp.action === "Scheduled"
                                        ? "Scheduled"
                                        : followUp.action) ||
                                      "Completed";

                                    return (
                                      <div
                                        key={index}
                                        className="border border-slate-200 rounded-xl p-5 hover:bg-slate-50 transition"
                                      >
                                        <div className="flex justify-between items-start">
                                          <div>
                                            <div className="flex items-center gap-3">
                                              <div
                                                className={`w-10 h-10 rounded-full flex items-center justify-center ${
                                                  outcome === "Successful" ||
                                                  outcome === "Completed"
                                                    ? "bg-green-100"
                                                    : outcome === "Rescheduled"
                                                      ? "bg-yellow-100"
                                                      : outcome === "Cancelled"
                                                        ? "bg-red-100"
                                                        : outcome ===
                                                              "Created" ||
                                                            outcome ===
                                                              "Updated"
                                                          ? "bg-blue-100"
                                                          : "bg-gray-100"
                                                }`}
                                              >
                                                {outcome === "Successful" ||
                                                outcome === "Completed" ? (
                                                  <CheckCircle
                                                    size={20}
                                                    className="text-green-600"
                                                  />
                                                ) : outcome ===
                                                  "Rescheduled" ? (
                                                  <RefreshCw
                                                    size={20}
                                                    className="text-yellow-600"
                                                  />
                                                ) : outcome === "Cancelled" ? (
                                                  <XCircle
                                                    size={20}
                                                    className="text-red-600"
                                                  />
                                                ) : outcome === "Created" ? (
                                                  <Plus
                                                    size={20}
                                                    className="text-blue-600"
                                                  />
                                                ) : outcome === "Updated" ? (
                                                  <Edit
                                                    size={20}
                                                    className="text-blue-600"
                                                  />
                                                ) : (
                                                  <CheckCircle
                                                    size={20}
                                                    className="text-gray-600"
                                                  />
                                                )}
                                              </div>
                                              <div>
                                                <h3 className="text-slate-700">
                                                  Follow-up {outcome}
                                                </h3>
                                                <div className="flex items-center gap-4 mt-1">
                                                  {actionDate ? (
                                                    <>
                                                      <div className="flex items-center gap-1 text-sm text-slate-600">
                                                        <span className="font-medium text-slate-700 mr-1">
                                                          Logged:
                                                        </span>
                                                        <Calendar size={14} />
                                                        <span>
                                                          {actionDate.toLocaleDateString(
                                                            "en-US",
                                                            {
                                                              month: "short",
                                                              day: "numeric",
                                                              year: "numeric",
                                                            },
                                                          )}
                                                        </span>
                                                      </div>
                                                      <div className="flex items-center gap-1 text-sm text-slate-600">
                                                        <Clock size={14} />
                                                        <span>
                                                          {actionDate.toLocaleTimeString(
                                                            "en-US",
                                                            {
                                                              hour: "2-digit",
                                                              minute: "2-digit",
                                                              hour12: true,
                                                            },
                                                          )}
                                                        </span>
                                                      </div>
                                                    </>
                                                  ) : (
                                                    <span className="text-sm text-slate-500">
                                                      Date not available
                                                    </span>
                                                  )}
                                                </div>

                                                {/* Show when it was scheduled for (if different from action date) */}
                                                {scheduledDate &&
                                                  actionDate &&
                                                  Math.abs(
                                                    scheduledDate.getTime() -
                                                      actionDate.getTime(),
                                                  ) > 1000 && (
                                                    <div className="flex items-center gap-1 text-xs text-slate-500 mt-1">
                                                      <span>
                                                        Scheduled for:{" "}
                                                      </span>
                                                      <span className="font-medium">
                                                        {scheduledDate.toLocaleDateString(
                                                          "en-US",
                                                          {
                                                            month: "short",
                                                            day: "numeric",
                                                          },
                                                        )}
                                                      </span>
                                                      <span className="mx-1">
                                                        at
                                                      </span>
                                                      <span className="font-medium">
                                                        {scheduledDate.toLocaleTimeString(
                                                          "en-US",
                                                          {
                                                            hour: "2-digit",
                                                            minute: "2-digit",
                                                          },
                                                        )}
                                                      </span>
                                                    </div>
                                                  )}
                                              </div>
                                            </div>

                                            <div className="mt-4">
                                              <p className="text-sm font-medium text-slate-700 mb-2">
                                                Agenda / Plan
                                              </p>
                                              <div className="bg-slate-50 rounded-lg p-4 border border-slate-100">
                                                <p className="text-slate-700">
                                                  {followUp.followUpComment || (
                                                    <span className="text-slate-400 italic">
                                                      No agenda provided
                                                    </span>
                                                  )}
                                                </p>
                                              </div>
                                            </div>

                                            {followUp.action !==
                                              "Scheduled" && (
                                              <div className="mt-4">
                                                <p className="text-sm font-medium text-slate-700 mb-2">
                                                  {followUp.action === "Updated" ? "Time Reschedule Reason" : "Meeting Summary"}
                                                </p>
                                                <div className="bg-purple-50 rounded-lg p-4 border border-purple-100">
                                                  <p className="text-slate-700">
                                                    {followUp.notes || (
                                                      <span className="text-slate-400 italic">
                                                        {followUp.action === "Updated" ? "No reason provided" : "No summary provided"}
                                                      </span>
                                                    )}
                                                  </p>
                                                </div>
                                              </div>
                                            )}

                                            {followUp.changedBy &&
                                              (followUp.changedBy.firstName ||
                                                followUp.changedBy
                                                  .lastName) && (
                                                <div className="mt-4">
                                                  <p className="text-sm font-medium text-slate-700">
                                                    Updated by
                                                  </p>
                                                  <div className="flex items-center gap-2 mt-1">
                                                    <div className="w-8 h-8 bg-slate-200 rounded-full flex items-center justify-center">
                                                      <User
                                                        size={14}
                                                        className="text-slate-600"
                                                      />
                                                    </div>
                                                    <span className="text-sm text-slate-700">
                                                      {followUp.changedBy
                                                        .firstName ||
                                                        "User"}{" "}
                                                      {followUp.changedBy
                                                        .lastName || ""}
                                                    </span>
                                                  </div>
                                                </div>
                                              )}
                                          </div>

                                          <div className="text-right">
                                            <span
                                              className={`text-xs px-3 py-1 rounded-full font-medium ${
                                                outcome === "Successful" ||
                                                outcome === "Completed"
                                                  ? "bg-green-100 text-green-800"
                                                  : outcome === "Rescheduled"
                                                    ? "bg-yellow-100 text-yellow-800"
                                                    : outcome === "Cancelled"
                                                      ? "bg-red-100 text-red-800"
                                                      : outcome === "Created" ||
                                                          outcome === "Updated"
                                                        ? "bg-blue-100 text-blue-800"
                                                        : "bg-gray-100 text-gray-800"
                                              }`}
                                            >
                                              {outcome}
                                            </span>
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  })}

                                  {totalPages > 1 && (
                                    <div className="flex items-center justify-between border-t border-slate-200 bg-white pt-6 mt-6">
                                      <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
                                        <div>
                                          <p className="text-sm text-slate-700">
                                            Showing{" "}
                                            <span className="font-medium">
                                              {startIndex + 1}
                                            </span>{" "}
                                            to{" "}
                                            <span className="font-medium">
                                              {Math.min(
                                                startIndex + ITEMS_PER_PAGE,
                                                sortedHistory.length,
                                              )}
                                            </span>{" "}
                                            of{" "}
                                            <span className="font-medium">
                                              {sortedHistory.length}
                                            </span>{" "}
                                            results
                                          </p>
                                        </div>
                                        <div>
                                          <nav
                                            className="isolate inline-flex -space-x-px rounded-md shadow-sm"
                                            aria-label="Pagination"
                                          >
                                            <button
                                              onClick={() =>
                                                setFollowUpPage((p) =>
                                                  Math.max(1, p - 1),
                                                )
                                              }
                                              disabled={followUpPage === 1}
                                              className="relative inline-flex items-center rounded-l-md px-2 py-2 text-slate-400 ring-1 ring-inset ring-slate-300 hover:bg-slate-50 focus:z-20 focus:outline-offset-0 disabled:opacity-50 transition-colors"
                                            >
                                              <span className="sr-only">
                                                Previous
                                              </span>
                                              <ChevronLeft size={16} />
                                            </button>

                                            {Array.from({
                                              length: totalPages,
                                            }).map((_, i) => (
                                              <button
                                                key={i}
                                                onClick={() =>
                                                  setFollowUpPage(i + 1)
                                                }
                                                className={`relative inline-flex items-center px-4 py-2 text-sm font-semibold focus:z-20 focus:outline-offset-0 transition-colors ${
                                                  followUpPage === i + 1
                                                    ? "z-10 bg-purple-600 text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-600"
                                                    : "text-slate-900 ring-1 ring-inset ring-slate-300 hover:bg-slate-50"
                                                }`}
                                              >
                                                {i + 1}
                                              </button>
                                            ))}

                                            <button
                                              onClick={() =>
                                                setFollowUpPage((p) =>
                                                  Math.min(totalPages, p + 1),
                                                )
                                              }
                                              disabled={
                                                followUpPage === totalPages
                                              }
                                              className="relative inline-flex items-center rounded-r-md px-2 py-2 text-slate-400 ring-1 ring-inset ring-slate-300 hover:bg-slate-50 focus:z-20 focus:outline-offset-0 disabled:opacity-50 transition-colors"
                                            >
                                              <span className="sr-only">
                                                Next
                                              </span>
                                              <ChevronRight size={16} />
                                            </button>
                                          </nav>
                                        </div>
                                      </div>

                                      {/* Mobile Pagination */}
                                      <div className="flex flex-1 justify-between sm:hidden">
                                        <button
                                          onClick={() =>
                                            setFollowUpPage((p) =>
                                              Math.max(1, p - 1),
                                            )
                                          }
                                          disabled={followUpPage === 1}
                                          className="relative inline-flex items-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                                        >
                                          Previous
                                        </button>
                                        <button
                                          onClick={() =>
                                            setFollowUpPage((p) =>
                                              Math.min(totalPages, p + 1),
                                            )
                                          }
                                          disabled={followUpPage === totalPages}
                                          className="relative ml-3 inline-flex items-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                                        >
                                          Next
                                        </button>
                                      </div>
                                    </div>
                                  )}
                                </>
                              );
                            })()}
                          </div>
                        </div>
                      );
                    })()}
                </div>
              </div>
            )}

            {/* Notes Tab */}
            {activeTab === "notes" && (
              <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-slate-200">
                <div className="p-6 border-b border-slate-100">
                  <h2 className="text-slate-900">
                    Notes
                  </h2>
                  <p className="text-base text-slate-600 mt-1">Newest first</p>
                </div>
                <div className="p-6 border-b border-slate-100">
                  <textarea
                    value={newNoteText}
                    onChange={(e) => setNewNoteText(e.target.value)}
                    placeholder="Write a note…"
                    rows={3}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <div className="flex justify-end mt-2">
                    <button
                      onClick={handleAddNote}
                      disabled={isAddingNote || !newNoteText.trim()}
                      className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors disabled:opacity-50"
                    >
                      {isAddingNote ? "Adding…" : "Add Note"}
                    </button>
                  </div>
                </div>
                <div className="p-6 space-y-4">
                  {isNotesLoading ? (
                    <p className="text-sm text-slate-500">Loading notes…</p>
                  ) : notes.length === 0 ? (
                    <p className="text-sm text-slate-500">No notes yet.</p>
                  ) : (
                    notes.map((n) => (
                      <div
                        key={n._id}
                        className={`p-4 rounded-lg border ${n.seed ? "bg-slate-50 border-slate-200" : "bg-white border-slate-200"}`}
                      >
                        <p className="text-sm text-slate-800 whitespace-pre-wrap break-words">
                          {n.text}
                        </p>
                        <p className="text-xs text-slate-500 mt-2">
                          {n.seed ? "Original note — " : ""}
                          {n.createdBy?.name || "Unknown"}
                          {n.createdAt &&
                            ` — ${new Date(n.createdAt).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" })}`}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* Proposal Tab */}
            {activeTab === "proposal" && canSeeTab.proposal && (
              <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-slate-200">
                <div className="p-6 border-b border-slate-100 flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-slate-900">
                      Proposals
                    </h2>
                    <p className="text-base text-slate-600 mt-1">
                      Sent to this deal's contact
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      navigate(`/${tenantSlug}/proposal/sendproposal`, {
                        state: {
                          presetDealId: deal._id,
                          returnToDealId: deal._id,
                        },
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors flex-shrink-0"
                  >
                    <Plus size={15} />
                    New Proposal
                  </button>
                </div>
                <div className="p-6 space-y-3">
                  {isProposalsLoading ? (
                    <p className="text-sm text-slate-500">Loading proposals…</p>
                  ) : dealProposals.length === 0 ? (
                    <p className="text-sm text-slate-500">No proposals yet.</p>
                  ) : (
                    dealProposals.map((p) => {
                      // Drafts have nothing to view yet — open them in the same
                      // edit-and-send flow the Drafts page itself uses
                      // (proposal + isEditing prefill), so "Send" here behaves
                      // identically to sending from Drafts, just returning to
                      // this Deal page afterward instead of the Proposal list.
                      const goToProposal = () => {
                        if (p.status === "draft") {
                          navigate(`/${tenantSlug}/proposal/sendproposal`, {
                            state: {
                              proposal: p,
                              isEditing: true,
                              returnToDealId: deal._id,
                            },
                          });
                        } else {
                          navigate(`/${tenantSlug}/proposal/view/${p._id}`);
                        }
                      };
                      return (
                        <div
                          key={p._id}
                          onClick={goToProposal}
                          className="p-4 rounded-lg border border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 cursor-pointer transition-colors flex items-center justify-between gap-4"
                        >
                          <div>
                            <p className="text-sm font-medium text-slate-900">
                              {p.title}
                            </p>
                            <p className="text-xs text-slate-500 mt-1">
                              {p.createdAt &&
                                new Date(p.createdAt).toLocaleDateString(
                                  "en-US",
                                  {
                                    month: "short",
                                    day: "numeric",
                                    year: "numeric",
                                  },
                                )}
                              {p.lastUpdatedBy?.name
                                ? ` — last updated by ${p.lastUpdatedBy.name}`
                                : ""}
                            </p>
                          </div>
                          <div
                            className="flex items-center gap-2 flex-shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <select
                              value={p.status}
                              onChange={(e) =>
                                handleProposalStatusChange(
                                  p._id,
                                  e.target.value,
                                )
                              }
                              disabled={p.status === "draft"}
                              title={
                                p.status === "draft"
                                  ? "Send this draft first (it hasn't been emailed yet) before its status can change"
                                  : ""
                              }
                              className={`text-xs font-medium px-2 py-1 rounded-full border capitalize ${p.status === "draft" ? "opacity-60 cursor-not-allowed" : "cursor-pointer"} ${PROPOSAL_STATUS_STYLES[p.status] || "bg-slate-100 text-slate-700 border-slate-200"}`}
                            >
                              <option
                                value="draft"
                                disabled={p.status !== "draft"}
                              >
                                Draft
                              </option>
                              <option value="sent">Sent</option>
                              <option value="no reply">No Reply</option>
                              <option value="rejection">Rejection</option>
                              <option value="success">Success</option>
                            </select>
                            {p.status === "draft" && (
                              <button
                                onClick={goToProposal}
                                className="text-xs font-medium px-2.5 py-1 rounded-full bg-blue-600 text-white hover:bg-blue-700 transition-colors"
                              >
                                Finish & Send
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* Invoice Tab */}
            {activeTab === "invoice" && canSeeTab.invoice && (
              <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-slate-200">
                <div className="p-6 border-b border-slate-100 flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-slate-900">
                      Invoices
                    </h2>
                    <p className="text-base text-slate-600 mt-1">
                      Billed to this deal
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setEditingInvoiceForModal(null);
                      openInvoiceModal();
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors flex-shrink-0"
                  >
                    <Plus size={15} />
                    New Invoice
                  </button>
                </div>
                <div className="p-6 space-y-3">
                  {isInvoicesLoading ? (
                    <p className="text-sm text-slate-500">Loading invoices…</p>
                  ) : dealInvoices.length === 0 ? (
                    <p className="text-sm text-slate-500">No invoices yet.</p>
                  ) : (
                    dealInvoices.map((inv) => (
                      <div
                        key={inv._id}
                        onClick={() => {
                          // A team manager can only view it: open its page, not the edit form
                          if (inv.readOnly) return navigate(`/${tenantSlug}/invoices/${inv._id}`);
                          setEditingInvoiceForModal(inv);
                          openInvoiceModal();
                        }}
                        className="p-4 rounded-lg border border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 cursor-pointer transition-colors flex items-center justify-between gap-4"
                      >
                        <div>
                          <p className="text-sm font-medium text-slate-900">
                            #{inv.invoicenumber}
                          </p>
                          <p className="text-xs text-slate-500 mt-1">
                            {inv.dueDate &&
                              `Due ${new Date(inv.dueDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`}
                            {inv.amountPaid
                              ? ` — ${inv.amountPaid} ${inv.currency} paid`
                              : ""}
                          </p>
                        </div>
                        <div
                          className="flex items-center gap-2 flex-shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {!inv.readOnly && <button
                            onClick={() => setEmailConfirmId(inv._id)}
                            disabled={sendingInvoiceEmailId === inv._id}
                            className="text-xs font-medium px-2.5 py-1 rounded-full bg-blue-600 text-white hover:bg-blue-700 transition-colors disabled:opacity-50"
                          >
                            {sendingInvoiceEmailId === inv._id
                              ? "Sending…"
                              : "Send to Email"}
                          </button>}
                          <span
                            className={`text-xs font-medium px-2.5 py-1 rounded-full capitalize ${
                              inv.status === "paid"
                                ? "bg-green-100 text-green-700"
                                : inv.status === "partially_paid"
                                  ? "bg-amber-100 text-amber-700"
                                  : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {inv.status?.replace("_", " ")}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* Meeting Tab */}
            {activeTab === "meeting" && canSeeTab.meetings && (
              <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-slate-200">
                <div className="p-6 border-b border-slate-100 flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-slate-900">
                      Meetings
                    </h2>
                    <p className="text-base text-slate-600 mt-1">
                      Scheduled with this deal's contact
                    </p>
                  </div>
                  <button
                    onClick={() => setIsMeetingModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors flex-shrink-0"
                  >
                    <Plus size={15} />
                    Schedule Meeting
                  </button>
                </div>
                <div className="p-6 space-y-3">
                  {isMeetingsLoading ? (
                    <p className="text-sm text-slate-500">Loading meetings…</p>
                  ) : dealMeetings.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      No meetings scheduled yet.
                    </p>
                  ) : (
                    dealMeetings.map((m) => {
                      const isUpcoming =
                        m.status === "scheduled" &&
                        new Date(m.startDateTime) > new Date();
                      return (
                        <div
                          key={m._id}
                          onClick={() => navigate(`/${tenantSlug}/meetings`)}
                          className="p-4 rounded-lg border border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 cursor-pointer transition-colors flex items-center justify-between gap-4"
                        >
                          <div>
                            <p className="text-sm font-medium text-slate-900">
                              {m.title}
                            </p>
                            <p className="text-xs text-slate-500 mt-1">
                              {m.startDateTime &&
                                new Date(m.startDateTime).toLocaleString(
                                  "en-US",
                                  {
                                    month: "short",
                                    day: "numeric",
                                    year: "numeric",
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  },
                                )}
                              {" — "}
                              {m.provider === "zoom" ? "Zoom" : "Google Meet"}
                            </p>
                          </div>
                          <div
                            className="flex items-center gap-2 flex-shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {isUpcoming && (
                              <>
                                <button
                                  onClick={() =>
                                    navigate(`/${tenantSlug}/meetings`)
                                  }
                                  className="text-xs font-medium px-2.5 py-1 rounded-full bg-blue-600 text-white hover:bg-blue-700 transition-colors"
                                >
                                  Edit
                                </button>
                                <button
                                  onClick={() => handleCancelMeeting(m._id)}
                                  className="text-xs font-medium px-2.5 py-1 rounded-full bg-white border border-orange-300 text-orange-600 hover:bg-orange-50 transition-colors"
                                >
                                  Cancel
                                </button>
                              </>
                            )}
                            <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 capitalize">
                              {m.status}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* Email Tab */}
            {activeTab === "email" && canSeeTab.email && (
              <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-slate-200">
                <div className="p-6 border-b border-slate-100 flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-slate-900">
                      Emails
                    </h2>
                    <p className="text-base text-slate-600 mt-1">
                      Campaign sends to this deal's contact
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      navigate(`/${tenantSlug}/create-email`, {
                        state: {
                          selectedContacts: deal.email
                            ? [
                                {
                                  name: deal.dealName || deal.email,
                                  email: deal.email,
                                  type: "deal",
                                },
                              ]
                            : [],
                        },
                      })
                    }
                    disabled={!deal.email}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors flex-shrink-0 disabled:opacity-50"
                  >
                    <Mail size={15} />
                    Send Email
                  </button>
                </div>
                <div className="p-6 space-y-3">
                  {isEmailsLoading ? (
                    <p className="text-sm text-slate-500">Loading emails…</p>
                  ) : dealEmails.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      No emails sent to this contact yet.
                    </p>
                  ) : (
                    dealEmails.map((e) => (
                      <div
                        key={e._id}
                        onClick={() =>
                          navigate(
                            `/${tenantSlug}/${e.status === "scheduled" ? "scheduled-emails" : "email-history"}`,
                          )
                        }
                        className="p-4 rounded-lg border border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 cursor-pointer transition-colors flex items-center justify-between gap-4"
                      >
                        <div>
                          <p className="text-sm font-medium text-slate-900">
                            {e.subject}
                          </p>
                          <p className="text-xs text-slate-500 mt-1">
                            {(e.scheduledFor || e.createdAt) &&
                              new Date(
                                e.scheduledFor || e.createdAt,
                              ).toLocaleString("en-US", {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                          </p>
                        </div>
                        <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 capitalize flex-shrink-0">
                          {e.status}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Sidebar Column */}
          {activeTab !== "deal_score" && (
            <div className="space-y-6">
              {/* Status Card */}
              <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-slate-200 p-5">
                <h3 className="text-slate-700 mb-3">
                  Deal Status
                </h3>
                <div
                  className={`inline-flex items-center px-4 py-2 rounded-full ${stageConfig.bgColor} ${stageConfig.color} border ${stageConfig.borderColor} mb-4`}
                >
                  <StageIcon size={16} className="mr-2" />
                  <span className="capitalize font-medium text-sm">
                    {stageConfig.label}
                  </span>
                </div>
                <p className="text-sm text-slate-600 mt-2">
                  Last updated {new Date(deal.updatedAt).toLocaleDateString()}
                </p>
              </div>

              {/* Company Card */}
              <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-slate-200 p-5">
                <h3 className="text-slate-700 mb-4">
                  Company
                </h3>
                <div className="flex items-center mb-4">
                  <div className="w-12 h-12 bg-slate-200 rounded-full flex items-center justify-center mr-3">
                    <Building size={20} className="text-slate-600" />
                  </div>
                  <div>
                    <h3 className="text-slate-700">
                      {deal.companyName || "Unknown Company"}
                    </h3>
                  </div>
                </div>
                <div className="space-y-2">
                  {deal.email && (
                    <a
                      href={`mailto:${deal.email}`}
                      className="flex items-center text-sm text-slate-600 hover:text-blue-600 transition-colors"
                    >
                      <Mail size={14} className="mr-2" />
                      {deal.email}
                    </a>
                  )}
                  {deal.phoneNumber && (
                    <a
                      href={`tel:${deal.phoneNumber.startsWith("+") ? deal.phoneNumber : `+${deal.phoneNumber}`}`}
                      className="flex items-center text-sm text-slate-600 hover:text-blue-600 transition-colors"
                    >
                      <Phone size={14} className="mr-2" />
                      {deal.phoneNumber.startsWith("+")
                        ? deal.phoneNumber
                        : `+${deal.phoneNumber}`}
                    </a>
                  )}
                  {deal.alternativeEmail && (
                    <a
                      href={`mailto:${deal.alternativeEmail}`}
                      className="flex items-center text-sm text-slate-600 hover:text-blue-600 transition-colors"
                    >
                      <Mail size={14} className="mr-2" />
                      {deal.alternativeEmail}
                      <span className="ml-1 text-xs text-slate-400">(alt)</span>
                    </a>
                  )}
                  {deal.alternativeNumber && (
                    <div className="flex items-center text-sm text-slate-600">
                      <Phone size={14} className="mr-2" />
                      {deal.alternativeNumber}
                      <span className="ml-1 text-xs text-slate-400">(alt)</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Quick Actions Card */}
              <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-slate-200 p-5">
                <h3 className="text-slate-700 mb-4">
                  Quick Actions
                </h3>
                <div className="space-y-2">
                  <button
                    onClick={() => {
                      if (deal.followUpDate) {
                        setFollowUpData({
                          followUpDate: new Date(deal.followUpDate),
                          followUpComment: deal.followUpComment || "",
                        });
                      }
                      setIsFollowUpModalOpen(true);
                    }}
                    className="w-full flex items-center gap-2 px-4 py-2 text-sm text-left text-slate-700 hover:bg-purple-50 rounded-lg transition-colors"
                  >
                    <Calendar size={16} className="text-purple-600" />
                    {deal.followUpDate
                      ? "Reschedule Follow-up"
                      : "Schedule Follow-up"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      {isEditTimeModalOpen && (
        <div className="fixed inset-0 z-[50] overflow-y-auto">
          <div
            className="fixed inset-0 bg-black/30 backdrop-blur-sm transition-opacity"
            onClick={() => {
              setIsEditTimeModalOpen(false);
              setEditTimeData({ newTime: null, editReason: "" });
            }}
          />
          <div className="fixed inset-0 overflow-y-auto">
            <div className="flex min-h-full items-center justify-center p-4">
              <div className="relative transform overflow-hidden rounded-xl bg-white text-left shadow-xl transition-all w-full max-w-md">
                <div className="bg-white px-6 py-4 border-b border-gray-200">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                      <Clock className="text-blue-600" size={20} />
                      Edit Follow-up Time
                    </h3>
                    <button
                      onClick={() => {
                        setIsEditTimeModalOpen(false);
                        setEditTimeData({ newTime: null, editReason: "" });
                      }}
                      className="rounded-lg p-1 hover:bg-gray-100 transition-colors"
                    >
                      <X size={20} className="text-gray-500" />
                    </button>
                  </div>
                </div>

                <div className="bg-white px-6 py-6">
                  <div className="space-y-6">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        New Time <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <DatePicker
                          selected={editTimeData.newTime}
                          onChange={(date) => {
                            setEditTimeData(prev => ({ ...prev, newTime: date }));
                          }}
                          showTimeSelect
                          showTimeSelectOnly
                          timeIntervals={15}
                          timeCaption="Time"
                          dateFormat="h:mm aa"
                          className="w-full border border-gray-300 rounded-lg px-4 py-3 text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-400 outline-none transition pl-10"
                        />
                        <Clock className="absolute left-3 top-3.5 h-5 w-5 text-gray-400" />
                      </div>
                      <p className="text-xs text-gray-500 mt-2">
                        Select a new time for the existing follow-up on {deal.followUpDate ? new Date(deal.followUpDate).toLocaleDateString() : ""}
                      </p>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Reason for editing <span className="text-red-500">*</span>
                      </label>
                      <textarea
                        rows={3}
                        value={editTimeData.editReason}
                        onChange={(e) => {
                          setEditTimeData(prev => ({ ...prev, editReason: e.target.value }));
                        }}
                        placeholder="Why are you editing the time? (mandatory)"
                        className="w-full px-4 py-3 rounded-lg border border-gray-300 bg-white shadow-sm text-sm text-gray-700 placeholder-gray-400 transition resize-none focus:ring-2 focus:ring-blue-500 focus:border-blue-400"
                      />
                    </div>
                  </div>
                </div>

                <div className="bg-gray-50 px-4 py-4 sm:px-6 flex flex-col sm:flex-row justify-end gap-3 border-t border-gray-200">
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditTimeModalOpen(false);
                      setEditTimeData({ newTime: null, editReason: "" });
                    }}
                    className="w-full sm:w-auto px-5 py-2.5 bg-white border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleEditFollowUpTime}
                    disabled={isSubmitting || !editTimeData.newTime || !editTimeData.editReason?.trim()}
                    className="w-full sm:w-auto px-5 py-2.5 bg-blue-600 border border-transparent rounded-lg text-sm font-medium text-white hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    {isSubmitting ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-white"></div>
                        Saving...
                      </>
                    ) : (
                      <>
                        <Clock size={16} />
                        Update Time
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Pipeline_modal_view;
