// One manager's month: total, each team member's share, the invoices behind it,
// payment and (for Admin / Finance) the history.
import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, BadgePercent, CheckCircle2, ChevronRight, Clock, FileText, History, Pencil, User, Users, Wallet } from "lucide-react";
import { Skeleton } from "../../components/ui/skeleton";
import {
  INCENTIVE_CHANGED_EVENT, canManageIncentives, canSeeIncentives, fmtDate, incentiveApi, isManagerRoleUser, managerDialogRow, managerStage, money, monthLabel,
  paymentLabel, percentText, personName,
} from "./incentiveUtils";
import InactiveBadge from "./InactiveBadge";
import { ChangeStageDialog, EditPaymentDialog, InvoicePercentDialog } from "./IncentiveDialogs";
import { Panel } from "./IncentiveParts";
import { hasRolePermission } from "../../utils/roles";

const Fact = ({ icon, tone, label, hint, children }) => {
  const Icon = icon;
  return (
    <div className="flex items-start gap-3 min-w-0">
      <div className={`p-2.5 rounded-xl flex-shrink-0 ${tone}`}><Icon className="w-5 h-5" /></div>
      <div className="min-w-0">
        <p className="text-sm text-gray-500">{label}</p>
        <div className="text-xl font-bold text-gray-900 break-words">{children}</div>
        {hint && <p className="text-xs text-gray-500">{hint}</p>}
      </div>
    </div>
  );
};
const Row = ({ label, children }) => (
  <div className="flex justify-between gap-4 py-2 text-sm border-b last:border-0 border-gray-100">
    <span className="text-gray-500 shrink-0">{label}</span>
    <span className="text-gray-800 text-right min-w-0 break-words">{children}</span>
  </div>
);
const invoices = (n) => `${n} invoice${n !== 1 ? "s" : ""}`;

