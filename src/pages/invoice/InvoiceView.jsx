import { useCallback, useEffect, useState } from "react";
import { useParams, Link, useLocation } from "react-router-dom";
import axios from "axios";
import {
  ArrowLeft,
  ChevronRight,
  Calendar,
  FileText,
  Clock,
  User,
  Building,
  Mail,
  Percent,
  IndianRupee,
  Receipt,
  CheckCircle,
  AlertCircle,
  Eye,
  Pencil,
  Phone,
} from "lucide-react";
import { toast } from "react-toastify";
import { useModal } from "../../context/ModalContext";
import InvoiceModal from "./InvoiceModal";
import InvoicePreviewModal from "./InvoicePreviewModal";
import { BadgePercent } from "lucide-react";
import {
  INCENTIVE_STATUS,
  INCENTIVE_CHANGED_EVENT,
  incentiveApi,
  money as incentiveMoney,
  paymentLabel,
  fmtDate,
  canSeeIncentives,
  isSalesRoleUser,
  taxText,
} from "../incentives/incentiveUtils";

const STATUS_LABEL = { paid: "Paid", unpaid: "Unpaid", partially_paid: "Partially Paid" };
const personName = (u) => (u && typeof u === "object" ? `${u.firstName || ""} ${u.lastName || ""}`.trim() : "");

