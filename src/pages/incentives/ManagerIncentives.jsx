// Incentives module → "Managers" tab ("My Incentive" for a team manager).
// One row per manager per month: the manager % of their team's paid invoices.
// A running month keeps growing; it can be paid once the month is over.
import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AlertTriangle, CalendarClock, CheckCircle, Clock, PauseCircle, ShieldCheck } from "lucide-react";
import { Skeleton } from "../../components/ui/skeleton";
import { INCENTIVE_CHANGED_EVENT, fmtDate, incentiveApi, managerDialogRow, managerStage, money, monthLabel, paymentLabel, percentText, personName } from "./incentiveUtils";
import InactiveBadge from "./InactiveBadge";
import { ChangeStageDialog } from "./IncentiveDialogs";
import { Segmented, StatCard, StatCards } from "./IncentiveParts";

const STAGES = [
  { key: "running", label: "Running" },
  { key: "pending", label: "Pending" },
  { key: "paid", label: "Paid" },
  { key: "on_hold", label: "On Hold" },
  { key: "rejected", label: "Rejected" },
];
const selectCls = "px-3 py-2 border border-gray-200 rounded-lg text-sm text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 max-w-full";

export default function ManagerIncentives() {
  const navigate = useNavigate();
  const { tenantSlug } = useParams();
  const [status, setStatus] = useState("all");
  const [month, setMonth] = useState("");
  const [manager, setManager] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [stageFor, setStageFor] = useState(null);

  const load = useCallback(async () => {
    try {
      const d = await incentiveApi("get", "/managers", null, {
        page, status: status === "all" ? undefined : status, month: month || undefined, manager: manager || undefined,
      });
      if (page > d.pages) return setPage(d.pages);
      setData(d);
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Could not load the manager incentives");
    }
  }, [page, status, month, manager]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    window.addEventListener(INCENTIVE_CHANGED_EVENT, load);
    return () => window.removeEventListener(INCENTIVE_CHANGED_EVENT, load);
  }, [load]);

  if (error) return <div className="bg-white rounded-xl shadow-sm border border-gray-200 py-10 text-center text-red-600">{error}</div>;

  const own = data?.scope === "own";
  const canManage = !!data?.canManage;
  const cur = data?.currency;
  const by = data?.byStage || {};
  const filter = (set) => (v) => { set(v); setPage(1); };
  const pick = (k) => filter(setStatus)(status === k ? "all" : k);
  const countText = (n) => (own ? `${n} month${n !== 1 ? "s" : ""}` : `${n} payment${n !== 1 ? "s" : ""}`);
  const card = (k) => ({
    value: by[k]?.amount || 0, format: (n) => money(cur, n), text: countText(by[k]?.count || 0), loading: !data,
    active: status === k, onClick: () => pick(k),
  });
  const total = Object.values(by).reduce((n, b) => n + b.count, 0);
  const review = data?.needsReview || 0;
  const open = (id) => navigate(`/${tenantSlug}/incentives/managers/${id}`);

  return (
    <>
      <StatCards>
        <StatCard tone="blue" icon={CalendarClock} title="This Month So Far" {...card("running")}
          text={data ? monthLabel(data.currentMonth) : ""} peek="Grows with every paid invoice" hint="Show the running month" />
        <StatCard tone="amber" icon={Clock} title={own ? "Waiting to Be Paid" : "Ready to Pay"} {...card("pending")} hint="Show finished months that are not paid yet" />
        <StatCard tone="green" icon={CheckCircle} title="Paid Out" {...card("paid")} hint="Show paid months" />
        {canManage ? (
          <StatCard tone={review ? "red" : "green"} icon={review ? AlertTriangle : ShieldCheck} title="Needs Review" alert={review > 0}
            value={review} format={(n) => String(Math.round(n))} loading={!data} text={review ? "Invoice no longer paid" : "Nothing to check"}
            active={status === "needs_review"} onClick={review || status === "needs_review" ? () => pick("needs_review") : undefined} />
        ) : (
          <StatCard tone="purple" icon={PauseCircle} title="On Hold" {...card("on_hold")} hint="Show months on hold" />
        )}
      </StatCards>

      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <Segmented label="Stage" value={status} onChange={filter(setStatus)}
          options={[
            { key: "all", label: "All", count: total },
            ...STAGES.map((s) => ({ ...s, count: by[s.key]?.count || 0 })),
            ...(canManage && review ? [{ key: "needs_review", label: "Needs Review", count: review, alert: true }] : []),
          ]} />
        <div className="flex flex-wrap gap-2">
          {!own && (
            <select value={manager} onChange={(e) => filter(setManager)(e.target.value)} aria-label="Manager" className={selectCls}>
              <option value="">All managers</option>
              {(data?.managers || []).map((m) => <option key={m._id} value={m._id}>{personName(m)}</option>)}
            </select>
          )}
          <select value={month} onChange={(e) => filter(setMonth)(e.target.value)} aria-label="Month" className={selectCls}>
            <option value="">All months</option>
            {(data?.months || []).map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
          </select>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-md overflow-x-auto">
        {!data ? (
          <div className="p-4 space-y-2">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : (
          <table className="w-full min-w-[900px] text-sm text-left">
            <thead className="bg-gray-100 text-gray-600 uppercase text-xs">
              <tr>
                <th className="px-6 py-3">Month</th>
                {!own && <th className="px-6 py-3">Manager</th>}
                <th className="px-6 py-3">Paid Invoices</th>
                <th className="px-6 py-3">%</th>
                <th className="px-6 py-3">Incentive</th>
                <th className="px-6 py-3">Stage</th>
                <th className="px-6 py-3">Payment</th>
                {canManage && <th className="px-6 py-3 text-center">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {data.rows.map((r) => {
                const st = managerStage(r);
                return (
                  <tr key={r._id} onClick={() => open(r._id)} className="hover:bg-gray-50 transition-colors cursor-pointer">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <button onClick={(e) => { e.stopPropagation(); open(r._id); }} className="text-blue-600 hover:text-blue-800 hover:underline font-medium">
                        {monthLabel(r.month)}
                      </button>
                    </td>
                    {!own && <td className="px-6 py-4">{personName(r.manager)}<InactiveBadge user={r.manager} /></td>}
                    <td className="px-6 py-4 font-semibold whitespace-nowrap">
                      {money(r.currency, r.teamAmount)}
                      <div className="text-xs font-normal text-gray-500">{r.invoiceCount} invoice{r.invoiceCount !== 1 ? "s" : ""}, without tax</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">{percentText(r.percentages)}</td>
                    <td className="px-6 py-4 text-green-600 font-semibold whitespace-nowrap">{money(r.currency, r.amount)}</td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`px-3 py-1 text-xs font-semibold rounded-full ${st.badge}`}>{st.label}</span>
                      {r.needsReview && <span className="ml-1 px-3 py-1 text-xs font-semibold rounded-full bg-red-100 text-red-700" title={r.reviewReason}>Review</span>}
                    </td>
                    <td className="px-6 py-4">
                      {r.payment ? <>{paymentLabel(r.payment)}<div className="text-xs text-gray-500">{fmtDate(r.payment.paidOn)}</div></> : "-"}
                    </td>
                    {canManage && (
                      <td className="px-6 py-4 text-center" onClick={(e) => e.stopPropagation()}>
                        {r.running ? <span className="text-xs text-gray-500">After month end</span> : (
                          <button onClick={() => setStageFor(r)}
                            className="px-3 py-1.5 rounded-md border border-gray-200 bg-white text-blue-600 hover:bg-blue-50 text-xs font-medium whitespace-nowrap">
                            {r.status === "pending" ? "Mark Paid" : "Change Stage"}
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
              {data.rows.length === 0 && (
                <tr>
                  <td colSpan="8" className="text-center py-10 text-gray-500">
                    {total || month || manager ? "Nothing matches these filters."
                      : own ? "Nothing yet. It starts when an invoice of your team or a deal you manage is paid."
                      : "Nothing yet. Set the manager % in Incentive % Settings. It starts when an invoice of a manager's team or deal is paid."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {data && data.pages > 1 && (
        <div className="flex items-center gap-3 mt-4 text-sm text-gray-700">
          <button onClick={() => setPage(page - 1)} disabled={page <= 1} className="px-3 py-1 rounded-md border disabled:opacity-50">Previous</button>
          Page {data.page} of {data.pages}
          <button onClick={() => setPage(page + 1)} disabled={page >= data.pages} className="px-3 py-1 rounded-md border disabled:opacity-50">Next</button>
        </div>
      )}

      {stageFor && (
        <ChangeStageDialog basePath="/managers" incentive={managerDialogRow(stageFor)} open
          initialStatus={stageFor.status === "pending" ? "paid" : undefined} onClose={() => setStageFor(null)} />
      )}
    </>
  );
}
