// Small dashboard widget (built-in id "incentives"), in the row below the
// summary cards. Same look as the Currency Breakdown card: total box on top,
// list below with its own scroll so the card never grows long.
//
//   incentives permission (Admin, Finance…) → "Sales Incentives": total per sales person
//   team manager                            → "My Incentive": this month so far + their months
//   sales person                            → "My Incentives": own total + recent incentives
// Clicking the card opens the Incentives module.
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { BadgePercent, ChevronRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Skeleton } from "../components/ui/skeleton";
import { Badge } from "../components/ui/badge";
import {
  INCENTIVE_STATUS, INCENTIVE_CHANGED_EVENT, incentiveApi, money, monthLabel, managerStage, personName,
  canManageIncentives, canOpenInvoices, isManagerRoleUser, waitingInvoicesPath,
} from "../pages/incentives/incentiveUtils";

export const incentiveWidgetTitle = (scope) =>
  scope === "all" ? "Sales Incentives" : "My Incentives";

export default function IncentivesWidget({ title }) {
  const navigate = useNavigate();
  const { tenantSlug } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const ofManager = isManagerRoleUser() && !canManageIncentives(); // shows their own monthly incentive

  useEffect(() => {
    let cancelled = false;
    incentiveApi("get", ofManager ? "/managers" : "/summary")
      .then((d) => { if (!cancelled) setData(d); })
      .catch(() => { if (!cancelled) setData(null); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [reload, ofManager]);

  useEffect(() => {
    const on = () => setReload((r) => r + 1);
    window.addEventListener(INCENTIVE_CHANGED_EVENT, on);
    return () => window.removeEventListener(INCENTIVE_CHANGED_EVENT, on);
  }, []);

  if (loading) return <Skeleton className="h-64 w-full rounded-lg" />;

  const cur = data?.currency;
  const by = data?.byStage || {}; // manager's months per stage
  const t = ofManager
    ? { earned: by.running?.amount, paid: by.paid?.amount, outstanding: (by.pending?.amount || 0) + (by.on_hold?.amount || 0) }
    : data?.totals || {};
  const unpaid = ofManager ? by : data?.byStatus || {};
  const pendingCount = (unpaid.pending?.count || 0) + (unpaid.on_hold?.count || 0);
  const list = data?.byPerson || null;

  return (
    <Card
      className="shadow-lg border-0 bg-white/80 backdrop-blur-sm flex flex-col cursor-pointer hover:shadow-xl transition-shadow"
      onClick={() => navigate(`/${tenantSlug}/incentives`)}
    >
      <CardHeader className="pb-4 flex-shrink-0">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <BadgePercent className="h-5 w-5 text-emerald-600" />
            {title || incentiveWidgetTitle(data?.scope)}
          </CardTitle>
          {pendingCount > 0 ? (
            <Badge variant="secondary" className="bg-amber-100 text-amber-700">{pendingCount} unpaid</Badge>
          ) : (
            <ChevronRight className="h-4 w-4 text-gray-400" />
          )}
        </div>
        <div className="mt-4 p-4 bg-white/60 rounded-lg border">
          <div className="text-sm font-medium text-gray-600 mb-1">
            {ofManager ? `${monthLabel(data?.currentMonth) || "This month"} so far` : "Total earned"} ({cur || ""})
          </div>
          <div className="text-2xl font-bold text-emerald-700">{money(cur, t.earned)}</div>
          <div className="text-xs text-gray-500 mt-1">
            Paid out {money(cur, t.paid)} · Outstanding {money(cur, t.outstanding)}
          </div>
          {data?.potential?.count > 0 && (
            <button
              type="button"
              disabled={!canOpenInvoices()}
              title={canOpenInvoices() ? "See these invoices" : undefined}
              onClick={(e) => { e.stopPropagation(); navigate(waitingInvoicesPath(tenantSlug)); }}
              className="block text-left text-xs text-blue-700 mt-1 enabled:hover:underline"
            >
              Waiting on client payment {money(cur, data.potential.total)} ({data.potential.count} invoice{data.potential.count !== 1 ? "s" : ""}){canOpenInvoices() ? " →" : ""}
            </button>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-2 max-h-56 overflow-y-auto pr-2 flex-1">
        {!data ? (
          <div className="text-center py-6 text-gray-500 text-sm">Could not load incentives</div>
        ) : ofManager ? (
          (data.rows || []).length > 0 ? (
            data.rows.map((r) => {
              const st = managerStage(r);
              return (
                <div
                  key={r._id}
                  onClick={(e) => { e.stopPropagation(); navigate(`/${tenantSlug}/incentives/managers/${r._id}`); }}
                  className="flex items-center justify-between p-3 bg-white/60 rounded-lg border hover:bg-gray-50"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-gray-800 text-sm">{monthLabel(r.month)}</div>
                    <div className="text-xs text-gray-500">{r.invoiceCount} paid invoice{r.invoiceCount !== 1 ? "s" : ""}</div>
                  </div>
                  <div className="text-right whitespace-nowrap">
                    <div className="font-bold text-emerald-700 text-sm">{money(cur, r.amount)}</div>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${st.badge}`}>{st.label}</span>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="text-center py-6 text-gray-500 text-sm">
              No incentive yet. It starts when an invoice of your team or a deal you manage is paid.
            </div>
          )
        ) : list ? (
          list.length > 0 ? (
            list.map((p) => (
              <div key={String(p.salesPerson?._id)} className="flex items-center justify-between p-3 bg-white/60 rounded-lg border">
                <div className="min-w-0">
                  <div className="font-semibold text-gray-800 text-sm truncate">{personName(p.salesPerson)}</div>
                  <div className="text-xs text-gray-500">
                    {p.count} invoice{p.count !== 1 ? "s" : ""}{p.outstanding > 0 ? ` · ${money(cur, p.outstanding)} unpaid` : ""}
                  </div>
                </div>
                <div className="font-bold text-emerald-700 text-sm whitespace-nowrap">{money(cur, p.earned)}</div>
              </div>
            ))
          ) : (
            <div className="text-center py-6 text-gray-500 text-sm">No incentives yet</div>
          )
        ) : (data.recent || []).length > 0 ? (
          data.recent.map((r) => {
            const st = INCENTIVE_STATUS[r.status] || INCENTIVE_STATUS.pending;
            return (
              <div
                key={r._id}
                onClick={(e) => { e.stopPropagation(); navigate(`/${tenantSlug}/incentives/${r._id}`); }}
                className="flex items-center justify-between p-3 bg-white/60 rounded-lg border hover:bg-gray-50"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-gray-800 text-sm">#{r.invoiceNumber}</div>
                  <div className="text-xs text-gray-500 truncate">{r.dealName || "—"} · {r.percentage}%</div>
                </div>
                <div className="text-right whitespace-nowrap">
                  <div className="font-bold text-emerald-700 text-sm">{money(cur, r.tenantAmount)}</div>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${st.badge}`}>{st.label}</span>
                </div>
              </div>
            );
          })
        ) : (
          <div className="text-center py-6 text-gray-500 text-sm">
            No incentives yet. They appear here when an invoice for your deal is paid.
          </div>
        )}
      </CardContent>
    </Card>
  );
}
