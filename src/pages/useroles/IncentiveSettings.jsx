// Users & Roles → "Incentives" tab (Admin only): a switch between the sales
// persons (below) and the sales managers (ManagerIncentiveSettings).
//
// Company incentive %: the default every Sales user gets on a paid invoice.
// When changing it, the Admin picks who it applies to:
//   • All sales persons          — everyone, custom % are cleared
//   • Only those following it    — custom % stay as they are
//   • Selected sales persons     — just the ticked people (company % unchanged)
// Each Sales user can also get their own custom %, or be reset to follow the
// company % again. Changing a % never touches incentives already created.
import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { BadgePercent, CheckCircle, ChevronLeft, ChevronRight, Info, Mail, RotateCcw, Search, Users, XCircle } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { incentiveApi } from "../incentives/incentiveUtils";
import ManagerIncentiveSettings from "./ManagerIncentiveSettings";

const APPLY_OPTIONS = [
  { value: "following", label: "Following company %", hint: "Sales persons with a custom % keep it." },
  { value: "all", label: "All sales persons", hint: "Everyone gets this %. Custom % are cleared." },
  { value: "selected", label: "Selected sales persons", hint: "Only the people you tick below. The company % stays the same." },
];

const name = (u) => [u.firstName, u.lastName].filter(Boolean).join(" ") || u.email;
const PER_PAGE = 5; // same as the Users and Roles tabs
const TH = "px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider";
const INPUT = "border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#d8b75a]/60 focus:border-transparent";
const CHECK = "h-4 w-4 accent-[#d8b75a] cursor-pointer align-middle";
const validPct = (v) => v !== "" && Number.isFinite(Number(v)) && Number(v) >= 0 && Number(v) <= 100;

const VIEWS = [{ key: "sales", label: "Sales Person" }, { key: "managers", label: "Sales Manager" }];

