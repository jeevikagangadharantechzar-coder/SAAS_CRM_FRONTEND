import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { Save, UserCheck, Info, Search, RefreshCw } from "react-feather";

/**
 * Settings → Lead Assignment (Admin only).
 * The Admin picks which users receive INCOMING leads (Facebook/Instagram,
 * website form, IndiaMART, LinkedIn, 99acres, JustDial, Sulekha) and
 * Admin bulk imports of leads/deals. They get them round robin, in the order
 * listed. Manual creation is never affected.
 */
export default function LeadAssignmentCard() {
  const API_URL = import.meta.env.VITE_API_URL;
  const authHeader = { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } };

  const [users, setUsers] = useState([]);
  const [selected, setSelected] = useState(new Set());
  const [savedSelected, setSavedSelected] = useState(new Set());
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await axios.get(`${API_URL}/settings/lead-assignment`, authHeader);
      setUsers(data.users || []);
      const ids = new Set(data.assignees || []);
      setSelected(ids);
      setSavedSelected(new Set(ids));
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to load lead assignment settings");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggle = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) => `${u.name} ${u.email} ${u.role}`.toLowerCase().includes(q));
  }, [users, search]);

  // Rotation order = the order users are listed in.
  const selectedUsers = users.filter((u) => selected.has(u._id));
  const allSelectedInactive = selectedUsers.length > 0 && selectedUsers.every((u) => !u.active);
  const isDirty =
    selected.size !== savedSelected.size || [...selected].some((id) => !savedSelected.has(id));

  const handleSave = async () => {
    setSaving(true);
    try {
      const assignees = users.filter((u) => selected.has(u._id)).map((u) => u._id);
      const { data } = await axios.put(`${API_URL}/settings/lead-assignment`, { assignees }, authHeader);
      const ids = new Set(data.assignees || assignees);
      setSelected(ids);
      setSavedSelected(new Set(ids));
      toast.success(data.message || "Lead assignment updated");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to save lead assignment");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="md:col-span-2 lg:col-span-3 bg-white rounded-xl sm:rounded-2xl border border-gray-200 p-4 sm:p-6 flex flex-col transition-all duration-300 hover:shadow-xl hover:border-blue-200">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-indigo-50 rounded-lg">
            <UserCheck className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-600" />
          </div>
          <div>
            <h2 className="text-slate-900">Lead Assignment</h2>
            <p className="text-base text-slate-600">
              Who receives incoming and bulk-imported leads &amp; deals, in round robin
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={loading || saving}
          className="self-start flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 disabled:opacity-50"
          title="Reload users"
        >
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-sm text-slate-600 mb-4 space-y-1">
        <p>
          Applies to leads from Facebook/Instagram, website form, IndiaMART, LinkedIn, 99acres, JustDial and
          Sulekha, and to Admin Excel imports of leads and deals.
        </p>
        <p>Manually created leads and deals are not affected: the creator chooses (or keeps) the assignee.</p>
      </div>

      {/* Current rule */}
      <div
        className={`rounded-lg px-3 py-2 text-sm mb-4 border ${
          allSelectedInactive
            ? "bg-amber-50 border-amber-200 text-amber-800"
            : "bg-indigo-50 border-indigo-100 text-indigo-800"
        }`}
      >
        {selectedUsers.length === 0 ? (
          <>No one selected — leads go round robin to <strong>all active sales users</strong>.</>
        ) : allSelectedInactive ? (
          <>
            Every selected user is inactive — leads will still be assigned to them in rotation and wait until
            they're active again.
          </>
        ) : (
          <>
            Rotation: <strong>{selectedUsers.map((u) => u.name).join(" → ")}</strong>
            {selectedUsers.some((u) => !u.active) && " (inactive users are skipped until they're active)"}
          </>
        )}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-2 mb-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search users by name, email or role"
            className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          />
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-gray-500">{selected.size} selected</span>
          <button
            type="button"
            onClick={() => setSelected(new Set(users.map((u) => u._id)))}
            className="text-indigo-600 hover:underline"
          >
            Select all
          </button>
          <button type="button" onClick={() => setSelected(new Set())} className="text-indigo-600 hover:underline">
            Clear
          </button>
        </div>
      </div>

      <div className="border border-gray-200 rounded-lg divide-y divide-gray-100 max-h-80 overflow-y-auto">
        {loading ? (
          <p className="px-3 py-6 text-center text-sm text-gray-500">Loading users…</p>
        ) : filteredUsers.length === 0 ? (
          <p className="px-3 py-6 text-center text-sm text-gray-500">
            {users.length ? "No users match your search" : "No users yet — add users in Users & Roles"}
          </p>
        ) : (
          filteredUsers.map((u) => (
            <label
              key={u._id}
              className={`flex items-center gap-3 px-3 py-2.5 text-sm cursor-pointer hover:bg-gray-50 ${
                u.active ? "" : "bg-gray-50/60"
              }`}
            >
              <input
                type="checkbox"
                checked={selected.has(u._id)}
                onChange={() => toggle(u._id)}
                className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`font-medium ${u.active ? "text-gray-800" : "text-gray-500"}`}>{u.name}</span>
                  {u.role && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">{u.role}</span>
                  )}
                  {!u.active && (
                    <span
                      className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200"
                      title="Inactive — can't receive leads while inactive. If selected, they start receiving leads again from the moment they're made active."
                    >
                      Inactive
                      <Info size={12} />
                    </span>
                  )}
                </div>
                <p className="text-xs text-gray-500 truncate">
                  {u.email}
                  {!u.active && " · Can't receive leads while inactive"}
                </p>
              </div>
            </label>
          ))
        )}
      </div>

      <button
        onClick={handleSave}
        disabled={saving || loading || !isDirty}
        className="mt-4 sm:mt-6 w-full sm:w-auto sm:self-end flex items-center justify-center gap-2 px-6 py-2.5 bg-gradient-to-r from-indigo-600 to-indigo-700 text-white rounded-lg text-xs sm:text-sm font-medium hover:from-indigo-700 hover:to-indigo-800 transition disabled:opacity-60 disabled:cursor-not-allowed shadow-md hover:shadow-lg"
      >
        <Save size={16} />
        {saving ? "Saving..." : "Save Lead Assignment"}
      </button>
    </div>
  );
}
