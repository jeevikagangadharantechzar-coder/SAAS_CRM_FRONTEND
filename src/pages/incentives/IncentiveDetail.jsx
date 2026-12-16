// One incentive: amounts, stage, payment (method, pay date, reference), the
// invoice / deal it came from and the full history (newest first).
import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft, BadgePercent, ChevronRight, History, Info, Wallet, FileText, Briefcase, User, AlertTriangle, CheckCircle2, Clock, PauseCircle, XCircle, Ban, Pencil, RotateCcw,
} from "lucide-react";
import { Skeleton } from "../../components/ui/skeleton";
import {
  INCENTIVE_STATUS, INCENTIVE_CHANGED_EVENT, incentiveApi, money, personName, fmtDate, paymentLabel, daysToPay, daysToPayText, canSeeIncentives, taxText,
} from "./incentiveUtils";
import InactiveBadge from "./InactiveBadge";
import { ChangeStageDialog, EditAmountDialog, EditPaymentDialog } from "./IncentiveDialogs";
import { Panel } from "./IncentiveParts";
import { hasRolePermission } from "../../utils/roles";

const HISTORY_ICON = {
  created: { icon: BadgePercent, cls: "bg-green-100 text-green-600" },
  payment_recorded: { icon: CheckCircle2, cls: "bg-green-100 text-green-600" },
  payment_updated: { icon: Pencil, cls: "bg-slate-100 text-slate-600" },
  edited: { icon: Pencil, cls: "bg-blue-100 text-blue-600" },
  status_changed: { icon: Clock, cls: "bg-amber-100 text-amber-600" },
  cancelled: { icon: Ban, cls: "bg-slate-100 text-slate-600" },
  reinstated: { icon: RotateCcw, cls: "bg-green-100 text-green-600" },
  invoice_unpaid: { icon: AlertTriangle, cls: "bg-red-100 text-red-600" },
  invoice_repaid: { icon: CheckCircle2, cls: "bg-green-100 text-green-600" },
};
const STAGE_ICON = { pending: Clock, paid: CheckCircle2, on_hold: PauseCircle, rejected: XCircle, cancelled: Ban };

const Row = ({ label, children }) => (
  <div className="flex justify-between gap-4 py-2 text-sm border-b last:border-0 border-gray-100">
    <span className="text-gray-500 shrink-0">{label}</span>
    <span className="text-gray-800 text-right min-w-0 break-words">{children}</span>
  </div>
);

const Fact = ({ icon, tone, label, children }) => {
  const Icon = icon;
  return (
  <div className="flex items-start gap-3 min-w-0">
    <div className={`p-2.5 rounded-xl flex-shrink-0 ${tone}`}><Icon className="w-5 h-5" /></div>
    <div className="min-w-0">
      <p className="text-sm text-gray-500">{label}</p>
      <div className="text-xl font-bold text-gray-900 break-words">{children}</div>
    </div>
  </div>
  );
};