/** `avatarOf(userId)` gives the photo already loaded for the Users tab. */
export default function IncentiveSettings(props) {
  const [params] = useSearchParams();
  const [view, setView] = useState(params.get("for") === "managers" ? "managers" : "sales");
  return (
    <div className="space-y-6">
      <div className="flex justify-center">
        <div className="inline-flex gap-1 bg-gray-100 border border-gray-200 rounded-lg p-1" role="group" aria-label="Whose incentive %">
          {VIEWS.map((v) => (
            <button key={v.key} type="button" onClick={() => setView(v.key)} aria-pressed={view === v.key}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
                view === v.key ? "bg-white shadow-sm text-[#7a5b10] dark:text-[#dcc587]" : "text-gray-500 hover:text-gray-700"}`}>
              {v.label}
            </button>
          ))}
        </div>
      </div>
      {view === "managers" ? <ManagerIncentiveSettings {...props} /> : <SalesIncentiveSettings {...props} />}
    </div>
  );
}

function SalesIncentiveSettings({ avatarOf, defaultAvatar }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [companyValue, setCompanyValue] = useState("");
  const [applyTo, setApplyTo] = useState("following");
  const [selected, setSelected] = useState(new Set());
  const [savingCompany, setSavingCompany] = useState(false);

  const [edits, setEdits] = useState({}); // userId → typed %
  const [savingUser, setSavingUser] = useState(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const apply = (d) => {
    setData(d);
    setCompanyValue(String(d.companyPercent ?? 0));
    setEdits({});
  };
  // One person saved: what is typed for the others, or above, stays
  const applyUser = (d, id) => {
    setData(d);
    setEdits((s) => ({ ...s, [id]: undefined }));
  };

  useEffect(() => {
    incentiveApi("get", "/settings")
      .then(apply)
      .catch((err) => setError(err.response?.data?.message || "Could not load incentive settings"))
      .finally(() => setLoading(false));
  }, []);

  const users = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.users || []).filter((u) => !q || `${name(u)} ${u.email || ""}`.toLowerCase().includes(q));
  }, [data, search]);

  const saveCompany = async () => {
    if (!validPct(companyValue)) return toast.error("Enter a percentage between 0 and 100");
    if (applyTo === "selected" && selected.size === 0) return toast.error("Tick at least one sales person");
    setSavingCompany(true);
    try {
      const d = await incentiveApi("put", "/settings/company", {
        percent: Number(companyValue),
        applyTo,
        userIds: applyTo === "selected" ? [...selected] : [],
      });
      apply(d);
      setSelected(new Set());
      toast.success(applyTo === "selected" ? "Percentage given to the selected sales persons" : "Company incentive % saved");
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not save");
    } finally {
      setSavingCompany(false);
    }
  };

  const saveUser = async (u) => {
    const v = edits[u._id];
    if (!validPct(v)) return toast.error("Enter a percentage between 0 and 100");
    setSavingUser(u._id);
    try {
      applyUser(await incentiveApi("put", `/settings/users/${u._id}`, { percent: Number(v) }), u._id);
      toast.success(`${name(u)} now gets ${Number(v)}%`);
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not save");
    } finally {
      setSavingUser(null);
    }
  };

  const resetUser = async (u) => {
    setSavingUser(u._id);
    try {
      applyUser(await incentiveApi("put", `/settings/users/${u._id}`, { reset: true }), u._id);
      toast.success(`${name(u)} follows the company % again`);
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not reset");
    } finally {
      setSavingUser(null);
    }
  };

  const toggle = (id) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const allTicked = users.length > 0 && users.every((u) => selected.has(u._id));
  const toggleAll = () => setSelected(allTicked ? new Set() : new Set(users.map((u) => u._id)));

  const pages = Math.max(1, Math.ceil(users.length / PER_PAGE));
  const current = Math.min(page, pages);
  const start = (current - 1) * PER_PAGE;
  const shown = users.slice(start, start + PER_PAGE);
  // At most 5 page numbers, around the current one
  const firstNo = Math.max(1, Math.min(current - 2, pages - 4));
  const pageNos = Array.from({ length: Math.min(5, pages) }, (_, i) => firstNo + i);
  const picking = applyTo === "selected";

  const box = "bg-white rounded-lg shadow-sm border border-gray-200";
  if (loading) return <div className={`${box} px-6 py-12 text-center text-slate-600`}>Loading incentive settings...</div>;
  if (error) return <div className={`${box} px-6 py-12 text-center text-red-600`}>{error}</div>;

  return (
    <div className="space-y-6">
      {/* ══ Company % ══ */}
      <div className={`${box} overflow-hidden`}>
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 bg-[#d8b75a]/15 rounded-md shrink-0"><BadgePercent size={20} className="text-[#94701a] dark:text-[#dcc587]" /></div>
            <div className="min-w-0">
              <h2 className="text-slate-900">Company incentive</h2>
              <p className="text-base text-slate-600">Given automatically when an invoice is fully paid</p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-2xl font-bold text-[#94701a] dark:text-[#dcc587] leading-tight">{data.companyPercent}%</div>
            <div className="text-xs text-gray-500">Current</div>
          </div>
        </div>

        <div className="p-6 grid grid-cols-1 lg:grid-cols-[180px_minmax(0,1fr)] gap-6">
          <label className="block text-sm font-medium text-gray-700">
            New percentage
            <div className="relative mt-2">
              <input type="number" min="0" max="100" step="0.01" value={companyValue}
                onChange={(e) => setCompanyValue(e.target.value)}
                className={`${INPUT} w-full pl-4 pr-9 py-2`} />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">%</span>
            </div>
          </label>

          <fieldset className="min-w-0">
            <legend className="text-sm font-medium text-gray-700 mb-2">Apply to</legend>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {APPLY_OPTIONS.map((o) => {
                const on = applyTo === o.value;
                return (
                  <label key={o.value}
                    className={`flex items-start gap-3 p-4 border rounded-lg cursor-pointer transition-all has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#d8b75a]/60 ${
                      on ? "bg-[#d8b75a]/15 border-[#d8b75a]/60" : "bg-white border-gray-200 hover:bg-gray-50"}`}>
                    <input type="radio" name="incentive-apply-to" checked={on} onChange={() => setApplyTo(o.value)}
                      className="mt-0.5 h-4 w-4 shrink-0 appearance-none rounded-full border border-gray-300 bg-white checked:border-[5px] checked:border-[#d8b75a] focus:outline-none cursor-pointer" />
                    <span className="min-w-0">
                      <span className={`block text-sm font-medium ${on ? "text-[#7a5b10] dark:text-[#dcc587]" : "text-gray-800"}`}>{o.label}</span>
                      <span className="block text-xs text-gray-500 mt-0.5">{o.hint}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        </div>

        <div className="px-6 py-4 border-t border-gray-200 bg-gray-50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-sm text-gray-600 flex items-start gap-2">
            <Info size={16} className="mt-0.5 shrink-0 text-gray-400" />
            <span>The % is taken from the invoice amount without tax, in {data.currency}. Incentives already created do not change.</span>
          </p>
          <button onClick={saveCompany} disabled={savingCompany || (picking && selected.size === 0)}
            className="px-4 py-2 bg-[#d8b75a]/25 text-[#7a5b10] dark:text-[#dcc587] border border-[#d8b75a]/60 rounded-lg hover:bg-[#d8b75a]/40 transition-colors text-sm font-medium whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed">
            {savingCompany ? "Saving..." : picking ? `Apply to selected (${selected.size})` : "Save company %"}
          </button>
        </div>
      </div>

      {/* ══ Sales persons ══ */}
      <div className={`${box} overflow-hidden`}>
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex flex-col md:flex-row justify-between md:items-center gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-[#d8b75a]/15 rounded-md shrink-0"><Users size={20} className="text-[#94701a] dark:text-[#dcc587]" /></div>
              <div>
                <h2 className="text-slate-900">Sales persons</h2>
                <p className="text-base text-slate-600">
                  {data.users.length} user{data.users.length !== 1 ? "s" : ""} with the Sales role
                </p>
              </div>
            </div>
            <div className="relative w-full md:w-64">
              <Search size={16} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
              <input type="text" value={search} placeholder="Search sales persons..."
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                className={`${INPUT} pl-10 pr-4 py-2 w-full`} />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px]">
            <thead className="bg-gray-50">
              <tr>
                {picking && (
                  <th className="pl-6 py-3 w-10 text-left">
                    <input type="checkbox" checked={allTicked} onChange={toggleAll} className={CHECK} aria-label="Select all sales persons" />
                  </th>
                )}
                <th className={TH}>Sales person</th>
                <th className={TH}>Status</th>
                <th className={TH}>Current %</th>
                <th className={TH}>Set custom %</th>
                <th className={`${TH} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {shown.map((u) => {
                const typed = edits[u._id];
                const dirty = typed !== undefined && typed !== "" && Number(typed) !== u.percent;
                const saving = savingUser === u._id;
                return (
                  <tr key={u._id} className="hover:bg-gray-50 transition-colors">
                    {picking && (
                      <td className="pl-6 py-4">
                        <input type="checkbox" checked={selected.has(u._id)} onChange={() => toggle(u._id)} className={CHECK} aria-label={`Select ${name(u)}`} />
                      </td>
                    )}
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <img src={avatarOf?.(u._id) || defaultAvatar} alt="" className="h-10 w-10 rounded-full object-cover border border-gray-300 shrink-0"
                          onError={(e) => { e.target.onerror = null; e.target.src = defaultAvatar; }} />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-gray-900">{name(u)}</div>
                          <div className="flex items-center gap-1 text-sm text-gray-500"><Mail size={12} className="shrink-0" /><span>{u.email}</span></div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      {u.status === "Inactive" ? (
                        <div className="inline-flex items-center gap-1 px-2 py-1 bg-red-50 text-red-700 rounded text-xs font-medium"><XCircle size={12} />Inactive</div>
                      ) : (
                        <div className="inline-flex items-center gap-1 px-2 py-1 bg-green-50 text-green-700 rounded text-xs font-medium"><CheckCircle size={12} />Active</div>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm font-semibold text-gray-900">{u.percent}%</span>
                      <span className={`ml-2 px-2 py-1 rounded text-xs font-medium ${u.custom ? "bg-purple-50 text-purple-700" : "bg-gray-100 text-gray-600"}`}>
                        {u.custom ? "Custom" : "Company"}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <div className="relative w-24">
                          <input type="number" min="0" max="100" step="0.01" placeholder={String(u.percent)} aria-label={`Custom % for ${name(u)}`}
                            value={typed ?? ""} onChange={(e) => setEdits((s) => ({ ...s, [u._id]: e.target.value }))}
                            className={`${INPUT} w-full pl-3 pr-7 py-1.5`} />
                          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 text-sm">%</span>
                        </div>
                        <button onClick={() => saveUser(u)} disabled={!dirty || saving}
                          className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                            dirty ? "bg-[#d8b75a]/25 text-[#7a5b10] dark:text-[#dcc587] border border-[#d8b75a]/60 hover:bg-[#d8b75a]/40 disabled:opacity-50" : "bg-gray-100 text-gray-400 border border-transparent cursor-not-allowed"}`}>
                          {saving ? "Saving..." : "Save"}
                        </button>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right whitespace-nowrap">
                      {u.custom ? (
                        <button onClick={() => resetUser(u)} disabled={saving} title="Follow the company % again"
                          className="inline-flex items-center gap-1.5 p-1.5 text-sm text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded transition-colors disabled:opacity-50">
                          <RotateCcw size={14} />Use company %
                        </button>
                      ) : <span className="text-sm text-gray-400">-</span>}
                    </td>
                  </tr>
                );
              })}
              {users.length === 0 && (
                <tr>
                  <td colSpan={picking ? 6 : 5} className="px-6 py-12 text-center">
                    <div className="flex flex-col items-center justify-center">
                      <Users size={40} className="text-gray-300 mb-3" />
                      <h3 className="text-slate-700 mb-1">No sales persons found</h3>
                      <p className="text-base text-slate-600">
                        {search ? "Try a different search" : "Give a user the Sales role to see them here"}
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {users.length > 0 && (
          <div className="px-6 py-4 border-t border-gray-200 bg-gray-50">
            <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
              <div className="text-sm text-gray-600">
                Showing <span className="font-medium">{start + 1}</span> to{" "}
                <span className="font-medium">{start + shown.length}</span> of{" "}
                <span className="font-medium">{users.length}</span> sales persons
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => setPage(current - 1)} disabled={current === 1} aria-label="Previous page"
                  className="p-2 rounded border border-gray-300 hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors">
                  <ChevronLeft size={16} />
                </button>
                <div className="flex items-center gap-1">
                  {pageNos.map((n) => (
                    <button key={n} onClick={() => setPage(n)} aria-current={n === current ? "page" : undefined}
                      className={`px-3 py-1 rounded text-sm font-medium ${n === current ? "bg-[#d8b75a]/25 text-[#7a5b10] dark:text-[#dcc587]" : "text-gray-600 hover:bg-gray-100"}`}>
                      {n}
                    </button>
                  ))}
                </div>
                <button onClick={() => setPage(current + 1)} disabled={current === pages} aria-label="Next page"
                  className="p-2 rounded border border-gray-300 hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors">
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