export default function ManagerIncentiveDetail() {
  const { id, tenantSlug } = useParams();
  const navigate = useNavigate();
  const allowed = canSeeIncentives() && (canManageIncentives() || isManagerRoleUser());
  const [inc, setInc] = useState(null);
  const [error, setError] = useState("");
  const [dialog, setDialog] = useState(null); // "stage" | "payment"
  const [percentFor, setPercentFor] = useState(null); // the invoice whose % is being changed

  const load = useCallback(async () => {
    try {
      setInc(await incentiveApi("get", `/managers/${id}`));
      setError("");
    } catch (err) {
      setError(err.response?.status === 404 ? "This incentive doesn't exist or you can't see it." : err.response?.data?.message || "Could not load the incentive");
    }
  }, [id]);
  useEffect(() => { if (allowed) load(); }, [allowed, load]);
  useEffect(() => {
    window.addEventListener(INCENTIVE_CHANGED_EVENT, load);
    return () => window.removeEventListener(INCENTIVE_CHANGED_EVENT, load);
  }, [load]);

  if (!allowed) return <Navigate to={`/${tenantSlug}/dashboard`} replace />;

  const back = (
    <div className="flex items-center text-slate-600 mb-3">
      <button onClick={() => navigate(`/${tenantSlug}/incentives?tab=managers`)}
        className="inline-flex items-center text-sm font-medium text-blue-600 hover:text-blue-800 transition-colors">
        <ArrowLeft size={16} className="mr-1" /> {canManageIncentives() ? "Manager Incentives" : "My Incentive"}
      </button>
      <ChevronRight size={16} className="mx-2" />
      <span className="text-sm text-slate-500">{inc ? monthLabel(inc.month) : "View"}</span>
    </div>
  );
  if (error) return <div className="p-4 md:p-6 max-w-6xl mx-auto">{back}<div className="bg-white rounded-xl shadow-sm border border-gray-200 py-10 text-center text-gray-600">{error}</div></div>;
  if (!inc) return <div className="p-4 md:p-6 max-w-6xl mx-auto space-y-6">{back}<Skeleton className="h-28 rounded-xl" /><Skeleton className="h-64 rounded-xl" /></div>;

  const st = managerStage(inc);
  const cur = inc.currency;

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div className="min-w-0">
          {back}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <h1 className="text-gray-900 break-words">{monthLabel(inc.month)}</h1>
            <span className={`px-3 py-1 text-sm font-medium rounded-full ${st.badge}`}>{st.label}</span>
          </div>
        </div>
        {inc.canManage && !inc.running && inc.invoiceCount > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {inc.status === "paid" && (
              <button onClick={() => setDialog("payment")}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50">
                <Pencil size={16} /> Edit Payment
              </button>
            )}
            <button onClick={() => setDialog("stage")}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-blue-600 text-sm font-medium text-white hover:bg-blue-700">
              <CheckCircle2 size={16} /> {inc.status === "pending" ? "Mark as Paid" : "Change Stage"}
            </button>
          </div>
        )}
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
        <Fact icon={BadgePercent} tone="bg-green-100 text-green-600" label={inc.running ? "Incentive so far" : "Incentive amount"} hint={`${percentText(inc.percentages)} of the team's paid invoices`}>
          <span className="text-green-600">{money(cur, inc.amount)}</span>
        </Fact>
        <Fact icon={FileText} tone="bg-blue-100 text-blue-600" label="Team's paid invoices (without tax)" hint={invoices(inc.invoiceCount)}>{money(cur, inc.teamAmount)}</Fact>
        <Fact icon={User} tone="bg-purple-100 text-purple-600" label="Manager">{personName(inc.manager)}<InactiveBadge user={inc.manager} /></Fact>
      </div>

      {inc.running && (
        <div className="flex items-start gap-2 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-700">
          <Clock className="w-4 h-4 mt-0.5 shrink-0" />
          <span>This month is still running. Every team invoice that gets paid is added. It can be paid out when the month is over.</span>
        </div>
      )}
      {inc.needsReview && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>
            <b>Needs review:</b> this month was already paid out, but {inc.reviewReason}.
            {inc.canManage ? " Keep it (no action), or move it out of Paid to take those invoices out of the total." : ""}
          </span>
        </div>
      )}
      {["on_hold", "rejected"].includes(inc.status) && inc.statusNote && (
        <div className={`rounded-lg border p-3 text-sm ${inc.status === "rejected" ? "bg-red-50 border-red-200 text-red-700" : "bg-purple-50 border-purple-200 text-purple-700"}`}>
          <b>{st.label} reason:</b> {inc.statusNote}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <Panel icon={FileText} title="Paid invoices" className="lg:col-span-2">
          <div className="overflow-auto max-h-[480px] -mx-4 sm:-mx-6 -my-4 sm:-my-6">
            <table className="w-full min-w-[560px] text-sm text-left">
              <thead className="bg-gray-100 text-gray-600 uppercase text-xs sticky top-0">
                <tr>
                  <th className="px-4 sm:px-6 py-3">Invoice #</th>
                  <th className="px-4 py-3">Team member</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3 text-right">%</th>
                  <th className="px-4 sm:px-6 py-3 text-right">Incentive</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {inc.invoices.map((l) => (
                  <tr key={l.invoice} className={l.reversed ? "bg-red-50" : ""}>
                    <td className="px-4 sm:px-6 py-3 whitespace-nowrap">
                      {hasRolePermission("invoices") && !l.reversed
                        ? <Link to={`/${tenantSlug}/invoices/${l.invoice}`} className="text-blue-600 hover:underline font-medium">{l.invoiceNumber}</Link>
                        : <span className="font-medium text-gray-800">{l.invoiceNumber}</span>}
                      <div className={`text-xs ${l.reversed ? "text-red-600" : "text-gray-500"}`}>{l.reversed ? "No longer paid" : `Paid ${fmtDate(l.paidAt)}`}</div>
                    </td>
                    <td className="px-4 py-3">{l.memberName || "-"}<div className="text-xs text-gray-500 truncate max-w-[180px]">{l.dealName}</div></td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">{money(cur, l.baseAmount)}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {l.percentage}%
                      {inc.canManage && inc.status !== "paid" && (
                        <button type="button" onClick={() => setPercentFor(l)} title="Change the % for this invoice only" aria-label={`Change % of invoice ${l.invoiceNumber}`}
                          className="ml-1.5 p-1 rounded align-middle text-gray-400 hover:text-blue-600 hover:bg-blue-50">
                          <Pencil size={14} />
                        </button>
                      )}
                    </td>
                    <td className="px-4 sm:px-6 py-3 text-right font-semibold text-green-600 whitespace-nowrap">{money(cur, l.amount)}</td>
                  </tr>
                ))}
                {inc.invoices.length === 0 && <tr><td colSpan="5" className="py-8 text-center text-gray-500">No paid invoices left in this month</td></tr>}
              </tbody>
            </table>
          </div>
        </Panel>

        <div className="space-y-6">
          <Panel icon={Users} title="From each team member">
            <ul className="divide-y divide-gray-100 -my-2 max-h-72 overflow-y-auto">
              {inc.members.map((m) => (
                <li key={m._id} className="flex justify-between gap-3 py-2.5 text-sm">
                  <span className="min-w-0">
                    <span className="block font-medium text-gray-800 truncate">{m.name || "-"}</span>
                    <span className="block text-xs text-gray-500">{invoices(m.invoiceCount)} · {money(cur, m.teamAmount)}</span>
                  </span>
                  <span className="font-semibold text-green-600 whitespace-nowrap">{money(cur, m.amount)}</span>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel icon={Wallet} title="Payment">
            {inc.payment ? (
              <>
                <Row label="Method">{paymentLabel(inc.payment)}</Row>
                <Row label="Pay date">{fmtDate(inc.payment.paidOn)}</Row>
                <Row label="Reference">{inc.payment.reference || "—"}</Row>
                {inc.payment.notes && <Row label="Notes">{inc.payment.notes}</Row>}
                {inc.paymentRecordedBy && <Row label="Recorded by">{inc.paymentRecordedBy}</Row>}
              </>
            ) : <p className="text-sm text-gray-500">Not paid yet.</p>}
          </Panel>
          {inc.canSeeHistory && inc.history.length > 0 && (
            <Panel icon={History} title="History">
              <ol className="space-y-3 max-h-96 overflow-y-auto">
                {inc.history.map((h) => (
                  <li key={h._id} className="text-sm">
                    <p className="text-gray-800">{h.description}</p>
                    <p className="text-xs text-gray-500">{h.by} · {new Date(h.at).toLocaleString()}</p>
                  </li>
                ))}
              </ol>
            </Panel>
          )}
        </div>
      </div>

      {inc.canManage && (
        <>
          <ChangeStageDialog basePath="/managers" incentive={managerDialogRow(inc)} open={dialog === "stage"} onClose={() => setDialog(null)}
            initialStatus={inc.status === "pending" ? "paid" : undefined} onDone={setInc} />
          <InvoicePercentDialog month={inc} line={percentFor} onClose={() => setPercentFor(null)} onDone={setInc} />
          <EditPaymentDialog basePath="/managers" incentive={managerDialogRow(inc)} open={dialog === "payment"} onClose={() => setDialog(null)} onDone={setInc} />
        </>
      )}
    </div>
  );
}
