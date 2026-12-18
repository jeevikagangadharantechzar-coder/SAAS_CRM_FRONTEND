// Sales Incentives module — main page.
//   "incentives" permission (Admin, Finance, ...) → every incentive, can change stages
//   team manager → only their own monthly incentive (no team members' incentives), read-only
//   sales person → their own, read-only
// Incentives are created automatically when an invoice becomes paid.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  AlertTriangle, BadgePercent, CheckCircle, ChevronDown, Clock, Download, Filter, PauseCircle, Receipt, Search, Settings2, ShieldCheck, X,
} from "lucide-react";
import { toast } from "react-toastify";
import { Skeleton } from "../../components/ui/skeleton";
import {
  INCENTIVE_STATUS, PAYMENT_METHODS, INCENTIVE_CHANGED_EVENT, methodLabel, incentiveApi, money, personName, fmtDate, paymentLabel, daysToPayText,
  canSeeIncentives, canManageIncentives, isAdminUser, isManagerRoleUser, isSalesRoleUser, canOpenInvoices, waitingInvoicesPath, taxText,
} from "./incentiveUtils";
import InactiveBadge from "./InactiveBadge";
import { exportIncentivesToExcel } from "./exportIncentives";
import { BulkPayDialog, ChangeStageDialog } from "./IncentiveDialogs";
import IncentiveAnalysis from "./IncentiveAnalysis";
import ManagerIncentives from "./ManagerIncentives";
import { Segmented, StatCard, StatCards } from "./IncentiveParts";
import { canUseDataTools } from "../../utils/dataTools";

const STATUS_TABS = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "paid", label: "Paid" },
  { key: "on_hold", label: "On Hold" },
  { key: "rejected", label: "Rejected" },
  { key: "cancelled", label: "Cancelled" },
];
const PAGE_SIZES = [10, 25, 50, 100];
const PAGE_SIZE_KEY = "incentives.pageSize"; // the user's choice is remembered on this device
const savedPageSize = () => {
  try { const n = Number(localStorage.getItem(PAGE_SIZE_KEY)); return PAGE_SIZES.includes(n) ? n : 25; } catch { return 25; }
};
const fieldCls = "w-full px-3 border border-gray-200 rounded-lg bg-white text-sm text-gray-700 h-[48px] focus:outline-none focus:ring-2 focus:ring-blue-500";

