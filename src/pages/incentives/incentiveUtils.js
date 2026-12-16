// Shared bits for the Sales Incentives module (labels, colours, money, API).
import axios from "axios";
import { CURRENCY_SYMBOLS } from "../../components/CurrencyLogo";

export const INCENTIVE_STATUS = {
  pending:   { label: "Pending",   badge: "bg-amber-100 text-amber-700",   dot: "bg-amber-500",  chart: "#f59e0b" },
  paid:      { label: "Paid",      badge: "bg-green-100 text-green-700",   dot: "bg-green-500",  chart: "#22c55e" },
  on_hold:   { label: "On Hold",   badge: "bg-purple-100 text-purple-700", dot: "bg-purple-500", chart: "#a855f7" },
  rejected:  { label: "Rejected",  badge: "bg-red-100 text-red-700",       dot: "bg-red-500",    chart: "#ef4444" },
  cancelled: { label: "Cancelled", badge: "bg-gray-100 text-gray-700",     dot: "bg-gray-400",   chart: "#94a3b8" },
};

// Stages a person can pick (Cancelled is set only by the system)
export const MANUAL_STATUSES = ["pending", "paid", "on_hold", "rejected"];

export const PAYMENT_METHODS = [
  { value: "cash", label: "Cash" },
  { value: "cheque", label: "Cheque" },
  { value: "upi", label: "UPI" },
  { value: "bank_transfer", label: "Bank Transfer (NEFT/IMPS)" },
  { value: "online", label: "Online Payment" },
  { value: "other", label: "Other" },
];
export const methodLabel = (m) => PAYMENT_METHODS.find((p) => p.value === m)?.label || m || "—";
/** Label of a saved payment: the typed name for a named "Other" method. */
export const paymentLabel = (p) => (p?.method === "other" && p.otherName) || methodLabel(p?.method);

export const money = (currency, n) =>
  `${CURRENCY_SYMBOLS[currency] || currency || ""} ${(Number(n) || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

/** Incentives made before tax was left out were taken from the total with tax. */
export const taxText = (inc) => (inc?.taxExcluded ? "without tax" : "with tax");

export const personName = (p) =>
  (p && typeof p === "object" ? [p.firstName, p.lastName].filter(Boolean).join(" ") : "") || p?.email || "—";

/** Calendar days from the client paying the invoice to the sales person being paid (null = not paid yet). */
export const daysToPay = (r) => {
  if (r?.status !== "paid" || !r.payment?.paidOn || !r.invoicePaidAt) return null;
  const day = (v) => { const d = new Date(v); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000; };
  return Math.max(0, day(r.payment.paidOn) - day(r.invoicePaidAt));
};
export const daysToPayText = (r) => {
  const n = daysToPay(r);
  return n === null ? "" : n === 0 ? "Same day" : `After ${n} day${n !== 1 ? "s" : ""}`;
};

/** "2026-12" → "December 2026" */
export const monthLabel = (m) => {
  const [y, mo] = String(m || "").split("-").map(Number);
  return y && mo ? new Date(y, mo - 1, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" }) : "";
};
/** A manager's month can hold invoices with different % (the % was changed meanwhile). */
export const percentText = (list) => (list?.length ? list.map((p) => `${p}%`).join(", ") : "-");
/** Stage badge of a manager's month; the month that is still going on is "Running". */
export const managerStage = (r) => (r.running ? { label: "Running", badge: "bg-blue-100 text-blue-700" } : INCENTIVE_STATUS[r.status] || INCENTIVE_STATUS.pending);
/** A manager's month in the shape the stage / payment dialogs work with. */
export const managerDialogRow = (r) => ({
  _id: r._id, status: r.status, payment: r.payment, salesPerson: r.manager, tenantCurrency: r.currency, tenantAmount: r.amount,
  percentLabel: percentText(r.percentages), who: "manager",
  about: `${monthLabel(r.month)} · ${r.invoiceCount} invoice${r.invoiceCount !== 1 ? "s" : ""}`,
});

export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString() : "—");

const storedUser = () => {
  try { return JSON.parse(localStorage.getItem("user") || "{}"); } catch { return {}; }
};

/** Admin, or a role with the "incentives" permission (e.g. Finance). */
export const canManageIncentives = () => {
  const u = storedUser();
  return u?.role?.name?.toLowerCase() === "admin" || !!u?.role?.permissions?.incentives;
};
export const isAdminUser = () => storedUser()?.role?.name?.toLowerCase() === "admin";
export const isSalesRoleUser = () => String(storedUser()?.role?.name || "").trim().toLowerCase() === "sales";
export const isManagerRoleUser = () => {
  const r = storedUser()?.role;
  return !!r && r.name?.toLowerCase() !== "admin" && !!r.permissions?.team_manager;
};
/**
 * Who sees the module at all: the tenant's plan must include invoices, and the
 * user is an incentives manager, a sales person or a team manager.
 */
export const canSeeIncentives = () =>
  storedUser()?.planFeatures?.invoices !== false &&
  (canManageIncentives() || isSalesRoleUser() || isManagerRoleUser());

/** The Invoices page needs its own permission; a sales person may not have it. */
export const canOpenInvoices = () => {
  const r = storedUser()?.role;
  return r?.name?.toLowerCase() === "admin" || !!r?.permissions?.invoices;
};
/** Invoices page, showing only the invoices behind "Waiting on client payment". */
export const waitingInvoicesPath = (tenantSlug) => `/${tenantSlug}/invoices?waiting=1`;

// Window event so open pages refresh after a change anywhere
export const INCENTIVE_CHANGED_EVENT = "crm:incentive-changed";
export const announceIncentiveChange = (id) =>
  window.dispatchEvent(new CustomEvent(INCENTIVE_CHANGED_EVENT, { detail: { id } }));

export const incentiveApi = (method, path, data, params) =>
  axios({
    method,
    url: `${import.meta.env.VITE_API_URL}/incentives${path}`,
    data,
    params,
    headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
  }).then((r) => r.data);
