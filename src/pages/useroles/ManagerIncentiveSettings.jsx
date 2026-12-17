// Users & Roles → "Incentives" tab → Sales Manager (Admin only).
// One % for all team managers; a manager can also get their own. They earn it on
// every paid invoice of their team, collected per month. Changing a % only
// counts for invoices paid after the change.
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { BadgePercent, Info, Mail, RotateCcw, Users } from "lucide-react";
import { incentiveApi } from "../incentives/incentiveUtils";

const name = (u) => [u.firstName, u.lastName].filter(Boolean).join(" ") || u.email;
const validPct = (v) => v !== "" && v !== undefined && Number.isFinite(Number(v)) && Number(v) >= 0 && Number(v) <= 100;
const TH = "px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider";
const INPUT = "border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#d8b75a]/60 focus:border-transparent";
const SAVE = "bg-[#d8b75a]/25 text-[#7a5b10] dark:text-[#dcc587] border border-[#d8b75a]/60 hover:bg-[#d8b75a]/40";
const GOLD = "text-[#94701a] dark:text-[#dcc587]";
const box = "bg-white rounded-lg shadow-sm border border-gray-200";

export default function ManagerIncentiveSettings({ avatarOf, defaultAvatar }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [percent, setPercent] = useState("");
  const [edits, setEdits] = useState({}); // managerId → typed %
  const [saving, setSaving] = useState(null); // "all" | managerId

  useEffect(() => {
    incentiveApi("get", "/settings/managers")
      .then((d) => { setData(d); setPercent(String(d.percent)); })
      .catch((err) => setError(err.response?.data?.message || "Could not load the manager settings"));
  }, []);

  const save = async (key, path, body, done) => {
    setSaving(key);
    try {
      const d = await incentiveApi("put", `/settings/managers${path}`, body);
      setData(d);
      if (key === "all") setPercent(String(d.percent));
      else setEdits((s) => ({ ...s, [key]: undefined }));
      toast.success(done);
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not save");
    } finally {
      setSaving(null);
    }
  };
  const saveAll = () => {
    if (!validPct(percent)) return toast.error("Enter a percentage between 0 and 100");
    save("all", "", { percent: Number(percent) }, "Manager incentive % saved");
  };
  const saveOne = (m) => {
    if (!validPct(edits[m._id])) return toast.error("Enter a percentage between 0 and 100");
    save(m._id, `/${m._id}`, { percent: Number(edits[m._id]) }, `${name(m)} now gets ${Number(edits[m._id])}%`);
  };

  if (error) return <div className={`${box} px-6 py-12 text-center text-red-600`}>{error}</div>;
  if (!data) return <div className={`${box} px-6 py-12 text-center text-slate-600`}>Loading manager settings...</div>;

  return (
    <div className="space-y-6">
      <div className={`${box} overflow-hidden`}>
        <div className="px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 bg-[#d8b75a]/15 rounded-md shrink-0"><BadgePercent size={20} className={GOLD} /></div>
            <div className="min-w-0">
              <h2 className="text-slate-900">Manager incentive</h2>
              <p className="text-base text-slate-600">From the paid invoices of their team and the deals they manage, every month</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative flex-1 md:flex-none md:w-32">
              <input type="number" min="0" max="100" step="0.01" value={percent} aria-label="Manager incentive %"
                onChange={(e) => setPercent(e.target.value)} className={`${INPUT} w-full pl-4 pr-9 py-2`} />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">%</span>
            </div>
            <button onClick={saveAll} disabled={saving === "all" || percent === "" || Number(percent) === data.percent}
              className={`px-4 py-2 rounded-lg transition-colors text-sm font-medium whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed ${SAVE}`}>
              {saving === "all" ? "Saving..." : "Save"}
            </button>
          </div>
        </div>
        <div className="px-6 py-4 border-t border-gray-200 bg-gray-50">
          <p className="text-sm text-gray-600 flex items-start gap-2">
            <Info size={16} className="mt-0.5 shrink-0 text-gray-400" />
            <span>
              Example: the paid invoices in a month are {data.currency} 60,000 without tax. At 2% the manager gets {data.currency} 1,200.
              The sales persons keep their own incentive. A new % counts for invoices paid from now on.
            </span>
          </p>
        </div>
      </div>

      <div className={`${box} overflow-hidden`}>
        <div className="px-6 py-4 border-b border-gray-200 flex items-center gap-3">
          <div className="p-2 bg-[#d8b75a]/15 rounded-md shrink-0"><Users size={20} className={GOLD} /></div>
          <div>
            <h2 className="text-slate-900">Managers</h2>
            <p className="text-base text-slate-600">
              {data.managers.length} user{data.managers.length !== 1 ? "s" : ""} with a Team Manager role
            </p>
          </div>
        </div>
        <div className="overflow-auto max-h-[560px]">
          <table className="w-full min-w-[820px]">
            <thead className="bg-gray-50 sticky top-0 z-10">
              <tr>
                <th className={TH}>Manager</th>
                <th className={TH}>Team</th>
                <th className={TH}>Current %</th>
                <th className={TH}>Set own %</th>
                <th className={`${TH} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {data.managers.map((m) => {
                const typed = edits[m._id];
                const dirty = typed !== undefined && typed !== "" && (Number(typed) !== m.percent || !m.custom);
                const busy = saving === m._id;
                return (
                  <tr key={m._id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <img src={avatarOf?.(m._id) || defaultAvatar} alt="" className="h-10 w-10 rounded-full object-cover border border-gray-300 shrink-0"
                          onError={(e) => { e.target.onerror = null; e.target.src = defaultAvatar; }} />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-gray-900">
                            {name(m)}
                            {m.status === "Inactive" && <span className="ml-2 px-2 py-0.5 bg-red-50 text-red-700 rounded text-xs">Inactive</span>}
                          </div>
                          <div className="flex items-center gap-1 text-sm text-gray-500"><Mail size={12} className="shrink-0" /><span>{m.email}</span></div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-700">{m.teamSize ? `${m.teamSize} member${m.teamSize !== 1 ? "s" : ""}` : "No team yet"}</div>
                      <div className="text-xs text-gray-500">{m.roleName}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm font-semibold text-gray-900">{m.percent}%</span>
                      {m.custom && <span className="ml-2 px-2 py-1 rounded text-xs font-medium bg-purple-50 text-purple-700">Own</span>}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <div className="relative w-24">
                          <input type="number" min="0" max="100" step="0.01" placeholder={String(m.percent)} aria-label={`Own % for ${name(m)}`}
                            value={typed ?? ""} onChange={(e) => setEdits((s) => ({ ...s, [m._id]: e.target.value }))}
                            className={`${INPUT} w-full pl-3 pr-7 py-1.5`} />
                          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 text-sm">%</span>
                        </div>
                        <button onClick={() => saveOne(m)} disabled={!dirty || busy}
                          className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                            dirty ? `${SAVE} disabled:opacity-50` : "bg-gray-100 text-gray-400 border border-transparent cursor-not-allowed"}`}>
                          {busy ? "Saving..." : "Save"}
                        </button>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right whitespace-nowrap">
                      {m.custom ? (
                        <button onClick={() => save(m._id, `/${m._id}`, { reset: true }, `${name(m)} gets the same % as the other managers again`)} disabled={busy}
                          className="inline-flex items-center gap-1.5 p-1.5 text-sm text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded transition-colors disabled:opacity-50">
                          <RotateCcw size={14} />Use {data.percent}%
                        </button>
                      ) : <span className="text-sm text-gray-400">-</span>}
                    </td>
                  </tr>
                );
              })}
              {data.managers.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center">
                    <Users size={40} className="text-gray-300 mb-3 mx-auto" />
                    <h3 className="text-slate-700 mb-1">No managers yet</h3>
                    <p className="text-base text-slate-600">Turn on Team Manager in a role, then give that role to a user</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