export default function IncentiveDetail() {
  const { id, tenantSlug } = useParams();
  const navigate = useNavigate();
  const allowed = canSeeIncentives();
  const [inc, setInc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dialog, setDialog] = useState(null); // "stage" | "amount" | "payment"

  const load = useCallback(async () => {
    try {
      setInc(await incentiveApi("get", `/${id}`));
      setError("");
    } catch (err) {
      setError(err.response?.status === 404 ? "This incentive doesn't exist or you can't see it." : err.response?.data?.message || "Could not load the incentive");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { if (allowed) load(); }, [allowed, load]);
  useEffect(() => {
    const on = (e) => { if (!e.detail?.id || String(e.detail.id) === String(id)) load(); };
    window.addEventListener(INCENTIVE_CHANGED_EVENT, on);
    return () => window.removeEventListener(INCENTIVE_CHANGED_EVENT, on);
  }, [id, load]);

  if (!allowed) return <Navigate to={`/${tenantSlug}/dashboard`} replace />;

  const back = (
    <div className="flex items-center text-slate-600 mb-3">
      <button onClick={() => navigate(`/${tenantSlug}/incentives`)}
        className="inline-flex items-center text-sm font-medium text-blue-600 hover:text-blue-800 transition-colors">
        <ArrowLeft size={16} className="mr-1" /> All Incentives
      </button>
      <ChevronRight size={16} className="mx-2" />
      <span className="text-sm text-slate-500">View Incentive</span>
    </div>
  );

  if (loading) {
    return (
      <div className="p-4 md:p-6 max-w-6xl mx-auto space-y-6">
        {back}
        <Skeleton className="h-28 rounded-xl" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6"><Skeleton className="h-64 rounded-xl lg:col-span-2" /><Skeleton className="h-64 rounded-xl" /></div>
      </div>
    );
  }
  if (error || !inc) {
    return <div className="p-4 md:p-6 max-w-6xl mx-auto">{back}<div className="bg-white rounded-xl shadow-sm border border-gray-200 py-10 text-center text-gray-600">{error}</div></div>;
  }

  const st = INCENTIVE_STATUS[inc.status] || INCENTIVE_STATUS.pending;
  const StageIcon = STAGE_ICON[inc.status] || Clock;
  const cur = inc.tenantCurrency;
  const foreign = inc.currency && inc.currency !== inc.tenantCurrency;
  const canManage = inc.canManage;

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div className="min-w-0">
          {back}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <h1 className="text-gray-900 break-words">Incentive #{inc.invoiceNumber}</h1>
            <span className={`inline-flex items-center gap-1.5 px-3 py-1 text-sm font-medium rounded-full ${st.badge}`}>
              <StageIcon className="w-4 h-4" /> {st.label}
            </span>
          </div>
        </div>
        {canManage && inc.status !== "cancelled" && (
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => setDialog(inc.status === "paid" ? "payment" : "amount")}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50">
              <Pencil size={16} /> {inc.status === "paid" ? "Edit Payment" : "Change Amount"}
            </button>
            <button onClick={() => setDialog("stage")}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-blue-600 text-sm font-medium text-white hover:bg-blue-700">
              <CheckCircle2 size={16} /> {inc.status === "pending" ? "Mark as Paid" : "Change Stage"}
            </button>
          </div>
        )}
      </div>

      {/* Amount */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
        <Fact icon={BadgePercent} tone="bg-green-100 text-green-600" label="Incentive amount">
          <span className="text-green-600">{money(cur, inc.tenantAmount)}</span>
          {foreign && <span className="block text-xs font-normal text-gray-500">{money(inc.currency, inc.amount)} in invoice currency</span>}
        </Fact>
        <Fact icon={FileText} tone="bg-blue-100 text-blue-600" label={`Invoice amount (${taxText(inc)})`}>
          {money(cur, inc.tenantBaseAmount)}
          <span className="block text-xs font-normal text-gray-500">{inc.percentage}% goes to the incentive</span>
        </Fact>
        <Fact icon={User} tone="bg-purple-100 text-purple-600" label="Sales person">{personName(inc.salesPerson)}<InactiveBadge user={inc.salesPerson} /></Fact>
      </div>

      {inc.needsReview && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>
            <b>Needs review:</b> this incentive was already paid out, but {String(inc.reviewReason || "the invoice is no longer paid").toLowerCase()}.
            {canManage ? " Decide whether to keep it (no action) or move it to Rejected." : ""}
          </span>
        </div>
      )}
      {inc.status === "cancelled" && (
        <div className="rounded-lg border bg-gray-50 p-3 text-sm text-gray-600">
          Cancelled automatically — the invoice is no longer paid. It comes back as Pending if the invoice is paid again.
        </div>
      )}
      {["on_hold", "rejected"].includes(inc.status) && inc.statusNote && (
        <div className={`rounded-lg border p-3 text-sm ${inc.status === "rejected" ? "bg-red-50 border-red-200 text-red-700" : "bg-purple-50 border-purple-200 text-purple-700"}`}>
          <b>{st.label} reason:</b> {inc.statusNote}
        </div>
      )}

      <div className={`grid grid-cols-1 gap-6 items-start ${inc.canSeeHistory ? "lg:grid-cols-3" : ""}`}>
        {/* History (only for Admin / Finance) */}
        {inc.canSeeHistory && <Panel icon={History} title="History" className="lg:col-span-2">
            <ol className="space-y-4">
              {(inc.history || []).map((h) => {
                const meta = HISTORY_ICON[h.action] || HISTORY_ICON.status_changed;
                const Icon = meta.icon;
                return (
                  <li key={h._id} className="flex gap-3">
                    <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${meta.cls}`}><Icon className="w-4 h-4" /></div>
                    <div className="min-w-0">
                      <p className="text-sm text-gray-800">{h.description}</p>
                      {h.action === "payment_recorded" && h.changes?.reference && (
                        <p className="text-xs text-gray-500">Reference: {h.changes.reference}</p>
                      )}
                      {h.note && h.action === "payment_recorded" && <p className="text-xs text-gray-500">Note: {h.note}</p>}
                      <p className="text-xs text-gray-400 mt-0.5">
                        {h.by} · {h.at ? new Date(h.at).toLocaleString() : ""}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
        </Panel>}

        <div className={inc.canSeeHistory ? "space-y-6" : "grid grid-cols-1 md:grid-cols-2 gap-6 items-start"}>
          {/* Payment */}
          <Panel icon={Wallet} title="Payment">
              {inc.status === "paid" && inc.payment ? (
                <>
                  <Row label="Method">{paymentLabel(inc.payment)}</Row>
                  <Row label="Pay date">{fmtDate(inc.payment.paidOn)}</Row>
                  {daysToPayText(inc) && <Row label="Time taken">{daysToPayText(inc)}{daysToPay(inc) > 0 ? " from invoice payment" : " as invoice payment"}</Row>}
                  <Row label="Reference">{inc.payment.reference || "—"}</Row>
                  {inc.payment.notes && <Row label="Notes">{inc.payment.notes}</Row>}
                  {inc.paymentRecordedBy && <Row label="Recorded by">{inc.paymentRecordedBy}</Row>}
                </>
              ) : (
                <p className="text-sm text-gray-500">Not paid yet.</p>
              )}
          </Panel>

          {/* Source */}
          <Panel icon={Info} title="Details">
              <Row label={<span className="inline-flex items-center gap-1"><FileText className="w-3.5 h-3.5" /> Invoice</span>}>
                {inc.invoiceInfo && hasRolePermission("invoices") ? (
                  <Link to={`/invoices/${inc.invoiceInfo._id}`} className="text-blue-600 hover:underline">#{inc.invoiceNumber}</Link>
                ) : inc.invoiceInfo ? (
                  <span>#{inc.invoiceNumber}</span>
                ) : (
                  <span>#{inc.invoiceNumber} <span className="text-xs text-gray-400">(deleted)</span></span>
                )}
              </Row>
              {inc.invoiceInfo && <Row label="Invoice status">{inc.invoiceInfo.status?.replace("_", " ")}</Row>}
              <Row label="Invoice paid on">{fmtDate(inc.invoicePaidAt)}</Row>
              <Row label={<span className="inline-flex items-center gap-1"><Briefcase className="w-3.5 h-3.5" /> Deal</span>}>
                {inc.dealInfo ? (
                  <Link to={`/Pipelineview/${inc.dealInfo._id}`} className="text-blue-600 hover:underline">{inc.dealInfo.dealName}</Link>
                ) : (inc.dealName || "—")}
              </Row>
              <Row label="% source">
                {inc.percentSource === "custom" ? "Sales person's own %" : inc.percentSource === "manual" ? "Changed by hand" : "Company %"}
              </Row>
              <Row label="Created">{fmtDate(inc.createdAt)}</Row>
          </Panel>
        </div>
      </div>

      {canManage && (
        <>
          <ChangeStageDialog incentive={inc} open={dialog === "stage"} onClose={() => setDialog(null)}
            initialStatus={inc.status === "pending" ? "paid" : undefined} onDone={setInc} />
          <EditAmountDialog incentive={inc} open={dialog === "amount"} onClose={() => setDialog(null)} onDone={setInc} />
          <EditPaymentDialog incentive={inc} open={dialog === "payment"} onClose={() => setDialog(null)} onDone={setInc} />
        </>
      )}
    </div>
  );
}