export default function IncentivesList() {
  const navigate = useNavigate();
  const { tenantSlug } = useParams();
  const [params, setParams] = useSearchParams();
  const allowed = canSeeIncentives();

  // Manager incentives: everyone's for Admin / Finance, their own for a team manager
  const managersTab = canManageIncentives() ? "Managers" : isManagerRoleUser() ? "My Incentive" : null;
  const managerOnly = managersTab === "My Incentive"; // nothing else on the page for a team manager
  const pageTabs = managerOnly ? [{ key: "managers", label: managersTab }] : [
    { key: "list", label: managersTab ? "Sales Persons" : "Incentives" },
    ...(managersTab ? [{ key: "managers", label: managersTab }] : []),
    { key: "analysis", label: "Analysis" },
  ];
  const tab = pageTabs.some((t) => t.key === params.get("tab")) ? params.get("tab") : pageTabs[0].key;
  const status = params.get("status") || "all";
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [salesPerson, setSalesPerson] = useState("");
  const [method, setMethod] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(savedPageSize);
  const [showFilters, setShowFilters] = useState(false);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [people, setPeople] = useState([]);
  const [stageFor, setStageFor] = useState(null);
  const [reload, setReload] = useState(0);
  const [selected, setSelected] = useState(() => new Map()); // id → row; only pending ones can be ticked
  const [bulkOpen, setBulkOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [potential, setPotential] = useState(null);

  const setParam = (k, v) => {
    const next = new URLSearchParams(params);
    if (v && v !== "all" && v !== "list") next.set(k, v); else next.delete(k);
    setParams(next, { replace: true });
  };

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);
  useEffect(() => { setPage(1); }, [status, debounced, from, to, salesPerson, method, sort]);
  // Never keep ticks on rows the current filters hide
  useEffect(() => { setSelected(new Map()); }, [status, debounced, from, to, salesPerson, method]);

  const load = useCallback(async () => {
    if (!allowed || managerOnly) return;
    setLoading(true);
    try {
      const d = await incentiveApi("get", "", null, {
        page, limit: pageSize, sort,
        status: status === "all" ? undefined : status,
        search: debounced || undefined,
        from: from || undefined, to: to || undefined, tz: new Date().getTimezoneOffset(),
        salesPerson: salesPerson || undefined,
        method: method || undefined,
      });
      if (page > d.pages) return setPage(d.pages); // the last page emptied (e.g. after a bulk payment)
      setData(d);
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Could not load incentives");
    } finally {
      setLoading(false);
    }
  }, [allowed, managerOnly, page, pageSize, sort, status, debounced, from, to, salesPerson, method]);

  useEffect(() => { load(); }, [load, reload]);

  // Sales person filter options (whoever has incentives in scope)
  useEffect(() => {
    if (!allowed || managerOnly) return;
    incentiveApi("get", "/analysis")
      .then((a) => setPeople((a.byPerson || []).map((p) => p.salesPerson)))
      .catch(() => setPeople([]));
  }, [allowed, managerOnly, reload]);

  // Sales person: what their unpaid invoices will bring once the client pays
  useEffect(() => {
    if (!allowed || !isSalesRoleUser()) return;
    incentiveApi("get", "/potential").then(setPotential).catch(() => setPotential(null));
  }, [allowed, reload]);

  useEffect(() => {
    const on = () => { setSelected(new Map()); setReload((r) => r + 1); };
    window.addEventListener(INCENTIVE_CHANGED_EVENT, on);
    return () => window.removeEventListener(INCENTIVE_CHANGED_EVENT, on);
  }, []);

  const scope = data?.scope;
  const canManage = !!data?.canManage;
  const cur = data?.currency;
  const by = data?.byStatus || {};
  const totals = useMemo(() => ({
    earned: (by.pending?.amount || 0) + (by.paid?.amount || 0) + (by.on_hold?.amount || 0),
    count: Object.values(by).reduce((n, b) => n + (b?.count || 0), 0),
  }), [by]);

  if (!allowed) return <Navigate to={`/${tenantSlug}/dashboard`} replace />;

  const filterCount = [search, from, to, salesPerson, method].filter(Boolean).length;
  const filtersOn = filterCount > 0;
  const clear = () => { setSearch(""); setFrom(""); setTo(""); setSalesPerson(""); setMethod(""); };
  // From a chart to the records behind it (keeps the chosen sales person)
  const openList = ({ status: st, from: f = "", to: t = "", sort: so = "newest" }) => {
    setSearch(""); setMethod(""); setFrom(f); setTo(t); setSort(so);
    setShowFilters(!!(f || t)); // show the dates that came with the click
    const next = new URLSearchParams(params);
    next.delete("tab");
    next.set("status", st);
    setParams(next);
  };
  // Summary cards: a click filters the list, a second click shows all again
  const pick = (k) => setParam("status", status === k ? "all" : k);
  const amountOf = (k) => by[k]?.amount || 0;
  const countText = (n) => `${n} incentive${n !== 1 ? "s" : ""}`;
  const dayText = (n) => (n === 0 ? "Today" : `${n} day${n !== 1 ? "s" : ""}`);
  const asMoney = (n) => money(cur, n);
  const stageCard = (k) => ({
    value: amountOf(k), format: asMoney, text: countText(by[k]?.count || 0), loading: loading && !data,
    active: status === k, onClick: () => pick(k),
  });
  const has = (k) => (by[k]?.count || 0) > 0;
  const facts = data?.facts || {};
  const shortMethod = (m) => (m ? (m.method === "other" && m.otherName) || methodLabel(m.method).replace(/ \(.*\)/, "") : "");
  const biggestWaiting = Math.max(0, ...(potential?.invoices || []).map((i) => i.tenantAmount));
  const review = data?.needsReview || 0;

  const pendingOnPage = (data?.incentives || []).filter((r) => r.status === "pending");
  const allTicked = pendingOnPage.length > 0 && pendingOnPage.every((r) => selected.has(r._id));
  const toggle = (rows, on) => setSelected((prev) => {
    const next = new Map(prev);
    rows.forEach((r) => (on ? next.set(r._id, r) : next.delete(r._id)));
    return next;
  });
  const selectedRows = [...selected.values()];

  const changePageSize = (n) => {
    setPageSize(n);
    setPage(1);
    try { localStorage.setItem(PAGE_SIZE_KEY, String(n)); } catch { /* not saved, still works */ }
  };

  const exportSheet = async () => {
    setExporting(true);
    try {
      const n = await exportIncentivesToExcel({
        sort,
        status: status === "all" ? undefined : status,
        search: search.trim() || undefined,
        from: from || undefined, to: to || undefined, tz: new Date().getTimezoneOffset(),
        salesPerson: salesPerson || undefined,
        method: method || undefined,
      });
      if (n) toast.success(`Exported ${n} incentive${n !== 1 ? "s" : ""}`);
      else toast.info("No incentives match these filters");
    } catch (err) {
      console.error("Export incentives error:", err);
      toast.error("Failed to export incentives");
    } finally {
      setExporting(false);
    }
  };
  const open = (id) => navigate(`/${tenantSlug}/incentives/${id}`);

  return (
    <div className="p-4 md:p-6">
      {/* Header bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white border-b border-gray-200 px-4 sm:px-6 py-3 shadow-sm rounded-t-lg">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <div className="min-w-0">
            <h1 className="text-gray-900 flex items-center gap-3"><BadgePercent className="flex-shrink-0" />{managerOnly ? "My Incentive" : "Sales Incentives"}</h1>
            <p className="text-base text-slate-600 mt-1">
              {managerOnly ? "From the paid invoices of your team and the deals you manage, month by month"
                : tab === "managers" ? "From the paid invoices of their team and the deals they manage, month by month"
                : scope === "own" ? "Your incentives from paid invoices"
                : "Created automatically when an invoice is paid"}
            </p>
          </div>
          {tab === "list" && (
            <button
              onClick={() => setShowFilters((v) => !v)}
              aria-expanded={showFilters}
              className="flex items-center gap-2 px-3 py-1.5 text-gray-700 hover:bg-gray-100 rounded-md font-medium text-sm transition-colors border border-gray-200 bg-white"
            >
              <Filter className="w-4 h-4" />
              <span>Incentive Filter</span>
              {filterCount > 0 && <span className="px-1.5 rounded-full bg-blue-600 text-white text-xs">{filterCount}</span>}
              <ChevronDown className={`w-4 h-4 transition-transform ${showFilters ? "rotate-180" : ""}`} />
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {tab === "analysis" && scope !== "own" && (
            <select value={salesPerson} onChange={(e) => setSalesPerson(e.target.value)} aria-label="Sales person"
              className="w-52 max-w-full truncate px-3 py-1.5 border border-gray-200 rounded-md text-sm font-medium text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="">All sales persons</option>
              {people.map((p) => <option key={String(p._id)} value={String(p._id)}>{personName(p)}</option>)}
            </select>
          )}
          {isAdminUser() && (
            <button
              onClick={() => navigate(`/${tenantSlug}/user&roles?tab=incentives${tab === "managers" ? "&for=managers" : ""}`)}
              className="flex items-center gap-2 px-3 py-1.5 text-gray-700 hover:bg-gray-100 rounded-md font-medium text-sm transition-colors border border-gray-200 bg-white"
              title="Company and per-person incentive %"
            >
              <Settings2 className="w-4 h-4" /> Incentive % Settings
            </button>
          )}
          {tab === "list" && canUseDataTools() && (
            <button onClick={exportSheet} disabled={exporting} title="Excel sheet of everything matching the filters and search"
              className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-md text-sm font-medium shadow-sm flex items-center gap-2 disabled:opacity-60">
              <Download className="w-4 h-4" /> {exporting ? "Exporting..." : "Export"}
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      {pageTabs.length === 1 ? <div className="mb-6" /> : <div className="flex border-b border-gray-200 mb-6">
        {pageTabs.map((t) => (
          <button key={t.key} onClick={() => setParam("tab", t.key)} aria-current={tab === t.key ? "page" : undefined}
            className={`px-4 py-3 font-medium text-sm border-b-2 transition-colors ${
              tab === t.key ? "border-blue-600 text-blue-600" : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"}`}>
            {t.label}
          </button>
        ))}
      </div>}

      {tab === "managers" ? <ManagerIncentives /> : tab === "analysis" ? (
        <IncentiveAnalysis
          salesPerson={salesPerson}
          personLabel={personName(people.find((p) => String(p._id) === salesPerson))}
          onPickPerson={setSalesPerson}
          onOpenList={openList}
        />
      ) : (
        <>
          {/* Filters */}
          {showFilters && (
            <div className="mb-6 bg-white border border-gray-200 rounded-lg p-4 shadow-sm animate-in fade-in slide-in-from-top-2 duration-200">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-end">
                <div className="flex items-center border border-gray-200 rounded-lg bg-white px-3 h-[48px] focus-within:ring-2 focus-within:ring-blue-500">
                  <Search className="h-5 w-5 text-gray-400 flex-shrink-0" />
                  <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search invoice or deal"
                    className="ml-2 w-full py-2 outline-none text-gray-700 text-sm bg-transparent" />
                </div>
                {scope !== "own" && (
                  <select value={salesPerson} onChange={(e) => setSalesPerson(e.target.value)} className={fieldCls} aria-label="Sales person">
                    <option value="">All sales persons</option>
                    {people.map((p) => <option key={String(p._id)} value={String(p._id)}>{personName(p)}</option>)}
                  </select>
                )}
                <select value={method} onChange={(e) => setMethod(e.target.value)} className={fieldCls} aria-label="Payment method">
                  <option value="">Any payment method</option>
                  {PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                </select>
                <label className="text-xs text-gray-500">
                  Invoice paid from
                  <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className={`${fieldCls} mt-1`} />
                </label>
                <label className="text-xs text-gray-500">
                  Invoice paid to
                  <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className={`${fieldCls} mt-1`} />
                </label>
                <button onClick={clear} disabled={!filtersOn}
                  className="px-3 text-sm bg-gray-200 hover:bg-gray-300 rounded-lg h-[48px] text-gray-700 font-medium flex items-center justify-center gap-2 disabled:opacity-50">
                  <X size={16} /> Clear filters
                </button>
              </div>
            </div>
          )}

          {/* Summary cards: click one to see its incentives */}
          <StatCards>
            <StatCard tone="blue" icon={BadgePercent} title="Total Incentives" value={totals.earned} format={asMoney} loading={loading && !data}
              text={countText(totals.count)} peek={`${asMoney(facts.earnedThisMonth)} this month`}
              details={[["Earned this month", asMoney(facts.earnedThisMonth)], scope === "own"
                ? ["Average incentive", asMoney(totals.earned / Math.max(1, (by.pending?.count || 0) + (by.paid?.count || 0) + (by.on_hold?.count || 0)))]
                : ["Sales persons", facts.people || 0]]}
              active={status === "all"} onClick={() => setParam("status", "all")}
              hint="Show all. The amount leaves out rejected and cancelled ones." />
            <StatCard tone="green" icon={CheckCircle} title="Paid Out" {...stageCard("paid")} hint="Show paid incentives"
              peek={has("paid") && facts.lastPaidOn ? `Last paid ${fmtDate(facts.lastPaidOn)}` : undefined}
              details={has("paid") ? [["Last payment", fmtDate(facts.lastPaidOn)], ["Most used", shortMethod(facts.topMethod)]] : []} />
            <StatCard tone="amber" icon={Clock} title="Pending" {...stageCard("pending")} hint="Show pending incentives"
              peek={!has("pending") ? undefined : facts.pendingOver30 ? `${facts.pendingOver30} over 30 days` : `Longest wait: ${dayText(facts.pendingLongestDays)}`}
              details={has("pending") ? [["Longest wait", dayText(facts.pendingLongestDays)], ["Over 30 days", facts.pendingOver30 || 0]] : []} />
            {canManage ? (
              <StatCard tone={review ? "red" : "green"} icon={review ? AlertTriangle : ShieldCheck} title="Needs Review" alert={review > 0}
                value={review} format={(n) => String(Math.round(n))} loading={loading && !data}
                text={review ? "Invoice no longer paid" : "Nothing to check"} peek={review ? "Keep it or reject it" : undefined}
                details={review ? [["Already paid out", asMoney(facts.reviewAmount)], ["What to do", "Keep or reject"]] : []}
                active={status === "needs_review"} hint="Show the incentives that need review"
                onClick={review || status === "needs_review" ? () => pick("needs_review") : undefined} />
            ) : scope === "own" && potential ? (
              <StatCard tone="purple" icon={Receipt} title="Waiting on Client" value={potential.total} format={(n) => money(potential.currency, n)}
                text={potential.count ? `${potential.count} unpaid invoice${potential.count !== 1 ? "s" : ""}` : "No unpaid invoices"}
                peek={potential.count ? `Biggest: ${money(potential.currency, biggestWaiting)}` : undefined}
                hint="You can earn this once the client pays. Click to see these invoices."
                onClick={potential.count && canOpenInvoices() ? () => navigate(waitingInvoicesPath(tenantSlug)) : undefined} />
            ) : (
              <StatCard tone="purple" icon={PauseCircle} title="On Hold" {...stageCard("on_hold")} hint="Show incentives on hold"
                peek={has("on_hold") ? `Longest: ${dayText(facts.onHoldLongestDays)}` : undefined}
                details={has("on_hold") ? [["Longest wait", dayText(facts.onHoldLongestDays)], ["Biggest", asMoney(facts.onHoldBiggest)]] : []} />
            )}
          </StatCards>

          {/* Stage switch + sort */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <Segmented
              label="Stage"
              value={status}
              onChange={(k) => setParam("status", k)}
              options={[
                ...STATUS_TABS.map((s) => ({ ...s, count: s.key === "all" ? totals.count : by[s.key]?.count || 0 })),
                ...(canManage && (data?.needsReview || 0) > 0 ? [{ key: "needs_review", label: "Needs Review", count: data.needsReview, alert: true }] : []),
              ]}
            />
            <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort"
              className="px-3 py-2 border border-gray-200 rounded-lg text-sm text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="amount">Highest amount</option>
            </select>
          </div>

          {/* Bulk bar: appears once something is ticked */}
          {canManage && selectedRows.length > 0 && (
            <div className="mb-4 flex flex-wrap items-center gap-3 bg-blue-50 border border-blue-200 rounded-lg p-3">
              <span className="text-sm text-blue-700 font-medium">
                {selectedRows.length} incentive{selectedRows.length !== 1 ? "s" : ""} selected · {money(cur, selectedRows.reduce((s, r) => s + (Number(r.tenantAmount) || 0), 0))}
              </span>
              <button onClick={() => setBulkOpen(true)}
                className="px-3 py-1.5 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm font-medium flex items-center gap-2">
                <CheckCircle size={14} /> Mark as Paid
              </button>
              <button onClick={() => setSelected(new Map())}
                className="px-3 py-1.5 text-sm text-blue-600 hover:text-blue-800 hover:bg-blue-100 rounded-md transition-colors">
                Clear selection
              </button>
            </div>
          )}

          {/* Table */}
          <div className="bg-white rounded-xl shadow-md overflow-x-auto">
            {error ? (
              <p className="py-10 text-center text-red-600">{error}</p>
            ) : loading && !data ? (
              <div className="p-4 space-y-2">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
            ) : (
              <table className="w-full min-w-[960px] text-sm text-left">
                <thead className="bg-gray-100 text-gray-600 uppercase text-xs">
                  <tr>
                    {canManage && (
                      <th className="px-4 py-3 w-8">
                        <input type="checkbox" checked={allTicked} disabled={!pendingOnPage.length}
                          onChange={(e) => toggle(pendingOnPage, e.target.checked)}
                          className="disabled:opacity-30" aria-label="Select all pending on this page" />
                      </th>
                    )}
                    <th className="px-6 py-3">Invoice #</th>
                    <th className="px-6 py-3">Deal</th>
                    {scope !== "own" && <th className="px-6 py-3">Sales Person</th>}
                    <th className="px-6 py-3">Invoice Amount</th>
                    <th className="px-6 py-3">%</th>
                    <th className="px-6 py-3">Incentive</th>
                    <th className="px-6 py-3">Stage</th>
                    <th className="px-6 py-3">Payment</th>
                    {canManage && <th className="px-6 py-3 text-center">Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {(data?.incentives || []).map((r) => {
                    const st = INCENTIVE_STATUS[r.status] || INCENTIVE_STATUS.pending;
                    return (
                      <tr key={r._id} onClick={() => open(r._id)} className="hover:bg-gray-50 transition-colors cursor-pointer">
                        {canManage && (
                          <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                            {r.status === "pending" && (
                              <input type="checkbox" checked={selected.has(r._id)} onChange={(e) => toggle([r], e.target.checked)}
                                aria-label={`Select incentive for invoice ${r.invoiceNumber}`} />
                            )}
                          </td>
                        )}
                        <td className="px-6 py-4 whitespace-nowrap">
                          <button onClick={(e) => { e.stopPropagation(); open(r._id); }} className="text-blue-600 hover:text-blue-800 hover:underline font-medium">
                            {r.invoiceNumber}
                          </button>
                          <div className="text-xs text-gray-500">Paid {fmtDate(r.invoicePaidAt)}</div>
                        </td>
                        <td className="px-6 py-4 max-w-[200px] truncate">{r.dealName || "N/A"}</td>
                        {scope !== "own" && <td className="px-6 py-4">{personName(r.salesPerson)}<InactiveBadge user={r.salesPerson} /></td>}
                        <td className="px-6 py-4 font-semibold whitespace-nowrap">
                          {money(r.tenantCurrency, r.tenantBaseAmount)}
                          <div className="text-xs font-normal text-gray-500">{taxText(r)}</div>
                        </td>
                        <td className="px-6 py-4">{r.percentage}%</td>
                        <td className="px-6 py-4 text-green-600 font-semibold whitespace-nowrap">
                          {money(r.tenantCurrency, r.tenantAmount)}
                          {r.currency && r.currency !== r.tenantCurrency && (
                            <div className="text-xs font-normal text-gray-500">{money(r.currency, r.amount)}</div>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`px-3 py-1 text-xs font-semibold rounded-full ${st.badge}`}>{st.label}</span>
                          {r.needsReview && (
                            <span className="ml-1 px-3 py-1 text-xs font-semibold rounded-full bg-red-100 text-red-700" title={r.reviewReason}>Review</span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          {r.payment ? (
                            <>
                              {paymentLabel(r.payment)}
                              <div className="text-xs text-gray-500" title="Days count from the invoice being paid to the incentive being paid">
                                {fmtDate(r.payment.paidOn)}{daysToPayText(r) && ` · ${daysToPayText(r)}`}
                              </div>
                            </>
                          ) : "-"}
                        </td>
                        {canManage && (
                          <td className="px-6 py-4 text-center" onClick={(e) => e.stopPropagation()}>
                            {r.status !== "cancelled" && (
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
                  {(data?.incentives || []).length === 0 && (
                    <tr>
                      <td colSpan="10" className="text-center py-10 text-gray-500">
                        {filtersOn || status !== "all" ? "No incentives match these filters." : "No incentives yet. They're created automatically when an invoice is paid."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </div>

          {/* Pagination */}
          {data && data.total > PAGE_SIZES[0] && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-4">
              <label className="flex items-center gap-2 text-sm text-gray-700">
                Show
                <select value={pageSize} onChange={(e) => changePageSize(Number(e.target.value))} aria-label="Incentives per page"
                  className="px-2 py-1 border border-gray-200 rounded-md text-sm text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
                  {PAGE_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
                per page
              </label>
              <span className="text-sm text-gray-700">
                Showing {(data.page - 1) * data.limit + 1} to {Math.min(data.page * data.limit, data.total)} of {data.total} entries
              </span>
              {data.pages > 1 && <div className="flex gap-1">
                <button onClick={() => setPage((p) => p - 1)} disabled={page <= 1}
                  className="px-3 py-1 rounded-md border text-sm disabled:opacity-50">Previous</button>
                {Array.from({ length: Math.min(5, data.pages) }, (_, i) => Math.max(1, Math.min(page - 2, data.pages - 4)) + i).map((n) => (
                  <button key={n} onClick={() => setPage(n)} aria-current={page === n ? "page" : undefined}
                    className={`px-3 py-1 rounded-md border text-sm ${page === n ? "bg-blue-500 text-white" : ""}`}>{n}</button>
                ))}
                <button onClick={() => setPage((p) => p + 1)} disabled={page >= data.pages}
                  className="px-3 py-1 rounded-md border text-sm disabled:opacity-50">Next</button>
              </div>}
            </div>
          )}
        </>
      )}

      <BulkPayDialog incentives={selectedRows} open={bulkOpen && selectedRows.length > 0} onClose={() => setBulkOpen(false)} />
      {stageFor && (
        <ChangeStageDialog
          incentive={stageFor}
          open={!!stageFor}
          initialStatus={stageFor.status === "pending" ? "paid" : undefined}
          onClose={() => setStageFor(null)}
        />
      )}
    </div>
  );
}