// Every event for the invoice's Activity tab, newest first.
const buildInvoiceTimeline = (invoice, incentiveEvents = []) => {
  const events = [];
  const history = invoice.statusHistory || [];

  events.push({
    key: "created", at: invoice.createdAt, by: personName(history[0]?.changedBy),
    title: `Invoice created${history[0]?.status ? ` (${STATUS_LABEL[history[0].status] || history[0].status})` : ""}`,
    icon: FileText, bg: "bg-blue-100", color: "text-blue-600",
  });

  // Status / payment changes after creation
  history.slice(1).forEach((h, i) => {
    events.push({
      key: `status-${i}`, at: h.changedAt, by: personName(h.changedBy),
      title: `Status changed to ${STATUS_LABEL[h.status] || h.status}${
        h.amountPaid ? ` (paid ${Number(h.amountPaid).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${invoice.currency || ""})` : ""
      }`,
      icon: CheckCircle, bg: "bg-green-100", color: "text-green-600",
    });
  });

  // Edits and every email send, with who did them (invoice log). Invoices from
  // before the log only have the old "last updated" / last email time.
  const log = invoice.activityLog || [];
  log.forEach((l) => {
    events.push({
      key: `log-${l._id}`, at: l.at, by: l.by === "System" ? "" : l.by, title: l.description,
      icon: l.action === "emailed" ? Mail : Pencil,
      bg: l.action === "emailed" ? "bg-purple-100" : "bg-emerald-100",
      color: l.action === "emailed" ? "text-purple-600" : "text-emerald-600",
    });
  });

  if (!log.length && invoice.updatedAt && invoice.updatedAt !== invoice.createdAt) {
    events.push({
      key: "updated", at: invoice.updatedAt, title: "Invoice last updated",
      icon: Clock, bg: "bg-emerald-100", color: "text-emerald-600",
    });
  }

  incentiveEvents.forEach((ev, i) => {
    const negative = ["cancelled", "invoice_unpaid"].includes(ev.action) ||
      (ev.action === "status_changed" && /Rejected/.test(ev.description || ""));
    events.push({
      key: `inc-${i}`, at: ev.at, by: ev.by === "System" ? "" : ev.by, title: ev.description,
      icon: BadgePercent, bg: negative ? "bg-red-100" : "bg-emerald-100", color: negative ? "text-red-600" : "text-emerald-600",
    });
  });

  if (invoice.emailSentAt && !log.some((l) => l.action === "emailed")) {
    events.push({
      key: "email", at: invoice.emailSentAt, title: "Invoice email sent",
      icon: Mail, bg: "bg-purple-100", color: "text-purple-600",
    });
  }

  // Newest first; on a tie keep the order above reversed (e.g. incentive after "updated")
  return events
    .map((e, i) => ({ ...e, _i: i }))
    .sort((a, b) => (new Date(b.at || 0) - new Date(a.at || 0)) || (b._i - a._i));
};

const InvoiceView = () => {
  const API_URL = import.meta.env.VITE_API_URL;
  const { id } = useParams();
  const location = useLocation();
  // Carries back whatever filters were active on the Invoices list page
  // (createdDate/assignTo/filterStatus), the same way it arrived here.
  const invoicesListPath = `/invoices${location.search}`;

  const [invoice, setInvoice] = useState(null);
  const [activeTab, setActiveTab] = useState("details");
  const [loading, setLoading] = useState(true);
  const [showPreview, setShowPreview] = useState(false);
  // The edit form (and the data it loads) is only mounted while editing
  const [isEditing, setIsEditing] = useState(false);
  const { isOpen: isModalOpen, openModal } = useModal();
  // Sales incentive(s) of this invoice — read-only here; managed in the Incentives module
  const [incentives, setIncentives] = useState([]);
  const showIncentives = canSeeIncentives();
  // Sales person, invoice not paid yet: what they get once it is
  const [canEarn, setCanEarn] = useState(null);

  // Fetch invoice details
  const fetchInvoice = useCallback(async () => {
    try {
      const token = localStorage.getItem("token");
      const res = await axios.get(`${API_URL}/invoices/getSingle/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setInvoice(res.data);
    } catch (err) {
      console.error("Error fetching invoice:", err);
      toast.error("Failed to fetch invoice details");
    } finally {
      setLoading(false);
    }
  }, [id, API_URL]);

  useEffect(() => {
    fetchInvoice();
  }, [fetchInvoice]);

  // Incentive for this invoice — reloaded whenever the invoice reloads (e.g.
  // just marked paid → incentive created) or an incentive changes elsewhere.
  const fetchIncentives = useCallback(async () => {
    if (!showIncentives || !id) return;
    try {
      const data = await incentiveApi("get", `/invoice/${id}`);
      setIncentives(data?.incentives || []);
    } catch {
      setIncentives([]);
    }
  }, [id, showIncentives]);

  useEffect(() => {
    fetchIncentives();
  }, [fetchIncentives, invoice?.status, invoice?.updatedAt]);

  useEffect(() => {
    setCanEarn(null);
    if (!showIncentives || !isSalesRoleUser() || !invoice?.status || invoice.status === "paid") return;
    let cancelled = false;
    incentiveApi("get", "/potential")
      .then((p) => {
        const row = (p.invoices || []).find((i) => String(i._id) === String(id));
        if (!cancelled && row) setCanEarn({ amount: row.tenantAmount, currency: p.currency, percentage: p.percentage });
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [id, showIncentives, invoice?.status, invoice?.updatedAt]);

  useEffect(() => {
    const onChanged = () => fetchIncentives();
    window.addEventListener(INCENTIVE_CHANGED_EVENT, onChanged);
    return () => window.removeEventListener(INCENTIVE_CHANGED_EVENT, onChanged);
  }, [fetchIncentives]);

  useEffect(() => {
    if (!isModalOpen) setIsEditing(false);
  }, [isModalOpen]);

  const handleEdit = () => {
    setIsEditing(true);
    openModal();
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-600">
        Loading invoice details...
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="min-h-screen flex items-center justify-center text-red-600">
        Invoice not found.
      </div>
    );
  }

  // Total never changes — amountPaid is the cumulative figure tracked separately
  const isPaidFamily = ["paid", "partially_paid"].includes(invoice.status);
  const amountPaid = isPaidFamily ? Number(invoice.amountPaid) || 0 : 0;
  const balanceDue = Math.max((Number(invoice.total) || 0) - amountPaid, 0);

/* ── Get Status Classes Function ─────────────────────── */
  const getStatusClasses = (status) => {
    switch (status?.toLowerCase()) {
      case "paid":
        return "bg-green-100 text-green-800";
      case "unpaid":
        return "bg-red-100 text-red-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  return (
    <div className="min-h-screen py-8 px-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-8">
          <div>
            <div className="flex items-center text-slate-600 mb-3">
              <Link
                to={invoicesListPath}
                className="inline-flex items-center text-sm font-medium text-blue-600 hover:text-blue-800 transition-colors"
              >
                <ArrowLeft size={16} className="mr-1" />
                All Invoices
              </Link>
              <ChevronRight size={16} className="mx-2" />
              <span className="text-slate-500">View Invoice</span>
            </div>
            <div className="flex items-center gap-4">
              <h1 className="text-gray-900">
                {invoice.invoiceType || "Invoice"} #{invoice.invoicenumber || id}
              </h1>
              <span
                className={`px-3 py-1 text-sm font-medium rounded-full ${getStatusClasses(
                  invoice.status
                )}`}
              >
                {invoice.status || "N/A"}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowPreview(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Eye size={16} /> Preview
            </button>
            {invoice.status !== "paid" && !invoice.readOnly && (
              <button
                onClick={handleEdit}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-blue-600 text-sm font-medium text-white hover:bg-blue-700"
              >
                <Pencil size={16} /> Edit
              </button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-200 mb-6">
          {["details", "activity"].map((tab) => (
            <button
              key={tab}
              className={`px-4 py-3 font-medium text-sm border-b-2 transition-colors ${
                activeTab === tab
                  ? "border-blue-500 text-blue-600"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              }`}
              onClick={() => setActiveTab(tab)}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Content */}
          <div className="lg:col-span-2">
            {/* Details Tab */}
            {activeTab === "details" && (
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="p-6 border-b border-slate-100">
                  <h2 className="text-slate-900">
                    Invoice Details
                  </h2>
                  <p className="text-base text-slate-600 mt-1">
                    Full breakdown of this invoice
                  </p>
                </div>
                <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Client Info */}
                  <div className="space-y-5">
                    <h3 className="text-slate-700 mb-3">
                      Client Information
                    </h3>
                    <div className="space-y-4">
                      <div className="flex items-center text-slate-700">
                        <User size={18} className="mr-3 text-slate-500" />
                        <div>
                          <p className="text-sm font-medium">Client Name</p>
                          <p className="text-slate-900">
                            {invoice.clientName ||
                              invoice.items?.[0]?.deal?.companyName ||
                              invoice.items?.[0]?.deal?.dealName ||
                              "No deal"}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center text-slate-700">
                        <Building size={18} className="mr-3 text-slate-500" />
                        <div>
                          <p className="text-sm font-medium">Company</p>
                          <p className="text-slate-900">
                            {invoice.items?.[0]?.deal?.companyName || "No deal"}
                          </p>
                        </div>
                      </div>
                      {(invoice.clientEmail || invoice.items?.[0]?.deal?.email) && (
                        <div className="flex items-center text-slate-700">
                          <Mail size={18} className="mr-3 text-slate-500" />
                          <div>
                            <p className="text-sm font-medium">Email</p>
                            <p className="text-slate-900">
                              {invoice.clientEmail || invoice.items?.[0]?.deal?.email}
                            </p>
                          </div>
                        </div>
                      )}
                      {(invoice.clientPhone || invoice.items?.[0]?.deal?.phoneNumber) && (
                        <div className="flex items-center text-slate-700">
                          <Phone size={18} className="mr-3 text-slate-500" />
                          <div>
                            <p className="text-sm font-medium">Phone</p>
                            <p className="text-slate-900">
                              {invoice.clientPhone || invoice.items?.[0]?.deal?.phoneNumber}
                            </p>
                          </div>
                        </div>
                      )}
                      {(invoice.billingAddress || invoice.items?.[0]?.deal?.address) && (
                        <div className="flex items-start text-slate-700">
                          <FileText size={18} className="mr-3 mt-0.5 text-slate-500" />
                          <div>
                            <p className="text-sm font-medium">Billing Address</p>
                            <p className="text-slate-900 whitespace-pre-line">
                              {invoice.billingAddress || invoice.items?.[0]?.deal?.address}
                            </p>
                          </div>
                        </div>
                      )}
                      {invoice.clientTaxId && (
                        <div className="flex items-center text-slate-700">
                          <FileText size={18} className="mr-3 text-slate-500" />
                          <div>
                            <p className="text-sm font-medium">Client Tax ID</p>
                            <p className="text-slate-900">{invoice.clientTaxId}</p>
                          </div>
                        </div>
                      )}
                      {invoice.poNumber && (
                        <div className="flex items-center text-slate-700">
                          <FileText size={18} className="mr-3 text-slate-500" />
                          <div>
                            <p className="text-sm font-medium">PO Number</p>
                            <p className="text-slate-900">{invoice.poNumber}</p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Invoice Info */}
                  <div className="space-y-5">
                    <h3 className="text-slate-700 mb-3">
                      Invoice Information
                    </h3>
                    <div className="space-y-4">
                      <div className="flex items-center text-slate-700">
                        <Receipt size={18} className="mr-3 text-slate-500" />
                        <div>
                          <p className="text-sm font-medium">Subtotal</p>
                          <p className="text-slate-900">
                            {invoice.currency} {invoice.subtotal || 0}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center text-slate-700">
                        <Percent size={18} className="mr-3 text-slate-500" />
                        <div>
                          <p className="text-sm font-medium">Tax</p>
                          <p className="text-slate-900">
                            {invoice.currency} {invoice.tax || 0}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center text-slate-700">
                        <IndianRupee
                          size={18}
                          className="mr-3 text-slate-500"
                        />
                        <div>
                          <p className="text-sm font-medium">Discount</p>
                          <p className="text-slate-900">
                            {invoice.currency} {invoice.discount || 0}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center text-slate-700">
                        <FileText size={18} className="mr-3 text-slate-500" />
                        <div>
                          <p className="text-sm font-medium">Total</p>
                          <p className="text-slate-900 font-semibold">
                            {invoice.currency} {invoice.total}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center text-slate-700">
                        <CheckCircle size={18} className="mr-3 text-green-500" />
                        <div>
                          <p className="text-sm font-medium">Amount Paid</p>
                          <p className="text-green-700 font-semibold">
                            {invoice.currency} {amountPaid.toFixed(2)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center text-slate-700">
                        <AlertCircle size={18} className="mr-3 text-red-500" />
                        <div>
                          <p className="text-sm font-medium">Balance Due</p>
                          <p className="text-red-700 font-semibold">
                            {invoice.currency} {balanceDue.toFixed(2)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center text-slate-700">
                        <Calendar size={18} className="mr-3 text-slate-500" />
                        <div>
                          <p className="text-sm font-medium">Issue Date</p>
                          <p className="text-slate-900">
                            {invoice.issueDate
                              ? new Date(
                                  invoice.issueDate
                                ).toLocaleDateString()
                              : "N/A"}
                          </p>
                        </div>
                      </div>
                      {invoice.dueDate && (
                        <div className="flex items-center text-slate-700">
                          <Clock size={18} className="mr-3 text-slate-500" />
                          <div>
                            <p className="text-sm font-medium">Due Date</p>
                            <p className="text-slate-900">
                              {new Date(invoice.dueDate).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {invoice.breakdown?.length > 0 && (
                  <div className="p-6 border-t border-slate-100">
                    <h3 className="text-slate-700 mb-3">
                      Item Breakdown
                    </h3>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        {(() => {
                          // HSN/SAC and hours/days columns only show once a row actually uses them
                          const showHsn = invoice.breakdown.some((r) => r.hsnSac && String(r.hsnSac).trim());
                          const showQty = invoice.breakdown.some((r) => r.quantity !== null && r.quantity !== undefined);
                          const qtyHeader =
                            invoice.quantityLabel === "Days" ? "Total Days"
                            : invoice.quantityLabel === "Months" ? "Total Months"
                            : invoice.quantityLabel === "Qty" ? "Qty"
                            : "Total Effort (Hours)";
                          const leadingCols = 1 + (showHsn ? 1 : 0) + (showQty ? 1 : 0);
                          return (
                            <>
                              <thead>
                                <tr className="text-left text-slate-500 border-b border-slate-200">
                                  <th className="py-2 pr-4 font-medium">Item</th>
                                  {showHsn && <th className="py-2 px-2 text-right font-medium">HSN/SAC Code</th>}
                                  {showQty && <th className="py-2 px-2 text-right font-medium">{qtyHeader}</th>}
                                  <th className="py-2 text-right font-medium">Amount ({invoice.currency})</th>
                                </tr>
                              </thead>
                              <tbody>
                                {invoice.breakdown.map((row, index) => (
                                  <tr key={row._id || index} className="border-b border-slate-100 text-slate-800">
                                    <td className="py-2 pr-4">{row.label}</td>
                                    {showHsn && <td className="py-2 px-2 text-right">{row.hsnSac || ""}</td>}
                                    {showQty && (
                                      <td className="py-2 px-2 text-right">
                                        {row.quantity !== null && row.quantity !== undefined ? Number(row.quantity) : ""}
                                      </td>
                                    )}
                                    <td className="py-2 text-right">{Number(row.amount).toFixed(2)}</td>
                                  </tr>
                                ))}
                                <tr className="font-semibold text-slate-900">
                                  <td className="py-2 pr-4" colSpan={leadingCols}>Subtotal</td>
                                  <td className="py-2 text-right">{Number(invoice.subtotal || 0).toFixed(2)}</td>
                                </tr>
                              </tbody>
                            </>
                          );
                        })()}
                      </table>
                    </div>
                  </div>
                )}

                {invoice.items?.some((it) => it.name || it.sku) && (
                  <div className="p-6 border-t border-slate-100">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-slate-800 font-bold text-base flex items-center gap-2">
                        <Receipt size={18} className="text-blue-600" />
                        Products & Services Line Items
                      </h3>
                      <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-100">
                        Preserved Invoice Snapshot
                      </span>
                    </div>

                    <div className="overflow-x-auto rounded-xl border border-slate-200">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase">
                          <tr>
                            <th className="py-2.5 px-3">Item / SKU</th>
                            <th className="py-2.5 px-3">Type</th>
                            <th className="py-2.5 px-3 text-center">Qty</th>
                            <th className="py-2.5 px-3 text-right">Unit Price ({invoice.currency})</th>
                            <th className="py-2.5 px-3 text-center">Tax</th>
                            <th className="py-2.5 px-3 text-right">Total ({invoice.currency})</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                          {invoice.items.map((it, idx) => (
                            <tr key={idx} className="hover:bg-slate-50/50">
                              <td className="py-2.5 px-3">
                                <span className="font-semibold text-slate-900 block">{it.name || "Item"}</span>
                                <span className="text-[0.65rem] font-mono text-slate-400">
                                  {it.sku || "—"} {it.hsnSac ? `• HSN/SAC: ${it.hsnSac}` : ""}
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
                                {it.quantity || 1} {it.billingUnit ? `(${it.billingUnit})` : ""}
                              </td>
                              <td className="py-2.5 px-3 text-right text-slate-600">
                                {Number(it.price || it.unitPrice || 0).toFixed(2)}
                              </td>
                              <td className="py-2.5 px-3 text-center text-slate-600">
                                {it.taxRate ? `${it.taxRate}%` : "0%"}
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                                {Number(it.amount || (Number(it.price || 0) * (Number(it.quantity) || 1))).toFixed(2)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {invoice.customFields?.length > 0 && (
                  <div className="p-6 border-t border-slate-100">
                    <h3 className="text-slate-700 mb-3">
                      Custom Fields
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {invoice.customFields.map((field, index) => (
                        <div key={index} className="flex items-center text-slate-700">
                          <FileText size={18} className="mr-3 text-slate-500" />
                          <div>
                            <p className="text-sm font-medium">{field.label}</p>
                            <p className="text-slate-900">
                              {field.type === "date" && field.value
                                ? new Date(field.value).toLocaleDateString()
                                : field.value}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Activity Tab */}
            {activeTab === "activity" && (
              <div className="bg-white rounded-xl shadow-sm border border-slate-200">
                <div className="p-6 border-b border-slate-100">
                  <h2 className="text-slate-900">
                    Activity Timeline
                  </h2>
                  <p className="text-base text-slate-600 mt-1">
                    Updates and changes for this invoice
                  </p>
                </div>
                {/* Newest first — the latest change is always at the top */}
                <div className="p-6 space-y-6">
                  {buildInvoiceTimeline(invoice, incentives.flatMap((g) => g.events || [])).map((ev) => (
                    <div key={ev.key} className="flex items-start">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${ev.bg}`}>
                        <ev.icon size={16} className={ev.color} />
                      </div>
                      <div className="ml-4">
                        <h3 className="text-slate-700">{ev.title}</h3>
                        <p className="text-base text-slate-600 mt-1">
                          {ev.by ? `by ${ev.by} · ` : ""}
                          {ev.at ? new Date(ev.at).toLocaleString() : "N/A"}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
              <h3 className="text-slate-700 mb-4">
                Assigned To
              </h3>
              {invoice.assignTo ? (
                <div className="flex items-center mb-4">
                  <div className="w-12 h-12 bg-slate-200 rounded-full flex items-center justify-center mr-3">
                    <User size={20} className="text-slate-600" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {invoice.assignTo.firstName} {invoice.assignTo.lastName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {invoice.assignTo.email}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-slate-500">Not assigned</p>
              )}
            </div>

            {canEarn && (
              <div className="bg-emerald-50 rounded-xl border border-emerald-200 p-4 text-sm text-emerald-900 flex items-start gap-2">
                <BadgePercent size={18} className="text-emerald-600 flex-shrink-0 mt-0.5" />
                <span>
                  <b>{incentiveMoney(canEarn.currency, canEarn.amount)}</b> is yours when this invoice is fully paid ({canEarn.percentage}%)
                </span>
              </div>
            )}

            {/* Sales incentive (read-only) — created automatically when the invoice is paid */}
            {incentives.length > 0 && (
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
                <h3 className="text-slate-700 flex items-center gap-2 mb-3">
                  <BadgePercent size={18} className="text-emerald-600" /> Sales Incentive
                </h3>
                <ul className="space-y-3">
                  {incentives.map((g) => {
                    const st = INCENTIVE_STATUS[g.status] || INCENTIVE_STATUS.pending;
                    return (
                      <li key={g._id} className="text-sm">
                        <div className="flex justify-between items-center gap-2">
                          <span className="text-slate-900 font-medium truncate">
                            {[g.salesPerson?.firstName, g.salesPerson?.lastName].filter(Boolean).join(" ") || "Sales person"}
                          </span>
                          <span className={`text-xs px-2 py-0.5 rounded-full ${st.badge}`}>{st.label}</span>
                        </div>
                        <div className="flex justify-between gap-2 mt-1">
                          <span className="text-xs text-slate-500">{g.percentage}% of invoice amount {taxText(g)}</span>
                          <span className="text-emerald-700 font-semibold whitespace-nowrap">
                            {incentiveMoney(g.tenantCurrency, g.tenantAmount)}
                          </span>
                        </div>
                        {g.status === "paid" && g.payment && (
                          <div className="text-xs text-slate-500 mt-1">
                            Paid {fmtDate(g.payment.paidOn)} · {paymentLabel(g.payment)}
                          </div>
                        )}
                        {g.needsReview && (
                          <div className="text-xs text-red-600 mt-1">Needs review — {g.reviewReason}</div>
                        )}
                        <Link
                          to={`/incentives/${g._id}`}
                          className="inline-block mt-2 text-xs font-medium text-blue-600 hover:text-blue-800"
                        >
                          View incentive →
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>

      {showPreview && (
        <InvoicePreviewModal invoice={invoice} onClose={() => setShowPreview(false)} />
      )}
      {isEditing && (
        <InvoiceModal editingInvoice={invoice} onInvoiceSaved={fetchInvoice} />
      )}
    </div>
  );
};

export default InvoiceView;
